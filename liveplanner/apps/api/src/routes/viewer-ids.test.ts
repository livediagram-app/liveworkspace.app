import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('../person/profiles', () => import('../test-profiles'));
import type { Tab } from '@liveplanner/project';
import { itemPersonId } from '@liveplanner/items';
import * as db from '../db';
import { participantOpChange } from '../participant-write';
import { sqliteD1, testCopyPlan, testShareLink, type SqliteD1 } from '../test-sqlite-d1';
import { handleProjects } from './projects';
import { makeTestRouteContext } from './test-route-context';

// The ids a Viewer sees (docs/specs/013-workspace/share-roles.md "Ids a Viewer sees"): a Viewer reads names, never
// other people's account, guest or membership ids; Participants, Editors and the owner read every id; and no save made
// from a Viewer's copy wipes one or stores a stand-in.

const ALICE = 'user_alice';
const BOB = 'guest_00000000-0000-4000-8000-00000000b0b0';
const IDS = /user_alice|guest_|mem-/;

type El = Record<string, unknown> & { id: string };
type Action = { assignee: { userId: string | null }; assignerId: string };

const box = (id: string, extra: Record<string, unknown> = {}): El => ({
  id,
  type: 'shape',
  shape: 'square',
  x: 0,
  y: 0,
  width: 100,
  height: 60,
  label: id,
  ...extra,
});
const action = (id: string, assignee: string, assigner: string) => ({
  id,
  name: `Ship ${id}`,
  description: '',
  assignee: { userId: assignee, memberId: `mem-${id}`, name: assignee === ALICE ? 'Alice' : 'Bob' },
  teamId: null,
  assignerId: assigner,
  assignerName: assigner === ALICE ? 'Alice' : 'Bob',
  status: 'open',
  createdAt: 1,
  updatedAt: 1,
});
const people = (): El[] => [
  box('a', {
    shape: 'plan-view',
    planView: { view: 'gantt' },
    actions: [action('x1', ALICE, BOB), action('x2', BOB, ALICE)],
  }),
  box('c', {
    commentThread: {
      resolved: false,
      comments: [
        {
          id: 'c1',
          text: 'over to @alice',
          createdAt: 1,
          authorName: 'Bob',
          authorColor: '#000000',
          authorId: BOB,
          mentions: [{ userId: ALICE, memberId: 'mem-1', name: 'Alice', handle: 'alice' }],
        },
      ],
    },
  }),
];

let sql: SqliteD1;

beforeEach(() => {
  vi.spyOn(console, 'info').mockImplementation(() => {});
  sql = sqliteD1();
  sql.sql.exec(`
    INSERT INTO test_plans (id, owner_id, name, saved_at, created_at) VALUES ('p1', 'user_owner', 'Plan', 1, 1);
  `);
  sql.sql
    .prepare(`INSERT INTO tabs (id, name, data, updated_at) VALUES ('t1', 'Main', ?, 1)`)
    .run(JSON.stringify({ elements: people() }));
  sql.sql.exec(
    `INSERT INTO plan_tabs (plan_id, tab_id, order_index, added_at) VALUES ('p1', 't1', 0, 1)`,
  );
  testShareLink(sql, 'p1', 'LOOK', 'view');
  testShareLink(sql, 'p1', 'PART', 'participate');
  testShareLink(sql, 'p1', 'EDIT', 'edit');
});

async function call(method: string, path: string, code: string, as: string | null, body?: unknown) {
  const res = await handleProjects(
    makeTestRouteContext(method, `/api/projects/p1${path}`, {
      env: sql.env,
      owner: as,
      headers: code ? { 'X-Share-Code': code } : {},
      ...(body === undefined ? {} : { body }),
    }),
  );
  const answer = (await res.json()) as Record<string, unknown>;
  expect([res.status, answer]).toEqual([200, expect.anything()]);
  return answer;
}
const read = async (code: string, as: string | null = 'user_carol') =>
  (await call('GET', '/tabs/t1', code, as)).tab as { elements: El[] } & Record<string, unknown>;
const stored = async () => (await db.getTab(sql.env, 'p1', 't1'))!.elements as unknown as El[];
const actionsOf = (els: El[]) => els.find((e) => e.id === 'a')!.actions as Action[];

describe('what each level reads', () => {
  it('hands a Viewer and a visitor with no identity names, not ids', async () => {
    for (const as of ['user_carol', null]) {
      const text = JSON.stringify(await read('LOOK', as));
      expect(text).toContain('Alice');
      expect(text).toContain('Bob');
      expect(text).not.toMatch(IDS);
    }
  });

  it("keeps a Viewer's own id, so For You finds their action", async () => {
    const [mine, theirs] = actionsOf((await read('LOOK', ALICE)).elements);
    expect(mine).toMatchObject({ assignee: { userId: ALICE }, assignerId: 'hidden' });
    expect(theirs).toMatchObject({ assignee: { userId: 'hidden' }, assignerId: ALICE });
  });

  it('hands a Participant, an Editor and the owner every id', async () => {
    for (const [code, as] of [
      ['PART', 'user_carol'],
      ['EDIT', 'user_carol'],
      ['', 'user_owner'],
    ] as const)
      expect(actionsOf((await read(code, as)).elements)).toEqual(people()[0]!.actions);
  });

  it('lists comments the same way', async () => {
    const list = async (code: string) =>
      JSON.stringify(await call('GET', '/comments', code, 'user_carol'));
    expect(await list('LOOK')).toContain('Alice');
    expect(await list('LOOK')).not.toMatch(IDS);
    expect(await list('PART')).toContain(ALICE);
  });
});

describe("a save made from a Viewer's copy", () => {
  // The link was raised while the plan was open: the whole tab an Editor saves is the one the Viewer read.
  it('keeps every id and stores no stand-in', async () => {
    const copy = await read('LOOK');
    expect(JSON.stringify(copy)).toContain('hidden');
    const elements = [
      ...copy.elements.map((e) => (e.id === 'a' ? { ...e, label: 'Renamed' } : e)),
      // A copy of an element pasted beside it holds stand-ins with nothing stored to restore from.
      { ...copy.elements[0]!, id: 'pasted' },
    ];
    await call('PUT', '/tabs/t1', 'EDIT', 'user_carol', { ...copy, elements });
    const after = await stored();
    expect(actionsOf(after)).toEqual(people()[0]!.actions);
    expect(after.find((e) => e.id === 'a')!.label).toBe('Renamed');
    expect(JSON.stringify(after.find((e) => e.id === 'c'))).toContain(`"userId":"${ALICE}"`);
    expect(after.some((e) => e.id === 'pasted')).toBe(true);
    expect(JSON.stringify(after)).not.toContain('"hidden');
  });

  it('does the same through a changeset, and in the tabs a new plan is made with', async () => {
    const { elements } = await read('LOOK');
    const replace = { elements: elements.filter((e) => e.id === 'a') };
    const { tab } = await call('GET', '/tabs/t1', 'EDIT', 'user_carol');
    const baseRev = (tab as { rev?: number }).rev;
    await call('POST', '/tabs/t1/changesets', 'EDIT', 'user_carol', { replace, baseRev });
    expect(actionsOf(await stored())).toEqual(people()[0]!.actions);

    const made = await handleProjects(
      makeTestRouteContext('POST', '/api/projects', {
        env: sql.env,
        owner: 'user_carol',
        body: { id: 'p3', name: 'New', tabs: [{ id: 't3', name: 'Main', elements }] },
      }),
    );
    expect(made.status).toBe(201);
    const seeded = await db.getTab(sql.env, 'p3', 't3');
    expect(JSON.stringify(seeded)).toContain('Alice');
    expect(JSON.stringify(seeded)).not.toContain('"hidden');
  });

  it("is no Participant's either: their own element keeps the ids it has", () => {
    const sticky = (extra: object) =>
      ({ ...box('s', { ...extra, addedBy: 'k' }), type: 'sticky', shape: undefined }) as never;
    const held = { mark: { userId: ALICE, name: 'Alice' } };
    const tab = { id: 't1', name: 'Main', elements: [sticky(held)] } as unknown as Tab;
    const sent = { mark: { userId: 'hidden', name: 'Alice' }, label: 'New' };
    const updated = participantOpChange({ kind: 'update', element: sticky(sent) }, 'k')(tab);
    const added = participantOpChange(
      { kind: 'add', at: 0, element: { ...(sticky(sent) as object), id: 's2' } as never },
      'k',
    )(tab);
    expect(JSON.stringify(updated)).toContain('New');
    expect(JSON.stringify([updated, added])).not.toContain('"hidden');
    expect(JSON.stringify(updated)).toContain(ALICE);
  });
});

describe('a card', () => {
  // A card from before its people were checked: each reads under the one-way id their other cards carry.
  it('names no one by an account id, keeps two people apart, and is copied that way', async () => {
    const person = (id: string, name: string) => ({ id, name, color: '#123456' });
    sql.sql
      .prepare(
        `INSERT INTO items (plan_id, id, type, item_key, rank, fields, rev, created_at, updated_at, created_by, updated_by)
         VALUES ('p1', 'i1', 'task', 1, 'a0', ?, 1, 1, 1, ?, ?)`,
      )
      .run(
        JSON.stringify({ title: 'A', assignee: person(ALICE, 'Alice') }),
        JSON.stringify(person(BOB, 'Bob')),
        JSON.stringify(person(ALICE, 'Alice')),
      );
    const alice = await itemPersonId(ALICE);
    const bob = await itemPersonId(BOB);
    const body = await call('GET', '/items', 'LOOK', 'user_carol');
    expect((body.items as unknown[])[0]).toMatchObject({
      fields: { assignee: { id: alice, name: 'Alice' } },
      createdBy: { id: bob, name: 'Bob' },
      updatedBy: { id: alice },
    });
    expect(JSON.stringify(body)).not.toMatch(IDS);

    await testCopyPlan(sql.env, 'p1', 'p2', 'user_carol', 'Copy', null, 'user_carol');
    const copied = JSON.stringify([
      sql.sql
        .prepare(`SELECT fields, created_by, updated_by FROM items WHERE plan_id = 'p2'`)
        .all(),
      sql.sql.prepare(`SELECT data FROM tabs`).all().slice(1),
    ]);
    expect(copied).toContain(bob);
    expect(copied).toContain('Alice');
    expect(copied).not.toMatch(IDS);
    expect(copied).not.toContain('"hidden');
  });
});

import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('../person/profiles', () => import('../test-profiles'));
import { clearTestProfiles, setTestProfile } from '../test-profiles';
import { sentJson } from '@liveworkspace/vitest-config/sent-request';
import type {
  CardThreadWriteResponse,
  CardThreadsResponse,
  ItemHistoryResponse,
  ItemResponse,
  ItemsResponse,
} from '@liveplanner/api-schema';
import { ITEM_TYPES, TRASH_STATUS, type Item, type ItemPatchOf } from '@liveplanner/items';
import { CARD_THREADS_MAX } from '@liveplanner/project';
import { sqliteD1, testShareLink, type SqliteD1 } from '../test-sqlite-d1';
import { makeTestRouteContext } from './test-route-context';
import { handleProjects } from './projects';

// Merging cards through the api (docs/specs/026-plan/items.md "Merging cards", blueprint item-store.md "Merging
// cards"): one POST /items/patches carrying `merge`. Who may merge (an Editor of the whole plan alone), the links the
// editor missed moved in the same write, the history both cards keep, the threads added to the kept card, the one
// room op, and the refusals.

let sql: SqliteD1;
type Relayed = { op?: { kind?: string; upserts?: { id: string }[] } };
let relayed: Relayed[];

type Who = { owner?: string | null; code?: string; agent?: boolean };

async function call<T = unknown>(method: string, path: string, body?: unknown, who: Who = {}) {
  const pending: Promise<unknown>[] = [];
  const ctx = makeTestRouteContext(method, `/api/projects/p1${path}`, {
    env: sql.env,
    owner: who.owner === undefined ? 'owner' : who.owner,
    ...(who.code ? { headers: { 'X-Share-Code': who.code } } : {}),
    ...(who.agent ? { token: { id: 'tok-1' } } : {}),
    ...(body === undefined ? {} : { body }),
    waitUntil: (p) => void pending.push(p),
  });
  const res = await handleProjects(ctx);
  await Promise.all(pending);
  const text = await res.text();
  return { status: res.status, body: (text ? JSON.parse(text) : null) as T };
}

const make = async (fields: Item['fields'], type = 'task') =>
  (await call<ItemResponse>('POST', '/items', { type, fields })).body.item;

const asBody = (patches: readonly ItemPatchOf[]) => patches.map((p) => ({ id: p.id, ...p.patch }));

// The editor's write: the kept card's picks, the merged-away card to the Trash.
const mergeBody = (keep: Item, from: Item, set: Item['fields'] = {}) => ({
  items: asBody([
    ...(Object.keys(set).length ? [{ id: keep.id, patch: { set } }] : []),
    { id: from.id, patch: { set: { status: TRASH_STATUS, trashedFrom: from.fields['status']! } } },
  ]),
  merge: { keep: keep.id, from: from.id },
});

const merge = (keep: Item, from: Item, set: Item['fields'] = {}, who: Who = {}) =>
  call<ItemsResponse>('POST', '/items/patches', mergeBody(keep, from, set), who);

const read = async (id: string) =>
  (await call<ItemsResponse>('GET', '/items')).body.items.find((i) => i.id === id)!;

// Entries a minute and more apart, so none group.
let clock = 1_800_000_000_000;
const tick = () => {
  clock += 120_000;
  vi.setSystemTime(clock);
};

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(clock);
  sql = sqliteD1();
  relayed = [];
  (sql.env as unknown as { PLAN_ROOM: unknown }).PLAN_ROOM = {
    idFromName: (n: string) => n,
    get: () => ({
      fetch: async (_url: string, init: RequestInit) => {
        relayed.push(sentJson(init) as Relayed);
        return new Response(null, { status: 204 });
      },
    }),
  };
  clearTestProfiles();
  setTestProfile('owner', 'Webber', '#3b82f6');
  setTestProfile('visitor', 'Vee', '#16a34a');
  sql.sql.exec(`INSERT INTO test_plans (id, owner_id, name, shareable, saved_at, created_at)
                VALUES ('p1', 'owner', 'Plan', 1, 1, 1)`);
  sql.sql
    .prepare(`INSERT INTO tabs (id, name, data, updated_at) VALUES ('t1', 'Board', ?, 1)`)
    .run(JSON.stringify({ elements: [] }));
  sql.sql.exec(
    `INSERT INTO plan_tabs (plan_id, tab_id, order_index, added_at) VALUES ('p1', 't1', 0, 1)`,
  );
  testShareLink(sql, 'p1', 'EDIT', 'edit');
  testShareLink(sql, 'p1', 'PART', 'participate');
  testShareLink(sql, 'p1', 'LOOK', 'view');
  testShareLink(sql, 'p1', 'TAB1', 'edit', 'never', 't1');
  // The plan's card types, as every plan stores them (a merge reads its Card fields from them).
  await call('PUT', '/item-types', { itemTypes: { version: 1, types: ITEM_TYPES } });
});

describe('a merge', () => {
  it('writes the picks, trashes the merged-away card restorable, and moves every link to it', async () => {
    const keep = await make({ title: 'Checkout', status: 'todo' }, 'project');
    const from = await make({ title: 'Checkout flow', status: 'doing' }, 'project');
    const child = await make({ title: 'Pay button', parent: from.id });
    relayed = [];
    const res = await merge(keep, from, { title: 'Checkout flow' });
    expect(res.status).toBe(200);
    expect((await read(keep.id)).fields['title']).toBe('Checkout flow');
    const gone = await read(from.id);
    expect(gone.fields['status']).toBe(TRASH_STATUS);
    expect(gone.fields['trashedFrom']).toBe('doing');
    // The editor's write left the child out: the api moved it in the same write.
    expect((await read(child.id)).fields['parent']).toBe(keep.id);
    // One room op for the whole merge, every card in it.
    const ops = relayed.filter((r) => r.op?.kind === 'items');
    expect(ops).toHaveLength(1);
    expect(ops[0]!.op!.upserts!.map((u) => u.id).sort()).toEqual(
      [keep.id, from.id, child.id].sort(),
    );
  });

  it('leaves a link the kept card’s type cannot take on the merged-away card', async () => {
    const keep = await make({ title: 'Keep task', status: 'todo' });
    const from = await make({ title: 'Project', status: 'todo' }, 'project');
    const child = await make({ title: 'Child', parent: from.id });
    expect((await merge(keep, from)).status).toBe(200);
    expect((await read(child.id)).fields['parent']).toBe(from.id);
  });

  it('records the merge on both cards, each naming the other', async () => {
    const keep = await make({ title: 'Login fails', status: 'todo' });
    const from = await make({ title: 'Login broken', status: 'todo' });
    tick();
    await merge(keep, from, { priority: 'high' });
    const kept = (await call<ItemHistoryResponse>('GET', `/items/${keep.id}/history`)).body;
    expect(kept.entries[0]!.changes).toEqual([
      {
        kind: 'merged',
        from: { ref: expect.stringMatching(new RegExp(`-${from.key}$`)), title: 'Login broken' },
      },
      { kind: 'set', field: 'priority', value: 'high' },
    ]);
    const away = (await call<ItemHistoryResponse>('GET', `/items/${from.id}/history`)).body;
    expect(away.entries[0]!.changes[0]).toEqual({
      kind: 'mergedInto',
      into: { ref: expect.stringMatching(new RegExp(`-${keep.key}$`)), title: 'Login fails' },
    });
  });

  it.each([
    ['the two cards match field for field', { title: 'Login fails', status: 'todo' }],
    [
      'every pick is the kept card’s own',
      { title: 'Login broken', status: 'doing', priority: 'low' },
    ],
  ])('records the merge on the kept card when %s', async (_, fromFields) => {
    const keep = await make({ title: 'Login fails', status: 'todo' });
    const from = await make(fromFields);
    tick();
    relayed = [];
    expect((await merge(keep, from)).status).toBe(200);
    const kept = (await call<ItemHistoryResponse>('GET', `/items/${keep.id}/history`)).body;
    expect(kept.entries[0]!.changes).toEqual([
      {
        kind: 'merged',
        from: { ref: expect.stringMatching(new RegExp(`-${from.key}$`)), title: fromFields.title },
      },
    ]);
    const after = await read(keep.id);
    expect(after.fields).toEqual(keep.fields);
    expect(after.updatedAt).toBe(clock);
    // Still one room op, the kept card in it.
    const ops = relayed.filter((r) => r.op?.kind === 'items');
    expect(ops).toHaveLength(1);
    expect(ops[0]!.op!.upserts!.map((u) => u.id).sort()).toEqual([keep.id, from.id].sort());
  });

  it('adds the merged-away card’s threads to the kept card, leaving one already there', async () => {
    const keep = await make({ title: 'Keep', status: 'todo' });
    const from = await make({ title: 'From', status: 'todo' });
    const start = (id: string, text: string) =>
      call<CardThreadWriteResponse>('POST', `/items/${id}/threads`, { text });
    const own = (await start(from.id, 'Only on from')).body.thread!;
    const shared = (await start(keep.id, 'On both')).body.thread!;
    await call('POST', `/threads/${shared.id}/cards`, { projectId: 'p1', itemId: from.id });
    const kept = (await start(keep.id, 'Only on keep')).body.thread!;
    expect((await merge(keep, from)).status).toBe(200);
    const threads = (await call<CardThreadsResponse>('GET', '/threads')).body.threads;
    const cardsOf = (id: string) =>
      threads
        .find((t) => t.id === id)!
        .cards.map((c) => c.itemId)
        .sort();
    expect(cardsOf(own.id)).toEqual([keep.id, from.id].sort());
    expect(cardsOf(shared.id)).toEqual([keep.id, from.id].sort());
    expect(cardsOf(kept.id)).toEqual([keep.id]);
  });

  it('leaves a thread the kept card has no room for on the merged-away card, never dropped', async () => {
    const keep = await make({ title: 'Keep', status: 'todo' });
    const from = await make({ title: 'From', status: 'todo' });
    for (let i = 0; i < CARD_THREADS_MAX; i++)
      await call('POST', `/items/${keep.id}/threads`, { text: `Thread ${i}` });
    const extra = (
      await call<CardThreadWriteResponse>('POST', `/items/${from.id}/threads`, { text: 'One more' })
    ).body.thread!;
    expect((await merge(keep, from)).status).toBe(200);
    const threads = (await call<CardThreadsResponse>('GET', '/threads')).body.threads;
    expect(threads.find((t) => t.id === extra.id)!.cards.map((c) => c.itemId)).toEqual([from.id]);
  });

  it('is an Editor’s alone, on the whole plan', async () => {
    const keep = await make({ title: 'Keep', status: 'todo' });
    const from = await make({ title: 'From', status: 'todo' });
    for (const code of ['PART', 'LOOK'])
      expect((await merge(keep, from, {}, { owner: 'visitor', code })).status).toBe(403);
    expect((await merge(keep, from, {}, { agent: true })).status).toBe(403);
    const tab = await merge(keep, from, {}, { owner: 'visitor', code: 'TAB1' });
    expect([403, 404]).toContain(tab.status);
    expect((await read(from.id)).fields['status']).toBe('todo');
    expect((await merge(keep, from, {}, { owner: 'visitor', code: 'EDIT' })).status).toBe(200);
  });

  it('refuses a merge that does not trash its card, names one card twice, or a card that is gone', async () => {
    const keep = await make({ title: 'Keep', status: 'todo' });
    const from = await make({ title: 'From', status: 'todo' });
    const untrashed = await call<{ error: string }>('POST', '/items/patches', {
      items: [{ id: keep.id, set: { title: 'x' } }],
      merge: { keep: keep.id, from: from.id },
    });
    expect(untrashed).toEqual({ status: 400, body: { error: 'merge_invalid' } });
    const twice = await call('POST', '/items/patches', {
      items: [{ id: keep.id, set: { status: TRASH_STATUS } }],
      merge: { keep: keep.id, from: keep.id },
    });
    expect(twice.status).toBe(400);
    const missing = await call('POST', '/items/patches', {
      items: [{ id: from.id, set: { status: TRASH_STATUS } }],
      merge: { keep: 'nope', from: from.id },
    });
    expect(missing.status).toBe(404);
    expect((await read(keep.id)).fields['title']).toBe('Keep');
  });

  it('is undone by its inverse write, which records no merge', async () => {
    const keep = await make({ title: 'Keep', status: 'todo' });
    const from = await make({ title: 'From', status: 'doing' });
    tick();
    await merge(keep, from, { title: 'From' });
    tick();
    const undo = await call('POST', '/items/patches', {
      items: [
        { id: keep.id, set: { title: 'Keep' } },
        { id: from.id, set: { status: 'doing' }, clear: ['trashedFrom'] },
      ],
      undo: true,
    });
    expect(undo.status).toBe(200);
    expect((await read(from.id)).fields['status']).toBe('doing');
    const kept = (await call<ItemHistoryResponse>('GET', `/items/${keep.id}/history`)).body;
    expect(kept.entries[0]!.tag).toBe('undo');
    expect(kept.entries[0]!.changes.map((c) => c.kind)).not.toContain('merged');
  });
});

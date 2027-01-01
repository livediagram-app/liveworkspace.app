// A deleted team's work goes to whoever made it, or to whoever deleted the team where their account is closed
// (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "A deleted team"), at once when accounts names the team
// and from the frequent cron for every other.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { purgePerson, budgetOf } from './account-purge';
import {
  CHUNK,
  HELD_SQL,
  returnTeamsWork,
  sweepDeletedTeams,
  TEAMS_PER_CALL,
  TEAMS_PER_RUN,
} from './deleted-teams';
import type { Env } from './env';
import worker from './index';
import { body, call, h, makeItem, person, useHarness, type AppCall } from './test-support';

useHarness();
afterEach(() => vi.restoreAllMocks());

const ADA = 'user_ada';
const BEA = 'user_bea';
const CY = 'user_cy';
const GONE = 'deleted';

type Who = { deletedBy?: string | null; organisations?: string[]; admin?: string | null };
type Accounts = {
  // The deleted teams, with what is known of who deleted each; every other id is left out of the answer.
  deleted: Record<string, Who>;
  // Who has an account.
  open: string[];
  // Another answer than accounts' own, for one of its doors.
  odd?: Partial<Record<'teams-deleted' | 'people', () => Response>>;
};

let accounts: Accounts;
const doorOf = (c: AppCall) => /\/api\/account\/index\/([a-z-]+)$/.exec(c.url)?.[1];
const asked = (door: string) =>
  h.appCalls.filter((c) => doorOf(c) === door).map((c) => (c.body as { ids: string[] }).ids);

// Accounts, as its two doors answer.
function accountsSay(said: Partial<Accounts>) {
  accounts = { deleted: {}, open: [ADA, BEA, CY], ...said };
  h.appAnswer = (c) => {
    const door = doorOf(c);
    if (door !== 'teams-deleted' && door !== 'people') return new Response(null, { status: 200 });
    expect(c.headers.get('authorization')).toBe('Bearer merge-key');
    const odd = accounts.odd?.[door];
    if (odd) return odd();
    const { ids } = c.body as { ids: string[] };
    if (door === 'people') {
      const open = ids.filter((id) => accounts.open.includes(id));
      // Someone with no name yet still has an account.
      return Response.json({ people: open.map((id) => ({ id, name: null })) });
    }
    return Response.json({
      deleted: [
        ...ids.filter((id) => accounts.deleted[id]).map((id) => ({ id, ...accounts.deleted[id] })),
        // A team it wasn't asked about is ignored.
        { id: 'unasked' },
      ],
    });
  };
}

type ItemRow = {
  id: string;
  owner_id: string;
  team_id: string | null;
  scope: string;
  folder_id: string | null;
  updated_at: number;
  trashed_at: number | null;
  purge_at: number | null;
};

function addItem(
  id: string,
  owner: string,
  team: string | null,
  options: { folder?: string; trashedAt?: number; purgeAt?: number; app?: string } = {},
) {
  const app = options.app ?? 'liveplanner';
  h.db.sql
    .prepare(
      `INSERT INTO items (id, app, kind, owner_id, team_id, scope, folder_id, title, created_at, updated_at,
                          trashed_at, purge_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 7, ?, ?)`,
    )
    .run(
      id,
      app,
      app === 'liveplanner' ? 'plan' : 'canvas',
      owner,
      team,
      team ? `t:${team}` : `p:${owner}`,
      options.folder ?? null,
      id,
      options.trashedAt ?? null,
      options.purgeAt ?? null,
    );
}
function addFolder(id: string, owner: string, team: string | null, parent: string | null = null) {
  h.db.sql
    .prepare(
      `INSERT INTO folders (id, name, parent_id, owner_id, team_id, scope, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 1, 1)`,
    )
    .run(id, id, parent, owner, team, team ? `t:${team}` : `p:${owner}`);
}
const rows = <T = Record<string, unknown>>(query: string, ...args: (string | number | null)[]) =>
  h.db.sql.prepare(query).all(...args) as T[];
const item = (id: string) => rows<ItemRow>('SELECT * FROM items WHERE id = ?', id)[0]!;
const folders = () => rows<{ id: string }>('SELECT id FROM folders ORDER BY id').map((r) => r.id);
const moves = () =>
  rows<{ item_id: string }>(`SELECT * FROM events WHERE type = 'moved' ORDER BY item_id`);
const snapshot = () => JSON.stringify([rows('SELECT * FROM items'), rows('SELECT * FROM folders')]);

const poke = (teamIds: unknown, auth: string | null = 'merge-key', method = 'POST') =>
  call('/internal/teams-deleted', {
    method,
    auth,
    body: method === 'POST' ? { teamIds } : undefined,
  });

const now = 1_790_000_000_000;

describe('a team accounts names as deleted', () => {
  it('gives each item to whoever made it, at the top of My Work, and its folders go', async () => {
    accountsSay({ deleted: { D: { deletedBy: ADA } } });
    addFolder('f', ADA, 'D');
    addFolder('f-in', BEA, 'D', 'f');
    addFolder('f-live', ADA, 'live');
    addFolder('f-own', BEA, null);
    addItem('ada', ADA, 'D', { folder: 'f' });
    addItem('bea', BEA, 'D', { folder: 'f-in' });
    addItem('live', BEA, 'live', { folder: 'f-live' });
    addItem('own', BEA, null, { folder: 'f-own' });
    addItem('unasked', BEA, 'unasked');
    // A course asked of everyone in the team, on an item leaving it and on one that stays.
    for (const [id, team] of [
      ['ada', 'D'],
      ['live', 'live'],
    ] as const) {
      h.db.sql
        .prepare(
          `INSERT INTO item_courses (item_id, course_id, app, title, steps, audience, asked_at)
           VALUES (?, 'c1', 'liveknowledge', 'Onboarding', 5, 'everyone', 1)`,
        )
        .run(id);
      h.db.sql
        .prepare(`INSERT INTO item_course_audience VALUES (?, ?, 'c1', 1)`)
        .run(`t:${team}`, id);
    }

    const res = await poke(['D']);
    expect(res.status).toBe(200);
    expect(await body(res)).toEqual({ done: true, items: 2 });
    expect(item('ada')).toMatchObject({
      owner_id: ADA,
      team_id: null,
      scope: `p:${ADA}`,
      folder_id: null,
    });
    // A move leaves the last change to what is in it.
    expect(item('bea')).toMatchObject({
      owner_id: BEA,
      team_id: null,
      scope: `p:${BEA}`,
      folder_id: null,
      updated_at: 7,
    });
    expect(folders()).toEqual(['f-live', 'f-own']);
    expect(rows('SELECT member FROM item_course_audience')).toEqual([{ member: 't:live' }]);
    // Another team's item, and one of nobody's team, stand.
    expect(item('live')).toMatchObject({ team_id: 'live', folder_id: 'f-live' });
    expect(item('unasked').team_id).toBe('unasked');
    expect(item('own')).toMatchObject({ scope: `p:${BEA}`, folder_id: 'f-own' });
    // Its History says where it went, in nobody's name.
    expect(moves()).toHaveLength(2);
    expect(moves()[0]).toMatchObject({
      item_id: 'ada',
      actor_id: null,
      title: 'ada',
      app: 'liveplanner',
    });
    expect(JSON.parse(String((moves()[0] as { detail?: unknown }).detail))).toEqual({
      folderName: null,
      teamId: null,
      fromTeamId: 'D',
    });
    // Nobody's closed account to place: who deleted it was never needed.
    expect(asked('people')).toEqual([[ADA, BEA]]);
  });

  it('lets the maker open, list and move it, and its share link works on', async () => {
    const bea = await person(BEA, { teams: [{ id: 'D' }] });
    const made = await makeItem(bea.auth, { teamId: 'D', title: 'Plan' });
    const shared = await call(`/items/${made.id}/share`, {
      method: 'POST',
      auth: bea.auth,
      body: { level: 'view' },
    });
    expect(shared.status).toBeLessThan(300);
    const link = rows<{ code: string }>('SELECT code FROM share_links WHERE item_id = ?', made.id);
    // The team is gone from her next token.
    const after = await person(BEA);
    expect((await call(`/items/${made.id}`, { auth: after.auth })).status).not.toBe(200);
    accountsSay({ deleted: { D: {} } });
    await poke(['D']);
    expect((await call(`/items/${made.id}`, { auth: after.auth })).status).toBe(200);
    const list = await body<{ items: { id: string }[] }>(
      await call('/items', { auth: after.auth }),
    );
    expect(list.items.map((i) => i.id)).toContain(made.id);
    expect(rows('SELECT code FROM share_links WHERE item_id = ?', made.id)).toEqual(link);
    const renamed = await call(`/items/${made.id}`, {
      method: 'PATCH',
      auth: after.auth,
      body: { title: 'Mine' },
    });
    expect(renamed.status).toBe(200);
  });

  it("puts what was in the Trash in its maker's, its purge date kept", async () => {
    accountsSay({ deleted: { D: {} } });
    addItem('bin', BEA, 'D', { trashedAt: 50, purgeAt: 99 });
    await poke(['D']);
    expect(item('bin')).toMatchObject({
      scope: `p:${BEA}`,
      team_id: null,
      trashed_at: 50,
      purge_at: 99,
    });
  });

  it('keeps a Space made by Call, as a move does, and tells the Drive mirrors', async () => {
    const signals: Record<string, unknown>[] = [];
    h.db.env = {
      ...h.db.env,
      DRIVE_KEY_INDEX: 'drive-key',
      DRIVE: {
        fetch: async (_url: string, init: RequestInit) => {
          signals.push(JSON.parse(String(init.body)) as Record<string, unknown>);
          return new Response(null, { status: 204 });
        },
      } as unknown as Fetcher,
    } as Env;
    h.db.sql.prepare('INSERT INTO drive_teams (team_id, since) VALUES (?, 1)').run(`my_${BEA}`);
    h.db.sql.prepare('INSERT INTO drive_teams (team_id, since) VALUES (?, 1)').run('D');
    accountsSay({ deleted: { D: {} } });
    addItem('space', BEA, 'D', { app: 'livehuddle' });
    h.db.sql
      .prepare(
        `INSERT INTO item_calls (id, item_id, space_id, host_id, started_at, updated_at, made) VALUES ('c', 'space', 'space', ?, 1, 1, 1)`,
      )
      .run(BEA);
    await poke(['D']);
    expect(rows('SELECT made FROM item_calls')).toEqual([{ made: 0 }]);
    expect(signals).toHaveLength(2);
    expect(signals).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ teamId: `my_${BEA}`, itemIds: ['space'] }),
        expect.objectContaining({ teamId: 'D', itemIds: ['space'] }),
      ]),
    );
  });

  it('answers accounts alone, for a list of ids alone', async () => {
    accountsSay({ deleted: { D: {} } });
    addItem('bea', BEA, 'D');
    expect((await poke(['D'], null)).status).toBe(401);
    expect((await poke(['D'], 'nope')).status).toBe(401);
    expect((await poke(undefined, 'merge-key', 'GET')).status).toBe(404);
    expect((await poke('D')).status).toBe(400);
    expect((await poke(['no good'])).status).toBe(400);
    expect((await poke(Array.from({ length: 201 }, (_, i) => `t${i}`))).status).toBe(400);
    expect(item('bea').team_id).toBe('D');
  });
});

describe('an item whose maker has no account', () => {
  // Bea's account is closed, before her items were anonymised (`left`) and after (`old`, `bin`).
  function arrange() {
    addFolder('f', ADA, 'D');
    addItem('ada', ADA, 'D', { folder: 'f' });
    addItem('old', GONE, 'D', { folder: 'f' });
    addItem('left', BEA, 'D');
    addItem('bin', GONE, 'D', { trashedAt: 50, purgeAt: 99 });
  }
  const goesToCy = () => {
    for (const id of ['old', 'left', 'bin']) {
      expect(item(id)).toMatchObject({
        owner_id: CY,
        scope: `p:${CY}`,
        team_id: null,
        folder_id: null,
      });
    }
    expect(item('bin')).toMatchObject({ trashed_at: 50, purge_at: 99 });
    expect(item('ada')).toMatchObject({ owner_id: ADA, scope: `p:${ADA}` });
    expect(folders()).toEqual([]);
  };
  const audit = (
    organisation: string,
    team: string,
    actor: string | null,
    change = 'team_deleted',
  ) =>
    h.db.sql
      .prepare(
        `INSERT INTO team_audit_events (team_id, id, type, app, actor_id, title, detail, occurred_at)
         VALUES (?, ?, 'organisation_changed', 'liveworkspace', ?, 'Acme', ?, 1)`,
      )
      .run(
        organisation,
        `${organisation}:${team}:${change}`,
        actor,
        JSON.stringify({ teamId: organisation, change, targetTeamId: team }),
      );

  it('goes to whoever deleted the team, on both paths', async () => {
    accountsSay({ deleted: { D: { deletedBy: CY } }, open: [ADA, CY] });
    arrange();
    await poke(['D']);
    goesToCy();
    h.db.sql.exec('DELETE FROM items; DELETE FROM folders');
    arrange();
    expect(await sweepDeletedTeams(h.db.env, now)).toMatchObject({ teams: 1, items: 4, left: 0 });
    goesToCy();
  });

  it("knows an organisation's admin from its audit log, over what the team's rows say", async () => {
    accountsSay({
      deleted: { D: { organisations: ['org_new', 'org_old'], admin: ADA } },
      open: [ADA, CY],
    });
    audit('org_old', 'other', ADA);
    audit('org_old', 'D', ADA, 'team_added');
    audit('org_old', 'D', CY);
    arrange();
    await sweepDeletedTeams(h.db.env, now);
    goesToCy();
  });

  it("goes to the one admin the team's rows name when no event says", async () => {
    accountsSay({ deleted: { D: { organisations: ['org_new'], admin: CY } }, open: [ADA, CY] });
    arrange();
    await sweepDeletedTeams(h.db.env, now);
    goesToCy();
  });

  // Ada's goes to her either way; nobody else's moves, is deleted, or is tried for ever.
  async function staysPut() {
    const before = ['old', 'left', 'bin'].map(item);
    expect(await sweepDeletedTeams(h.db.env, now)).toEqual({
      teams: 1,
      items: 1,
      folders: 0,
      left: 3,
      done: true,
    });
    expect(['old', 'left', 'bin'].map(item)).toEqual(before);
    // Its folder stays with it.
    expect(folders()).toEqual(['f']);
    expect(item('ada')).toMatchObject({ scope: `p:${ADA}`, folder_id: null });
    const after = snapshot();
    expect(await sweepDeletedTeams(h.db.env, now)).toMatchObject({ items: 0, left: 3, done: true });
    expect(snapshot()).toBe(after);
    expect(moves()).toHaveLength(1);
  }

  it.each([
    ["the deleter's account is closed too", { deletedBy: CY }],
    ['nobody can say who deleted it', {}],
    ['it closed with an account', { deletedBy: null, organisations: [], admin: null }],
  ])('is left exactly as it is, and counted, when %s', async (_, who) => {
    accountsSay({ deleted: { D: who }, open: [ADA] });
    arrange();
    await staysPut();
  });

  it("is left when the audit log's deleter has closed their account, whatever the rows say", async () => {
    accountsSay({ deleted: { D: { organisations: ['org'], admin: CY } }, open: [ADA, CY] });
    audit('org', 'D', GONE);
    arrange();
    await staysPut();
  });
});

describe('when accounts cannot say', () => {
  const down = () => new Response('{}', { status: 503 });
  it.each([
    ['the teams are not answered', { 'teams-deleted': down }],
    ['the teams are not a list', { 'teams-deleted': () => Response.json({ deleted: 'D' }) }],
    ['the teams are not JSON', { 'teams-deleted': () => new Response('nope') }],
    [
      'the teams are nonsense',
      { 'teams-deleted': () => Response.json({ deleted: [null, 7, 'D'] }) },
    ],
    ['the people are not answered', { people: down }],
    ['the people are not a list', { people: () => Response.json({}) }],
    [
      'accounts is unreachable',
      {
        'teams-deleted': () => {
          throw new TypeError('fetch failed');
        },
      },
    ],
  ])('changes nothing: %s', async (_, odd) => {
    accountsSay({ deleted: { D: { deletedBy: ADA } }, odd });
    addFolder('f', BEA, 'D');
    addItem('bea', BEA, 'D', { folder: 'f' });
    addItem('old', GONE, 'D');
    const before = snapshot();
    await sweepDeletedTeams(h.db.env, now);
    await poke(['D']);
    expect(snapshot()).toBe(before);
    expect(moves()).toEqual([]);
  });

  it('changes nothing when only the deleter is not answered', async () => {
    accountsSay({ deleted: { D: { deletedBy: CY } } });
    let calls = 0;
    accounts.odd = {
      people: () => (calls++ === 0 ? Response.json({ people: [{ id: ADA }] }) : down()),
    };
    addItem('ada', ADA, 'D');
    addItem('old', GONE, 'D');
    const before = snapshot();
    expect(await sweepDeletedTeams(h.db.env, now)).toMatchObject({ items: 0, done: false });
    expect(snapshot()).toBe(before);
  });

  it('changes nothing for a live team, one accounts does not know, or without the key', async () => {
    accountsSay({});
    addItem('live', BEA, 'live');
    addItem('unknown', BEA, 'who');
    const before = snapshot();
    expect(await sweepDeletedTeams(h.db.env, now)).toMatchObject({ teams: 0, done: true });
    expect(await body(await poke(['who', 'live']))).toEqual({ done: true, items: 0 });
    h.appCalls = [];
    const keyless = { ...h.db.env, MERGE_KEY: undefined } as Env;
    expect(await sweepDeletedTeams(keyless, now)).toMatchObject({ done: false });
    expect(
      await returnTeamsWork(keyless, ['live'], budgetOf({ ms: 5000, calls: 50 })),
    ).toMatchObject({
      done: false,
    });
    expect(h.appCalls).toEqual([]);
    expect(snapshot()).toBe(before);
  });
});

describe('the frequent cron', () => {
  it('repairs teams deleted long ago, one holding only a folder too, and a second run finds nothing', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    accountsSay({ deleted: { D: {}, E: {} } });
    addItem('bea', BEA, 'D');
    addFolder('empty', ADA, 'E');
    addItem('live', BEA, 'live');
    await worker.scheduled({ cron: '*/15 * * * *' } as ScheduledController, h.db.env);
    expect(item('bea').scope).toBe(`p:${BEA}`);
    expect(folders()).toEqual([]);
    const after = snapshot();
    h.appCalls = [];
    expect(await sweepDeletedTeams(h.db.env, now)).toEqual({
      teams: 0,
      items: 0,
      folders: 0,
      left: 0,
      done: true,
    });
    expect(asked('teams-deleted')).toEqual([['live']]);
    expect(snapshot()).toBe(after);
    expect(moves()).toHaveLength(1);
  });

  const ids = (n: number) =>
    Array.from(
      { length: n },
      (_, i) => `${((i * 2654435761) >>> 0).toString(16).padStart(8, '0')}-${i}`,
    );

  it('asks about every team held, a page a call, whenever it starts', async () => {
    accountsSay({});
    const teams = ids(TEAMS_PER_CALL * 2 + 30);
    h.db.sql.exec('BEGIN');
    teams.forEach((t, i) => addItem(`i${i}`, BEA, t, i % 3 === 0 ? { trashedAt: 1 } : {}));
    h.db.sql.exec('COMMIT');
    for (const run of [0, 1, 2]) {
      h.appCalls = [];
      expect(await sweepDeletedTeams(h.db.env, now + run * 15 * 60_000)).toMatchObject({
        done: true,
      });
      const calls = asked('teams-deleted');
      expect(Math.max(...calls.map((c) => c.length))).toBeLessThanOrEqual(TEAMS_PER_CALL);
      expect(calls.flat().sort()).toEqual([...teams].sort());
    }
  });

  it('starts somewhere else each run, so past its bound every team is still reached', async () => {
    accountsSay({});
    const teams = ids(TEAMS_PER_RUN + 1_000);
    h.db.sql.exec('BEGIN');
    teams.forEach((t, i) => addItem(`i${i}`, BEA, t));
    h.db.sql.exec('COMMIT');
    const seen = new Set<string>();
    for (const run of [0, 1, 2, 3]) {
      h.appCalls = [];
      await sweepDeletedTeams(h.db.env, now + run * 15 * 60_000);
      const calls = asked('teams-deleted');
      expect(calls.length).toBeLessThanOrEqual(TEAMS_PER_RUN / TEAMS_PER_CALL + 1);
      for (const id of calls.flat()) seen.add(id);
    }
    expect(seen.size).toBe(teams.length);
  });

  it('lists the teams by seeks, never a scan of the items', () => {
    const plan = rows<{ detail: string }>(`EXPLAIN QUERY PLAN ${HELD_SQL}`, 't:', 't;', 100);
    const reads = plan.map((p) => p.detail).filter((d) => /\b(items|folders)\b/.test(d));
    expect(reads.length).toBeGreaterThan(0);
    for (const read of reads) expect(read).toMatch(/^SEARCH .*scope>\? AND scope<\?/);
  });
});

describe('a large team', () => {
  const big = (n: number) => {
    h.db.sql.exec('BEGIN');
    for (let i = 0; i < n; i++)
      addItem(`i${i}`, i % 2 ? ADA : BEA, 'D', i % 5 ? {} : { trashedAt: 1 });
    h.db.sql.exec('COMMIT');
  };
  const held = () =>
    rows<{ n: number }>(`SELECT COUNT(*) AS n FROM items WHERE team_id = 'D'`)[0]!.n;

  it('moves in chunks within one call', async () => {
    accountsSay({ deleted: { D: {} } });
    big(CHUNK * 5 + 7);
    const batch = vi.spyOn(h.db.env.INDEX_DB, 'batch');
    expect(await body(await poke(['D']))).toEqual({ done: true, items: CHUNK * 5 + 7 });
    expect(batch).toHaveBeenCalledTimes(6);
    expect(held()).toBe(0);
    expect(moves()).toHaveLength(CHUNK * 5 + 7);
  });

  it('stops at its budget, and the next run carries on from there', async () => {
    accountsSay({ deleted: { D: {} } });
    addFolder('f', ADA, 'D');
    big(CHUNK * 3);
    // The two questions, the owners, their own spaces, and one chunk.
    const cut = await returnTeamsWork(h.db.env, ['D'], budgetOf({ ms: 60_000, calls: 7 }));
    expect(cut).toMatchObject({ items: CHUNK, folders: 0, done: false });
    expect(held()).toBe(CHUNK * 2);
    expect(folders()).toEqual(['f']);
    expect(await sweepDeletedTeams(h.db.env, now)).toMatchObject({
      items: CHUNK * 2,
      folders: 1,
      done: true,
    });
    expect(held()).toBe(0);
    // Each once: nothing was moved twice.
    expect(new Set(moves().map((m) => m.item_id)).size).toBe(CHUNK * 3);
    expect(moves()).toHaveLength(CHUNK * 3);
  });
});

it('leaves an item somebody moved after it was read where they put it', async () => {
  accountsSay({ deleted: { D: {} } });
  addFolder('mine', BEA, null);
  addItem('raced', BEA, 'D');
  addItem('bea', BEA, 'D');
  const db = h.db.env.INDEX_DB;
  const real = db.batch.bind(db);
  vi.spyOn(db, 'batch').mockImplementationOnce((statements) => {
    // Its maker's own move into a folder of hers lands between the read and the write.
    h.db.sql
      .prepare(`UPDATE items SET team_id = NULL, scope = ?, folder_id = 'mine' WHERE id = 'raced'`)
      .run(`p:${BEA}`);
    return real(statements);
  });
  expect(await body(await poke(['D']))).toEqual({ done: true, items: 1 });
  expect(item('raced')).toMatchObject({ owner_id: BEA, scope: `p:${BEA}`, folder_id: 'mine' });
  expect(item('bea').scope).toBe(`p:${BEA}`);
  expect(moves().map((m) => m.item_id)).toEqual(['bea']);
});

it("closing an account takes its own items in the team closed with it; everyone else's go to them", async () => {
  // Ada ran D alone; Bea made one there before she left, and has a webhook on it.
  accountsSay({ deleted: { D: {} }, open: [BEA] });
  addFolder('f', ADA, 'D');
  addItem('ada', ADA, 'D', { folder: 'f' });
  addItem('bea', BEA, 'D', { folder: 'f' });
  addItem('old', GONE, 'D');
  for (const id of ['ada', 'bea']) {
    h.db.sql
      .prepare(
        `INSERT INTO webhooks (id, item_id, kind, name, url_sealed, host, events, created_by, created_at)
         VALUES (?, ?, 'json', 'Hook', 'x', 'example.com', '[]', ?, 1)`,
      )
      .run(`w-${id}`, id, BEA);
  }
  await purgePerson(h.db.env, ADA, ['D'], budgetOf({ ms: 60_000, calls: 300 }), now);
  expect(rows('SELECT id FROM items ORDER BY id')).toEqual([{ id: 'bea' }, { id: 'old' }]);
  expect(rows('SELECT id FROM webhooks')).toEqual([{ id: 'w-bea' }]);
  await poke(['D']);
  expect(item('bea')).toMatchObject({
    owner_id: BEA,
    scope: `p:${BEA}`,
    team_id: null,
    folder_id: null,
  });
  // Nobody deleted the team: what a closed account made there stays as it is.
  expect(item('old')).toMatchObject({ owner_id: GONE, team_id: 'D' });
});

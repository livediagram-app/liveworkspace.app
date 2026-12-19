import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('../person/profiles', () => import('../test-profiles'));
const ai = vi.hoisted(() => ({
  asked: [] as unknown[],
  text: 'Two cards were finished. One card moved back.',
  refused: null as Response | null,
}));
vi.mock('@liveworkspace/ask/server', async (load) => {
  const real = await load<typeof import('@liveworkspace/ask/server')>();
  return {
    ...real,
    openAiDraft: vi.fn(async () =>
      ai.refused
        ? { refused: ai.refused }
        : {
            provider: 'built-in',
            ask: async (request: unknown) => {
              ai.asked.push(request);
              return { text: ai.text, model: 'test-model' };
            },
            charge: async () => null,
          },
    ),
  };
});
import { clearTestProfiles, setTestProfile } from '../test-profiles';
import type { CatchUpResponse, ItemResponse } from '@liveplanner/api-schema';
import { CATCH_UP_ENTRIES_MAX, DAY_MS, presetSetup, type Item } from '@liveplanner/items';
import { sqliteD1, testShareLink, type SqliteD1 } from '../test-sqlite-d1';
import { makeTestRouteContext } from './test-route-context';
import { handleProjects } from './projects';
import { catchUpSinceOf } from './catch-up-route';
import { CATCH_UP_SUMMARY_CHARS_MAX, cleanCatchUpSummary } from './catch-up-summary-route';

// Catch Up's read and AI summary (docs/specs/026-plan/catch-up.md; blueprint catch-up.md C2, C3): every entry since a
// time by anyone but the reader, a tab-scoped link only its tab's cards, the range's refusals, the cap; the summary
// for a signed-in reader, from card ids alone.

let sql: SqliteD1;

type Who = { owner?: string | null; code?: string; account?: boolean };

async function call<T = unknown>(method: string, path: string, body?: unknown, who: Who = {}) {
  const owner = who.owner === undefined ? 'owner' : who.owner;
  const ctx = makeTestRouteContext(method, `/api/projects/p1${path}`, {
    env: sql.env,
    owner,
    ...(who.account && owner ? { accountUserId: owner } : {}),
    ...(who.code ? { headers: { 'X-Share-Code': who.code } } : {}),
    ...(body === undefined ? {} : { body }),
    waitUntil: () => undefined,
  });
  const res = await handleProjects(ctx);
  const text = await res.text();
  return { status: res.status, body: (text ? JSON.parse(text) : null) as T };
}

const NOW = Date.now();
const read = (since: number | string, who: Who = {}, more = '') =>
  call<CatchUpResponse & { error?: string }>(
    'GET',
    `/catch-up?since=${since}${more}`,
    undefined,
    who,
  );
const make = async (fields: Item['fields'], who: Who = {}) =>
  (await call<ItemResponse>('POST', '/items', { type: 'task', fields }, who)).body.item;
const visitor: Who = { owner: 'visitor', code: 'PART' };

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
  vi.spyOn(console, 'info').mockImplementation(() => undefined);
  ai.asked = [];
  ai.refused = null;
  sql = sqliteD1();
  (sql.env as unknown as { PLAN_ROOM: unknown }).PLAN_ROOM = {
    idFromName: (n: string) => n,
    get: () => ({ fetch: async () => new Response(null, { status: 204 }) }),
  };
  clearTestProfiles();
  setTestProfile('owner', 'Webber', '#3b82f6');
  setTestProfile('visitor', 'Vee', '#16a34a');
  const board = (id: string) => ({
    id,
    type: 'shape',
    shape: 'plan-board',
    x: 0,
    y: 0,
    width: 800,
    height: 500,
    planBoard: presetSetup('bug-triage'),
  });
  sql.sql.exec(`INSERT INTO test_plans (id, owner_id, name, shareable, saved_at, created_at)
                VALUES ('p1', 'owner', 'Plan', 1, 1, 1)`);
  sql.sql
    .prepare(`INSERT INTO tabs (id, name, data, updated_at) VALUES ('t1', 'Board', ?, 1)`)
    .run(JSON.stringify({ elements: [board('b1')] }));
  sql.sql.exec(
    `INSERT INTO plan_tabs (plan_id, tab_id, order_index, added_at) VALUES ('p1', 't1', 0, 1)`,
  );
  testShareLink(sql, 'p1', 'PART', 'participate');
  testShareLink(sql, 'p1', 'LOOK', 'view');
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('the read', () => {
  it('answers others’ entries since the time, newest first, never the reader’s own or an author id', async () => {
    vi.setSystemTime(NOW - 3 * DAY_MS);
    await make({ title: 'Old', status: 'todo' }, visitor);
    vi.setSystemTime(NOW - DAY_MS);
    const theirs = await make({ title: 'Theirs', status: 'todo' }, visitor);
    vi.setSystemTime(NOW - DAY_MS + 1000);
    await make({ title: 'Mine', status: 'todo' });
    vi.setSystemTime(NOW - 1000);
    await call('POST', `/items/${theirs.id}/move`, { status: 'done' }, visitor);
    vi.setSystemTime(NOW);
    const res = await read(NOW - 2 * DAY_MS);
    expect(res.status).toBe(200);
    expect(res.body.truncated).toBe(false);
    expect(res.body.since).toBe(NOW - 2 * DAY_MS);
    expect(res.body.entries.map((e) => [e.itemId, e.changes[0]!.kind])).toEqual([
      [theirs.id, 'moved'],
      [theirs.id, 'created'],
    ]);
    expect(res.body.entries[0]!.by).toEqual({ name: 'Vee', color: '#16a34a' });
    expect(JSON.stringify(res.body)).not.toMatch(/"id":"p-|visitor/);
    // The other person reads the owner's.
    const theirView = await read(NOW - 2 * DAY_MS, visitor);
    expect(theirView.body.entries.map((e) => e.by.name)).toEqual(['Webber']);
  });

  it('is read by a Viewer, and a tab-scoped link reads only its tab’s cards', async () => {
    const card = await make({ title: 'On the tab', status: 'todo' }, visitor);
    const other = await make({ title: 'Elsewhere', status: 'todo' }, visitor);
    const viewer = await read(NOW - DAY_MS, { owner: 'looker', code: 'LOOK' });
    expect(viewer.status).toBe(200);
    expect(viewer.body.entries.map((e) => e.itemId).sort()).toEqual([card.id, other.id].sort());
    // A tab holding one card alone, and a link confined to it.
    sql.sql.prepare(`INSERT INTO tabs (id, name, data, updated_at) VALUES ('t2', 'One', ?, 1)`).run(
      JSON.stringify({
        elements: [
          {
            id: 'c1',
            type: 'shape',
            shape: 'plan-card',
            x: 0,
            y: 0,
            width: 200,
            height: 100,
            planCard: { itemId: card.id },
          },
        ],
      }),
    );
    sql.sql.exec(
      `INSERT INTO plan_tabs (plan_id, tab_id, order_index, added_at) VALUES ('p1', 't2', 1, 1)`,
    );
    testShareLink(sql, 'p1', 'TAB2', 'view', 'never', 't2');
    const scoped = await read(NOW - DAY_MS, { owner: 'looker', code: 'TAB2' }, '&tabId=t2');
    expect(scoped.status).toBe(200);
    expect(scoped.body.entries.map((e) => e.itemId)).toEqual([card.id]);
  });

  it('answers the newest entries up to its cap and says so past it', async () => {
    const card = await make({ title: 'Busy', status: 'todo' }, visitor);
    const insert = sql.sql.prepare(
      `INSERT INTO item_history (plan_id, item_id, at, by, changes) VALUES ('p1', ?, ?, ?, ?)`,
    );
    const by = JSON.stringify({ id: 'x', name: 'X', color: '#000' });
    for (let i = 0; i < CATCH_UP_ENTRIES_MAX; i++)
      insert.run(card.id, NOW - 1000 + i, by, '[{"kind":"set","field":"title","value":"x"}]');
    const res = await read(NOW - DAY_MS);
    expect(res.body.truncated).toBe(true);
    expect(res.body.entries).toHaveLength(CATCH_UP_ENTRIES_MAX);
    expect(res.body.entries[0]!.at).toBe(NOW - 1000 + CATCH_UP_ENTRIES_MAX - 1);
  });

  it('refuses a since that is not a time in the last 30 days', async () => {
    for (const since of ['', 'abc', '-5', '1e3', String(NOW - 31 * DAY_MS)]) {
      const res = await read(encodeURIComponent(since));
      expect([since, res.status, res.body.error]).toEqual([since, 400, 'catch_up_range']);
    }
    expect((await call('POST', '/catch-up?since=1')).status).toBe(405);
  });

  it('reads the since by its digits alone', () => {
    expect(catchUpSinceOf(null, NOW)).toBeNull();
    expect(catchUpSinceOf('1'.repeat(16), NOW)).toBeNull();
    expect(catchUpSinceOf(String(NOW), NOW)).toBe(NOW);
  });

  it('reads a since past now (Mark All Seen on a device clock ahead of the server) as now, never a refusal', async () => {
    expect(catchUpSinceOf(String(NOW + 5_000), NOW)).toBe(NOW);
    const res = await read(NOW + 5_000);
    expect(res.status).toBe(200);
    expect(res.body.since).toBe(NOW);
    expect(res.body.entries).toEqual([]);
  });
});

describe('the summary', () => {
  const counts = { finished: 1, new: 0, back: 0, overdue: 0, comments: 2 };
  const summary = (body: unknown, who: Who = { account: true }) =>
    call<{ summary?: string; error?: string }>('POST', '/catch-up/summary', body, who);

  it('asks a guest to sign in, and refuses a body it cannot read', async () => {
    expect((await summary({ counts, cards: [] }, {})).body.error).toBe('catch_up_needs_account');
    expect((await summary({ counts: {}, cards: [] })).body.error).toBe('catch_up_invalid');
    expect((await call('GET', '/catch-up/summary')).status).toBe(405);
  });

  it('tells the model the counts and the cards’ numbers and titles it read, and cuts its reply', async () => {
    const card = await make({ title: 'Ship the login', status: 'todo' }, visitor);
    ai.text = 'First thing **done**.\nSecond thing moved. A third sentence goes.';
    const res = await summary({
      counts,
      cards: [
        { id: card.id, group: 'finished' },
        { id: 'not-a-card', group: 'new' },
      ],
    });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      summary: 'First thing done. Second thing moved.',
      provider: 'built-in',
      model: 'test-model',
    });
    const asked = JSON.stringify(ai.asked[0]);
    expect(asked).toContain('Ship the login');
    expect(asked).toContain('Finished: 1');
    expect(asked).not.toContain('not-a-card');
  });

  it('answers the AI’s refusal, and a reply with no words as a failure', async () => {
    ai.refused = new Response(JSON.stringify({ error: 'ai_off' }), { status: 403 });
    expect((await summary({ counts, cards: [] })).status).toBe(403);
    ai.refused = null;
    ai.text = '   ';
    expect((await summary({ counts, cards: [] })).body.error).toBe('catch_up_failed');
  });
});

describe('cleanCatchUpSummary', () => {
  it('keeps two sentences, drops Markdown marks and stops at its length', () => {
    expect(cleanCatchUpSummary('## One. Two! Three?')).toBe('One. Two!');
    expect(cleanCatchUpSummary('no end')).toBe('no end');
    const long = cleanCatchUpSummary('word '.repeat(200));
    expect(long.length).toBeLessThanOrEqual(CATCH_UP_SUMMARY_CHARS_MAX);
    expect(long.endsWith('word')).toBe(true);
  });
});

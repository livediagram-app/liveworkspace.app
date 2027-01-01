import { bakerySite } from '@livesites/site-build/testing';
import { describeRevertChecks } from '@liveworkspace/api-core/testing/changeset-checks-suite';
import { CHANGESET_PART_MAX_BYTES } from '@livesites/api-schema';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { sentJson } from '@liveworkspace/vitest-config/sent-request';
import { NO_ELEMENTS_WORDS } from '@livesites/api-schema';
import type { Element } from '@livesites/design';
import { testShareLink } from '../test-sqlite-d1';
import { sqliteD1, type SqliteD1 } from '../test-sqlite-d1';
import { captureTelemetry, TELEMETRY_ON } from '@liveworkspace/telemetry/testing';
import type { Env } from '../types';
import { TabTooLargeError } from '../limits';
import { makeTestRouteContext } from './test-route-context';
import type { Site } from '@livesites/design/site';
import { recordChangeset } from '../changesets/test-changeset';
import { refreshAfterRead } from './changesets';
import { handleSites } from './sites';
import { resetProfiles, seedProfile } from '../test-profiles';
vi.mock('../accounts/profiles', async () =>
  (await import('../test-profiles')).fakeProfilesModule(),
);

// The changeset routes end to end on real SQLite (docs/specs/024-agents/agent-changesets.md; blueprint
// "Testing"): the refused submit, list, one, revert, with a recording room.

const OWNER = 'user_owner';
const box = (id: string, label = id, x = 0): Element => ({
  id,
  type: 'shape',
  shape: 'square',
  x,
  y: 0,
  width: 120,
  height: 60,
  label,
});

type Selection = { elementIds: string[]; name: string; color: string; mine: boolean };

function room(selections: Selection[] | 'down' = []) {
  const calls: { url: string; body: unknown }[] = [];
  const binding = {
    idFromName: (name: string) => name,
    get: () => ({
      fetch: async (input: string, init?: RequestInit) => {
        calls.push({ url: input, body: init?.body ? sentJson(init) : null });
        if (input.includes('/selections')) {
          return selections === 'down'
            ? new Response('no', { status: 500 })
            : Response.json({ selections });
        }
        return new Response(null, { status: 204 });
      },
    }),
  };
  return { calls, binding };
}

type Who = { owner?: string; token?: boolean; headers?: Record<string, string> };

// Work the routes schedule off the response path (telemetry, the index's events), awaited by `settled`.
const pending: Promise<unknown>[] = [];
const settled = () => Promise.all(pending.splice(0));

function call(db: SqliteD1, method: string, path: string, body?: unknown, who: Who = {}) {
  const owner = who.owner ?? OWNER;
  return handleSites(
    makeTestRouteContext(method, path, {
      env: db.env,
      owner,
      accountUserId: who.token ? null : owner,
      verifiedUserId: owner,
      body,
      headers: who.headers,
      token: who.token ? { id: 'tok_1' } : null,
      waitUntil: (p) => void pending.push(p),
    }),
  );
}

async function setUp(
  selections: Selection[] | 'down' = [],
  elements = [box('a'), box('b', 'b', 200)],
) {
  const r = room(selections);
  const db = sqliteD1({
    SITE_ROOM: r.binding,
    ...TELEMETRY_ON,
  } as unknown as Partial<Env>);
  sent = captureTelemetry();
  resetProfiles();
  seedProfile(OWNER, 'Webber', '#123456');
  const created = await call(db, 'POST', '/api/sites', {
    id: 'D',
    name: 'Board',
    tabs: [{ id: 't1', name: 'Board', elements }],
  });
  expect(created.status).toBe(201);
  return { db, room: r };
}

const submit = (db: SqliteD1, body: unknown, who: Who = { token: true }, query = '') =>
  call(db, 'POST', `/api/sites/D/tabs/t1/changesets${query}`, body, who);
const stored = (db: SqliteD1, tab = 't1') =>
  (
    JSON.parse(db.sql.prepare('SELECT data FROM tabs WHERE id = ?').get(tab)!.data as string) as {
      elements?: Element[];
    }
  ).elements ?? [];
// The changesets an agent's element edits left before livesites dropped its canvas.
const drop = (db: SqliteD1) => recordChangeset(db.env, (els) => els.filter((e) => e.id !== 'b'));
const relabel = (db: SqliteD1, label: string, tokenId: string | null = 'tok_1', id = 'a') =>
  recordChangeset(db.env, (els) => els.map((e) => (e.id === id ? { ...e, label } : e)), {
    tokenId,
  });
const records = (db: SqliteD1) =>
  db.sql.prepare('SELECT * FROM agent_changesets ORDER BY rev').all() as Record<string, unknown>[];
// The Agent events posted to the telemetry service since setUp.
let sent: ReturnType<typeof captureTelemetry> = [];
const events = () =>
  sent.filter((e) => e.category === 'Agent').map((e) => ({ action: e.action, type: e.type }));

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
const quiet = () => {
  vi.spyOn(console, 'info').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
};

describe('submitting a changeset', () => {
  it('is refused in words that point to change_site, whatever it holds, writing nothing', async () => {
    quiet();
    const { db, room: r } = await setUp();
    for (const body of [
      { operations: [{ op: 'rm', target: 'b' }] },
      { operations: 'set a label=A1' },
      { replace: { elements: [box('x')] } },
      { replace: { template: 'saas' } },
      undefined,
    ]) {
      const res = await submit(db, body);
      expect(res.status).toBe(400);
      expect(await res.json()).toEqual({ error: 'elements_retired', message: NO_ELEMENTS_WORDS });
    }
    expect((await submit(db, {}, { token: true }, '?dryRun=1')).status).toBe(400);
    await settled();
    expect(stored(db).map((e) => e.id)).toEqual(['a', 'b']);
    expect(records(db)).toEqual([]);
    expect(r.calls).toEqual([]);
    expect(events()).toEqual([]);
  });

  it('stays behind the edit gate: a view link is refused as before, a stranger learns nothing', async () => {
    quiet();
    const { db } = await setUp();
    testShareLink(db, 'D', 'VIEWCODE', 'view');
    const view = await submit(db, {}, { owner: 'g', headers: { 'X-Share-Code': 'VIEWCODE' } });
    expect(view.status).toBe(403);
    expect(await view.json()).not.toMatchObject({ error: 'elements_retired' });
    const missing = await call(db, 'POST', '/api/sites/nope/tabs/t1/changesets', {});
    expect(missing.status).toBe(404);
  });
});

describe('the history and one changeset', () => {
  it('lists newest first, showing the token id to its author only, and reads one with its text', async () => {
    quiet();
    const { db } = await setUp();
    const first = await drop(db);
    await relabel(db, 'z');
    const mine = await (
      await call(db, 'GET', '/api/sites/D/changesets')
    ).json<{
      changesets: { id: string; tokenId?: string }[];
    }>();
    expect(mine.changesets).toHaveLength(2);
    expect(mine.changesets[1]).toMatchObject({
      id: first.id,
      tokenId: 'tok_1',
      summary: null,
      agent: true,
    });
    testShareLink(db, 'D', 'VIEWCODE', 'view');
    const theirs = await (
      await call(db, 'GET', '/api/sites/D/changesets?limit=1', undefined, {
        owner: 'guest',
        headers: { 'X-Share-Code': 'VIEWCODE' },
      })
    ).json<{ changesets: Record<string, unknown>[] }>();
    expect(theirs.changesets).toHaveLength(1);
    expect(theirs.changesets[0]).not.toHaveProperty('tokenId');
    expect((await call(db, 'GET', '/api/sites/D/changesets?limit=0')).status).toBe(400);
    const one = await call(db, 'GET', `/api/sites/D/changesets/${first.id}`);
    expect(await one.json()).toMatchObject({
      changeset: { id: first.id },
      text: `changeset ${first.id}`,
    });
  });
});

describe('reverting', () => {
  it("stamps a Contact form's unnamed plan with whoever wrote the tab", async () => {
    quiet();
    const { db } = await setUp();
    const plan = { kind: 'plan' as const, planId: 'p1', cardTypeId: 'lead', status: 'new' };
    const site = bakerySite();
    site.sections.find((s) => s.kind === 'contact')!.sendTo = plan;
    const tab = () =>
      JSON.parse(db.sql.prepare("SELECT data FROM tabs WHERE id = 't1'").get()!.data as string) as {
        site: Site;
      };
    db.sql
      .prepare("UPDATE tabs SET data = ?, rev = rev + 1 WHERE id = 't1'")
      .run(JSON.stringify({ ...tab(), site }));
    await drop(db);
    expect(tab().site.sections.find((s) => s.kind === 'contact')!.sendTo).toEqual({
      ...plan,
      chosenBy: OWNER,
    });
  });

  it('applies the inverse as a new changeset by the reverter, and a second revert changes nothing', async () => {
    quiet();
    const { db, room: r } = await setUp();
    const cs = await drop(db);
    const res = await call(db, 'POST', `/api/sites/D/changesets/${cs.id}/revert`, undefined, {
      headers: { 'X-Livesites-Client': 'editor' },
    });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({
      reverted: 1,
      kept: [],
      changeset: { rev: 3 },
      lint: null,
    });
    expect(stored(db).map((e) => e.id)).toEqual(['a', 'b']);
    expect(records(db)[1]).toMatchObject({ revert_of: cs.id, token_id: null, added: 1 });
    expect(r.calls.filter((c) => c.url.endsWith('/mutation'))).toHaveLength(2);
    await settled();
    expect(events()).toContainEqual({ action: 'Reverted', type: 'Editor' });
    const again = await call(db, 'POST', `/api/sites/D/changesets/${cs.id}/revert`);
    expect(await again.json()).toMatchObject({
      changeset: null,
      reverted: 0,
      kept: [{ id: 'b', reason: 'present' }],
    });
  });

  it('keeps an element a person changed since', async () => {
    quiet();
    const { db } = await setUp();
    const cs = await relabel(db, 'agent');
    await relabel(db, 'person', null);
    const res = await call(db, 'POST', `/api/sites/D/changesets/${cs.id}/revert`);
    expect(await res.json()).toMatchObject({
      changeset: null,
      kept: [{ id: 'a', reason: 'changed' }],
    });
  });

  it("refuses a token's revert of an element a person holds, naming them", async () => {
    quiet();
    const { db } = await setUp([{ elementIds: ['b'], name: 'Ana', color: '#f00', mine: false }]);
    const cs = await relabel(db, 'agent', 'tok_1', 'b');
    const revert = (token: boolean) =>
      call(db, 'POST', `/api/sites/D/changesets/${cs.id}/revert`, undefined, { token });
    const held = await revert(true);
    expect(held.status).toBe(409);
    expect(await held.json()).toMatchObject({ error: 'elements_held' });
    expect((await revert(false)).status).toBe(200);
  });

  it('refuses a viewer, answers a link scoped to another tab 404, and 404 for a changeset swept or of another site', async () => {
    quiet();
    const { db } = await setUp();
    const cs = await drop(db);
    testShareLink(db, 'D', 'VIEWCODE', 'view');
    const viewer = await call(db, 'POST', `/api/sites/D/changesets/${cs.id}/revert`, undefined, {
      owner: 'g',
      headers: { 'X-Share-Code': 'VIEWCODE' },
    });
    expect(viewer.status).toBe(403);
    // An Editor link confined to another tab: 404, as a read of that tab (no existence leak).
    testShareLink(db, 'D', 'SCOPED23', 'edit', 'never', 't2');
    const scoped = await call(db, 'POST', `/api/sites/D/changesets/${cs.id}/revert`, undefined, {
      owner: 'g',
      headers: { 'X-Share-Code': 'SCOPED23' },
    });
    expect(scoped.status).toBe(404);
    db.sql.exec('DELETE FROM agent_changesets');
    expect((await call(db, 'POST', `/api/sites/D/changesets/${cs.id}/revert`)).status).toBe(404);
  });
});

describe('agent presence after a changeset (docs/specs/024-agents/agent-presence.md "Presence")', () => {
  const presenceCalls = (r: { calls: { url: string; body: unknown }[] }) =>
    r.calls.filter((c) => c.url.includes('/presence'));

  it('refreshes after a token’s revert, not a session’s nor a refused submit', async () => {
    quiet();
    const { db, room: r } = await setUp();
    const first = await relabel(db, 'A1');
    const second = await relabel(db, 'B1', 'tok_1', 'b');
    r.calls.splice(0);
    const revert = (id: string, token: boolean) =>
      call(db, 'POST', `/api/sites/D/changesets/${id}/revert`, undefined, { token });
    await submit(db, { operations: 'set a label=A2' });
    expect((await revert(first.id, false)).status).toBe(200);
    await settled();
    expect(presenceCalls(r)).toEqual([]);
    expect((await revert(second.id, true)).status).toBe(200);
    await settled();
    expect(presenceCalls(r)).toEqual([
      {
        url: 'https://room/presence',
        body: expect.objectContaining({
          tokenId: 'tok_1',
          tabId: 't1',
          name: 'Webber',
          mode: 'refresh',
          role: 'edit',
        }),
      },
    ]);
  });
});

describe('agent presence after a read (docs/specs/024-agents/agent-presence.md "Presence", PR38)', () => {
  const presenceCalls = (r: { calls: { url: string; body: unknown }[] }) =>
    r.calls.filter((c) => c.url.includes('/presence'));
  const read = (db: SqliteD1, query = '', token = true) =>
    call(db, 'GET', `/api/sites/D/tabs/t1${query}`, undefined, { token });

  it('refreshes the token’s presence on a read of the tab, once per stamp, and never on a session’s read', async () => {
    quiet();
    const { db, room: r } = await setUp();
    // Far from any stamp another test left in this isolate's map.
    let now = Date.now() + 10 * 3_600_000;
    vi.spyOn(Date, 'now').mockImplementation(() => now);
    expect((await read(db, '', false)).status).toBe(200);
    await settled();
    expect(presenceCalls(r)).toEqual([]);
    expect((await read(db)).status).toBe(200);
    // A view read inside the stamp writes nothing more.
    expect((await read(db, '?view=comments')).status).toBe(200);
    await settled();
    expect(presenceCalls(r)).toEqual([
      {
        url: 'https://room/presence',
        body: expect.objectContaining({
          tokenId: 'tok_1',
          tabId: 't1',
          mode: 'refresh',
          role: 'edit',
          ttlMs: 180_000,
        }),
      },
    ]);
    now += 30_000;
    expect((await read(db)).status).toBe(200);
    await settled();
    expect(presenceCalls(r)).toHaveLength(2);
  });

  it('does nothing without a token or a waitUntil, and logs a stamp that fails', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const waits: Promise<unknown>[] = [];
    const ctx = (token: { id: string } | null, waitUntil?: (p: Promise<unknown>) => void) =>
      makeTestRouteContext('GET', '/api/sites/X/tabs/t1', {
        owner: OWNER,
        grant: null,
        token,
        ...(waitUntil ? { waitUntil } : {}),
      });
    const target = { id: 'X', ownerId: OWNER, teamId: null };
    refreshAfterRead(
      ctx(null, (p) => void waits.push(p)),
      target,
      't1',
      OWNER,
    );
    refreshAfterRead(ctx({ id: 'tok_x' }), target, 't1', OWNER);
    expect(waits).toEqual([]);
    // A lookup that throws is logged, and the read stands.
    const broken = {
      id: 'tok_broken',
      get readOnly(): boolean {
        throw new Error('token store down');
      },
    };
    refreshAfterRead(
      ctx(broken, (p) => void waits.push(p)),
      target,
      't1',
      OWNER,
    );
    expect(waits).toHaveLength(1);
    await Promise.all(waits);
    expect(warn).toHaveBeenCalledWith('[agent-presence] read stamp failed', {
      siteId: 'X',
      tabId: 't1',
      error: 'Error: token store down',
    });
  });
});

const checksKit = {
  item: 'site',
  storeOf: (db: SqliteD1) => db.env.SITE_DB,
  linkTable: 'site_tabs',
  tabTooLarge: () => new TabTooLargeError('t1', 1, 'test'),
  box,
  call,
  setUp,
  stored,
  records,
};
describeRevertChecks({
  ...checksKit,
  partMaxBytes: CHANGESET_PART_MAX_BYTES,
  change: async (db: SqliteD1, edit = 'label') =>
    edit === 'swap'
      ? (await recordChangeset(db.env, (els) => els.toReversed())).id
      : (await relabel(db, 'new')).id,
});

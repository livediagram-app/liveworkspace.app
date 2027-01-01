import {
  describeChangesetChecks,
  describeRevertChecks,
} from '@liveworkspace/api-core/testing/changeset-checks-suite';
import { describeChangesetRoutes } from '@liveworkspace/api-core/testing/changesets-routes-suite';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { sentJson } from '@liveworkspace/vitest-config/sent-request';
import { CHANGESET_MAX_OPERATIONS, CHANGESET_PART_MAX_BYTES } from '@livedesign/api-schema';
import { elementFingerprint, type Element } from '@livedesign/design';
import { testShareLink } from '../test-sqlite-d1';
import { sqliteD1, type SqliteD1 } from '../test-sqlite-d1';
import { captureTelemetry, TELEMETRY_ON } from '@liveworkspace/telemetry/testing';
import type { Env } from '../types';
import { TabTooLargeError } from '../limits';
import { makeTestRouteContext } from './test-route-context';
import { refreshAfterRead } from './changesets';
import { handleDesigns } from './designs';
import { resetProfiles, seedProfile } from '../test-profiles';
vi.mock('../accounts/profiles', async () =>
  (await import('../test-profiles')).fakeProfilesModule(),
);

// The changeset routes end to end on real SQLite (docs/specs/024-agents/agent-changesets.md; blueprint
// "Testing"): submit, list, one, revert, with a recording room.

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
  return handleDesigns(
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
    DESIGN_ROOM: r.binding,
    ...TELEMETRY_ON,
  } as unknown as Partial<Env>);
  sent = captureTelemetry();
  resetProfiles();
  seedProfile(OWNER, 'Webber', '#123456');
  const created = await call(db, 'POST', '/api/designs', {
    id: 'D',
    name: 'Board',
    tabs: [{ id: 't1', name: 'Board', elements }],
  });
  expect(created.status).toBe(201);
  return { db, room: r };
}

const submit = (db: SqliteD1, body: unknown, who: Who = { token: true }, query = '') =>
  call(db, 'POST', `/api/designs/D/tabs/t1/changesets${query}`, body, who);
const stored = (db: SqliteD1, tab = 't1') =>
  (
    JSON.parse(db.sql.prepare('SELECT data FROM tabs WHERE id = ?').get(tab)!.data as string) as {
      elements?: Element[];
    }
  ).elements ?? [];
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

describeChangesetRoutes({
  item: 'design',
  CHANGESET_MAX_OPERATIONS,
  elementFingerprint,
  testShareLink,
  makeTestRouteContext,
  refreshAfterRead,
  handleItems: handleDesigns,
  box,
  settled,
  call,
  setUp,
  submit,
  stored,
  records,
  events,
  readContext: {},
  lints: true,
  app: 'livedesign',
});

describe('submitting a changeset', () => {
  it("creates a tab with a replace on an id the design lacks, and refuses another design's tab", async () => {
    quiet();
    const { db, room: r } = await setUp();
    const res = await call(
      db,
      'POST',
      '/api/designs/D/tabs/t2/changesets',
      { replace: { elements: [], name: 'Detail' } },
      { token: true },
    );
    expect(res.status).toBe(200);
    expect(db.sql.prepare("SELECT name, rev FROM tabs WHERE id = 't2'").get()).toEqual({
      name: 'Detail',
      rev: 1,
    });
    expect(records(db)[0]).toMatchObject({ created_tab: 1, rev: 1 });
    const relay = r.calls.find((c) => c.url.endsWith('/mutation'))!.body as {
      op: { tab?: { name: string } };
    };
    expect(relay.op.tab).toMatchObject({ name: 'Detail' });
  });

  // A tab-scoped grant never makes a tab (docs/specs/013-workspace/tab-scoped-share-links.md): its tab deleted
  // reads as missing, so a `replace` cannot bring it back.
  it("never recreates a tab-scoped grant's deleted tab", async () => {
    quiet();
    const { db } = await setUp();
    db.sql.prepare("DELETE FROM tabs WHERE id = 't1'").run();
    const res = await handleDesigns(
      makeTestRouteContext('POST', '/api/designs/D/tabs/t1/changesets', {
        env: db.env,
        owner: 'user_v',
        accountUserId: 'user_v',
        verifiedUserId: 'user_v',
        grant: {
          item: 'D',
          level: 'edit',
          tab: 't1',
          sub: 'user_v',
          team: null,
          exp: 2_000_000_000,
          shareCode: 'code1',
          token: 'g',
        },
        body: { replace: { elements: [box('a')], name: 'Back again' } },
        waitUntil: (p) => void pending.push(p),
      }),
    );
    expect(res.status).toBe(404);
    expect(db.sql.prepare("SELECT id FROM tabs WHERE id = 't1'").get()).toBeUndefined();
    expect(records(db)).toEqual([]);
  });

  it('applies the line form, answering the result lines', async () => {
    quiet();
    const { db } = await setUp();
    const res = await submit(db, { operations: 'set a fill=green\nconnect a -> b label=next' });
    expect(res.status).toBe(200);
    const body = await res.json<{
      text: string;
      lint: { measures: { boxes: number } } | null;
    }>();
    expect(body.text.split('\n').at(-1)).toMatch(
      /^rev 1→2 · cs_\w+ · lint (clean|\d+ \w+(, \d+ \w+)*) · revert: /,
    );
    expect(body.lint).toMatchObject({ measures: { boxes: 2 } });
    expect(body.text.split('\n').slice(0, 2)).toEqual([
      '~ a  fill →green · textSize →md',
      '+ next  a→b "next"',
    ]);
    expect(stored(db).find((e) => e.id === 'next')).toMatchObject({
      type: 'arrow',
      label: 'next',
    });
  });

  it('answers a dry run with the plan only', async () => {
    quiet();
    const { db } = await setUp();
    const res = await submit(
      db,
      { operations: [{ op: 'rm', target: 'b' }] },
      { token: true },
      '?dryRun=1',
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({
      dryRun: true,
      changeset: null,
      text: expect.stringMatching(/dry run · rev 1 · lint clean · nothing written$/),
      lint: { counts: { error: 0, warning: 0, info: 0 }, measures: { boxes: 1 } },
    });
    expect(stored(db).map((e) => e.id)).toEqual(['a', 'b']);
    expect(records(db)).toEqual([]);
  });
});

describe('reverting', () => {
  it('refuses a viewer, answers a link scoped to another tab 404, and 404 for a changeset swept or of another design', async () => {
    quiet();
    const { db } = await setUp();
    const cs = await (
      await submit(db, { operations: [{ op: 'rm', target: 'b' }] })
    ).json<{
      changeset: { id: string };
    }>();
    testShareLink(db, 'D', 'VIEWCODE', 'view');
    const viewer = await call(
      db,
      'POST',
      `/api/designs/D/changesets/${cs.changeset.id}/revert`,
      undefined,
      { owner: 'g', headers: { 'X-Share-Code': 'VIEWCODE' } },
    );
    expect(viewer.status).toBe(403);
    // An Editor link confined to another tab: 404, as a read of that tab (no existence leak).
    testShareLink(db, 'D', 'SCOPED23', 'edit', 'never', 't2');
    const scoped = await call(
      db,
      'POST',
      `/api/designs/D/changesets/${cs.changeset.id}/revert`,
      undefined,
      { owner: 'g', headers: { 'X-Share-Code': 'SCOPED23' } },
    );
    expect(scoped.status).toBe(404);
    db.sql.exec('DELETE FROM agent_changesets');
    expect(
      (await call(db, 'POST', `/api/designs/D/changesets/${cs.changeset.id}/revert`)).status,
    ).toBe(404);
  });
});

const checksKit = {
  item: 'design',
  storeOf: (db: SqliteD1) => db.env.DESIGN_DB,
  linkTable: 'design_tabs',
  tabTooLarge: () => new TabTooLargeError('t1', 1, 'test'),
  box,
  call,
  setUp,
  stored,
  records,
};
describeChangesetChecks({
  ...checksKit,
  submit,
  elementComments: true,
  pagesTemplate: 'blank-logo',
  maxOperations: CHANGESET_MAX_OPERATIONS,
});
describeRevertChecks({
  ...checksKit,
  partMaxBytes: CHANGESET_PART_MAX_BYTES,
  change: async (db: SqliteD1, edit = 'label') => {
    const body =
      edit === 'swap'
        ? { replace: { elements: stored(db).toReversed() } }
        : { operations: [{ op: 'set', target: 'a', fields: { label: 'new' } }] };
    return (await (await submit(db, body, {})).json<{ changeset: { id: string } }>()).changeset.id;
  },
});

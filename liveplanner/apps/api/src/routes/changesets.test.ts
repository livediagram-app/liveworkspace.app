import {
  describeChangesetChecks,
  describeRevertChecks,
} from '@liveworkspace/api-core/testing/changeset-checks-suite';
import { describeChangesetRoutes } from '@liveworkspace/api-core/testing/changesets-routes-suite';
import { afterEach, describe, expect, it, vi } from 'vitest';
vi.mock('../person/profiles', () => import('../test-profiles'));
import { clearTestProfiles, setTestProfile } from '../test-profiles';
import { sentJson } from '@liveworkspace/vitest-config/sent-request';
import { CHANGESET_MAX_OPERATIONS, CHANGESET_PART_MAX_BYTES } from '@liveplanner/api-schema';
import { elementFingerprint, type Element } from '@liveplanner/project';
import { testShareLink } from '../test-sqlite-d1';
import { sqliteD1, type SqliteD1 } from '../test-sqlite-d1';
import { captureTelemetry, TELEMETRY_ON } from '@liveworkspace/telemetry/testing';
import type { Env } from '../types';
import { TabTooLargeError } from '../limits';
import { makeTestRouteContext } from './test-route-context';
import { refreshAfterRead } from './changesets';
import { handleProjects } from './projects';
import {
  ADD_PAYMENTS_VIEW,
  ARRANGED_VIEW,
  RENAME_API_VIEW,
} from '../../../editor/e2e/signed-in/agent-changeset-bodies';

// The changeset routes end to end on real SQLite (docs/specs/024-agents/agent-changesets.md; blueprint
// "Testing"): submit, list, one, revert, with a recording room.

const OWNER = 'user_owner';
const box = (id: string, label = id, x = 0): Element => ({
  id,
  type: 'shape',
  shape: 'plan-view',
  x,
  y: 0,
  width: 120,
  height: 60,
  label,
  planView: { view: 'gantt' },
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
  return handleProjects(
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
    PLAN_ROOM: r.binding,
    ...TELEMETRY_ON,
  } as unknown as Partial<Env>);
  sent = captureTelemetry();
  clearTestProfiles();
  setTestProfile(OWNER, 'Webber', '#123456');
  const created = await call(db, 'POST', '/api/projects', {
    id: 'D',
    name: 'Board',
    tabs: [{ id: 't1', name: 'Board', elements }],
  });
  expect(created.status).toBe(201);
  return { db, room: r };
}

const submit = (db: SqliteD1, body: unknown, who: Who = { token: true }, query = '') =>
  call(db, 'POST', `/api/projects/D/tabs/t1/changesets${query}`, body, who);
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
  item: 'project',
  CHANGESET_MAX_OPERATIONS,
  elementFingerprint,
  testShareLink,
  makeTestRouteContext,
  refreshAfterRead,
  handleItems: handleProjects,
  box,
  settled,
  call,
  setUp,
  submit,
  stored,
  records,
  events,
  readContext: {},
  lints: false,
  app: 'liveplanner',
});

describe('submitting a changeset', () => {
  it("creates a tab with a replace on an id the project lacks, and refuses another project's tab", async () => {
    quiet();
    const { db, room: r } = await setUp();
    const res = await call(
      db,
      'POST',
      '/api/projects/D/tabs/t2/changesets',
      { replace: { template: 'kanban', name: 'Detail' } },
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

  it('applies the line form, answering the result lines', async () => {
    quiet();
    const { db } = await setUp();
    const res = await submit(db, { operations: 'set a textSize=lg\nrm b' });
    expect(res.status).toBe(200);
    const body = await res.json<{ text: string }>();
    expect(body.text.split('\n').at(-1)).toMatch(/^rev 1→2 · cs_\w+ · revert: /);
    expect(body.text.split('\n').slice(0, 2)).toEqual(['~ a  textSize →lg', '- b  plan-view "b"']);
    expect(stored(db).find((e) => e.id === 'a')).toMatchObject({ textSize: 'lg' });
    expect(stored(db).find((e) => e.id === 'b')).toBeUndefined();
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
      text: expect.stringMatching(/dry run · rev 1 · nothing written$/),
    });
    expect(stored(db).map((e) => e.id)).toEqual(['a', 'b']);
    expect(records(db)).toEqual([]);
  });
});

// The bodies the editor's agent changeset E2E spec sends (apps/editor/e2e/signed-in/agent-changesets.spec.ts), run
// through the real route, so the spec never sends a body the api refuses (a shape is no Plan element: 422).
describe("the E2E spec's bodies", () => {
  const asElement = (el: unknown) => el as Element;

  it('adds the payments view beside the arranged one', async () => {
    quiet();
    const { db } = await setUp([], [asElement(ARRANGED_VIEW)]);
    const res = await submit(db, ADD_PAYMENTS_VIEW);
    expect(res.status).toBe(200);
    expect(stored(db).map((e) => e.id)).toEqual(['api', 'payments']);
  });

  it('refuses the rename of a view a person holds', async () => {
    quiet();
    const { db } = await setUp(
      [{ elementIds: ['api'], name: 'Bea', color: '#f00', mine: false }],
      [asElement(ARRANGED_VIEW)],
    );
    const res = await submit(db, RENAME_API_VIEW);
    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ error: 'elements_held', held: [{ id: 'api' }] });
    // Unheld, the same rename applies.
    const free = await setUp([], [asElement(ARRANGED_VIEW)]);
    expect((await submit(free.db, RENAME_API_VIEW)).status).toBe(200);
  });
});

describe('reverting', () => {
  it('applies the inverse as a new changeset by the reverter, and a second revert changes nothing', async () => {
    quiet();
    const { db, room: r } = await setUp();
    const cs = await (
      await submit(db, { operations: [{ op: 'rm', target: 'b' }] })
    ).json<{
      changeset: { id: string };
    }>();
    const res = await call(
      db,
      'POST',
      `/api/projects/D/changesets/${cs.changeset.id}/revert`,
      undefined,
      { headers: { 'X-Liveplanner-Client': 'editor' } },
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({
      reverted: 1,
      kept: [],
      changeset: { rev: 3 },
    });
    expect(stored(db).map((e) => e.id)).toEqual(['a', 'b']);
    expect(records(db)[1]).toMatchObject({ revert_of: cs.changeset.id, token_id: null, added: 1 });
    expect(r.calls.filter((c) => c.url.endsWith('/mutation'))).toHaveLength(2);
    await settled();
    expect(events()).toContainEqual({ action: 'Reverted', type: 'Editor' });
    const again = await call(db, 'POST', `/api/projects/D/changesets/${cs.changeset.id}/revert`);
    expect(await again.json()).toMatchObject({
      changeset: null,
      reverted: 0,
      kept: [{ id: 'b', reason: 'present' }],
    });
  });
});

const checksKit = {
  item: 'project',
  storeOf: (db: SqliteD1) => db.env.PLAN_DB,
  linkTable: 'plan_tabs',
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
  elementComments: false,
  pagesTemplate: null,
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

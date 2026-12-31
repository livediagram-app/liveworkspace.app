import {
  describeChangesetChecks,
  describeRevertChecks,
} from '@liveworkspace/api-core/testing/changeset-checks-suite';
import { describeChangesetRoutes } from '@liveworkspace/api-core/testing/changesets-routes-suite';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { sentJson } from '@liveworkspace/vitest-config/sent-request';
import { CHANGESET_MAX_OPERATIONS, CHANGESET_PART_MAX_BYTES } from '@livehuddle/api-schema';
import { elementFingerprint, type Element } from '@livehuddle/document';
import { accountsServiceFor } from '../test-accounts-service';
import { sqliteD1, testShareLink, type SqliteD1 } from '../test-sqlite-d1';
import type { Env } from '../types';
import { captureTelemetry, TELEMETRY_ON } from '@liveworkspace/telemetry/testing';
import type { TelemetryWireEvent } from '@liveworkspace/telemetry';
import { TabTooLargeError } from '../limits';
import { makeTestRouteContext } from './test-route-context';
import { refreshAfterRead } from './changesets';
import { handleDocuments } from './documents';

// The changeset routes end to end on real SQLite (docs/specs/024-agents/agent-changesets.md; blueprint
// "Testing"): submit, list, one, revert, with a recording room.

const OWNER = 'user_owner';
const box = (id: string, label = id, x = 0): Element => ({
  id,
  type: 'shape',
  shape: 'signpost',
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
  return handleDocuments(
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
  sent = captureTelemetry();
  const db = sqliteD1({
    DOCUMENT_ROOM: r.binding,
    ...TELEMETRY_ON,
  } as unknown as Partial<Env>);
  const accounts = accountsServiceFor(db.env);
  accounts.accounts.set(OWNER, { name: 'Webber', email: null });
  accounts.profiles.set(OWNER, { name: 'Webber', color: '#123456', createdAt: 1 });
  const created = await call(db, 'POST', '/api/documents', {
    id: 'D',
    name: 'Board',
    tabs: [{ id: 't1', name: 'Board', elements }],
  });
  expect(created.status).toBe(201);
  return { db, room: r };
}

const submit = (db: SqliteD1, body: unknown, who: Who = { token: true }, query = '') =>
  call(db, 'POST', `/api/documents/D/tabs/t1/changesets${query}`, body, who);
const stored = (db: SqliteD1, tab = 't1') =>
  (
    JSON.parse(db.sql.prepare('SELECT data FROM tabs WHERE id = ?').get(tab)!.data as string) as {
      elements?: Element[];
    }
  ).elements ?? [];
const records = (db: SqliteD1) =>
  db.sql.prepare('SELECT * FROM agent_changesets ORDER BY rev').all() as Record<string, unknown>[];
let sent: TelemetryWireEvent[] = [];
const events = () =>
  sent.filter((e) => e.category === 'Agent').map((e) => ({ action: e.action, type: e.type }));

afterEach(() => vi.restoreAllMocks());
const quiet = () => {
  vi.spyOn(console, 'info').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
};

describeChangesetRoutes({
  item: 'document',
  CHANGESET_MAX_OPERATIONS,
  elementFingerprint,
  testShareLink,
  makeTestRouteContext,
  refreshAfterRead,
  handleItems: handleDocuments,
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
  app: 'livehuddle',
});

describe('submitting a changeset', () => {
  it("creates a tab with a replace on an id the document lacks, and refuses another document's tab", async () => {
    quiet();
    const { db, room: r } = await setUp();
    const res = await call(
      db,
      'POST',
      '/api/documents/D/tabs/t2/changesets',
      {
        replace: {
          elements: [
            {
              id: 'x',
              type: 'shape',
              shape: 'signpost',
              x: 0,
              y: 0,
              width: 120,
              height: 60,
              label: 'X',
            },
          ],
          name: 'Detail',
        },
      },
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

  // docs/specs/013-workspace/tab-scoped-share-links.md: a grant confined to another tab reads this one as missing,
  // as every other write door answers it; a grant below Editor on its own tab still gets 403.
  it('answers 404 to a submit from a grant scoped to another tab, 403 to a viewer on its own, and writes nothing', async () => {
    quiet();
    const { db } = await setUp();
    const before = stored(db);
    const as = (tab: string, level: 'edit' | 'view') =>
      handleDocuments(
        makeTestRouteContext('POST', '/api/documents/D/tabs/t1/changesets', {
          env: db.env,
          owner: 'user_v',
          accountUserId: 'user_v',
          verifiedUserId: 'user_v',
          grant: {
            item: 'D',
            level,
            tab,
            sub: 'user_v',
            team: null,
            exp: 2_000_000_000,
            shareCode: 'code1',
            token: 'g',
          },
          body: { operations: [{ op: 'set', target: 'a', fields: { label: 'x' } }] },
          waitUntil: (p) => void pending.push(p),
        }),
      );
    expect((await as('t9', 'edit')).status).toBe(404);
    expect((await as('t1', 'view')).status).toBe(403);
    expect(stored(db)).toEqual(before);
    expect(records(db)).toEqual([]);
  });

  it('applies the line form, answering the result lines', async () => {
    quiet();
    const { db } = await setUp();
    const res = await submit(db, { operations: 'set a fill=green\nrm b' });
    expect(res.status).toBe(200);
    const body = await res.json<{
      text: string;
      lint: null;
    }>();
    // No lint part, and `lint` always null (not-in-livehuddle.md "The element engine", part 5, D32).
    expect(body.text.split('\n').at(-1)).toMatch(/^rev 1→2 · cs_\w+ · revert: /);
    expect(body.lint).toBeNull();
    expect(body.text.split('\n').slice(0, 2)).toEqual([
      '~ a  fill →green · textSize →md',
      '- b  signpost "b"',
    ]);
    expect(stored(db).map((e) => e.id)).toEqual(['a']);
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
      lint: null,
    });
    expect(stored(db).map((e) => e.id)).toEqual(['a', 'b']);
    expect(records(db)).toEqual([]);
  });
});

// The diagram shapes left livehuddle (docs/specs/002-project-scope/not-in-livehuddle.md "The element engine", part 5):
// an agent cannot add one (D30) or send a new one in a replace (D31), and one the tab already holds rides through
// a replace exactly as stored. Every result's `lint` is null (D32).
describe('the diagram shapes', () => {
  const RETIRED =
    'shapes are no longer supported in livehuddle: add a Space piece, such as a desk or a notice-board';
  const storedSquare = { ...box('sq', 'Old'), shape: 'square' } as unknown as Element;

  it('refuses add square, add shape and add banana, writing nothing', async () => {
    quiet();
    const { db } = await setUp();
    const before = stored(db);
    for (const [line, rule] of [
      ['add square label=x', RETIRED],
      ['add shape label=x', RETIRED],
      ['add banana label=x', expect.stringContaining('not a kind livehuddle has; kinds: ')],
    ] as const) {
      const res = await submit(db, { operations: line });
      expect(res.status, line).toBe(422);
      const body = await res.json<{ error: string; text: string }>();
      expect(body.error, line).toBe('invalid_value');
      expect(body.text, line).toEqual(
        typeof rule === 'string' ? expect.stringContaining(rule) : rule,
      );
    }
    expect(stored(db)).toEqual(before);
    expect(records(db)).toEqual([]);
  });

  it('refuses a replace carrying a new square, and keeps a stored one deep-equal', async () => {
    quiet();
    const { db } = await setUp([], [box('a'), storedSquare]);
    const before = stored(db);
    const fresh = await submit(db, {
      replace: { elements: [box('a'), { ...storedSquare, id: 'new-sq' }] },
    });
    expect(fresh.status).toBe(422);
    expect(await fresh.json()).toMatchObject({ error: 'invalid_result' });
    expect(stored(db)).toEqual(before);

    const back = await submit(db, {
      replace: { elements: [{ ...box('a'), label: 'A' }, storedSquare] },
    });
    expect(back.status).toBe(200);
    expect(await back.json()).toMatchObject({ lint: null });
    expect(stored(db).find((el) => el.id === 'sq')).toEqual(before.find((el) => el.id === 'sq'));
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
      `/api/documents/D/changesets/${cs.changeset.id}/revert`,
      undefined,
      { headers: { 'X-Livehuddle-Client': 'editor' } },
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({
      reverted: 1,
      kept: [],
      changeset: { rev: 3 },
      lint: null,
    });
    expect(stored(db).map((e) => e.id)).toEqual(['a', 'b']);
    expect(records(db)[1]).toMatchObject({ revert_of: cs.changeset.id, token_id: null, added: 1 });
    expect(r.calls.filter((c) => c.url.endsWith('/mutation'))).toHaveLength(2);
    await settled();
    expect(events()).toContainEqual({ action: 'Reverted', type: 'Editor' });
    const again = await call(db, 'POST', `/api/documents/D/changesets/${cs.changeset.id}/revert`);
    expect(await again.json()).toMatchObject({
      changeset: null,
      reverted: 0,
      kept: [{ id: 'b', reason: 'present' }],
    });
  });
});

describe('agent presence after a read (docs/specs/024-agents/agent-presence.md "Presence", PR38)', () => {
  const presenceCalls = (r: { calls: { url: string; body: unknown }[] }) =>
    r.calls.filter((c) => c.url.includes('/presence'));

  // "Token levels": a view token writes nothing, presence included; a Participant's shows.
  it('shows no presence for a token whose grant is a Viewer’s, and does for a Participant’s', async () => {
    quiet();
    const { db, room: r } = await setUp();
    vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 20 * 3_600_000);
    const as = (level: 'participate' | 'view', tokenId: string) =>
      handleDocuments(
        makeTestRouteContext('GET', '/api/documents/D/tabs/t1', {
          env: db.env,
          owner: 'user_v',
          accountUserId: null,
          verifiedUserId: 'user_v',
          token: { id: tokenId },
          grant: {
            item: 'D',
            level,
            tab: 't1',
            sub: 'user_v',
            team: null,
            exp: 2_000_000_000,
            shareCode: 'code1',
            token: 'g',
          },
          waitUntil: (p) => void pending.push(p),
        }),
      );
    expect((await as('view', 'tok_view')).status).toBe(200);
    await settled();
    expect(presenceCalls(r)).toEqual([]);
    expect((await as('participate', 'tok_part')).status).toBe(200);
    await settled();
    expect(presenceCalls(r)).toEqual([
      {
        url: 'https://room/presence',
        body: expect.objectContaining({ tokenId: 'tok_part', mode: 'refresh' }),
      },
    ]);
  });
});

const checksKit = {
  item: 'document',
  storeOf: (db: SqliteD1) => db.env.DOCUMENT_DB,
  linkTable: 'document_tabs',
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

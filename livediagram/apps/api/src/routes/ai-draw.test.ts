import { afterEach, describe, expect, it, vi } from 'vitest';
import { sentJson } from '@liveworkspace/vitest-config/sent-request';
import { captureTelemetry, TELEMETRY_ON } from '@liveworkspace/telemetry/testing';
import type { TelemetryWireEvent } from '@liveworkspace/telemetry';
import {
  AI_DRAW_AGENT_NAME,
  AI_DRAW_PRESENCE_STATUS,
  AI_DRAW_TAB_MAX_ELEMENTS,
  type AiDrawDraft,
  type AiDrawResponse,
} from '@livediagram/api-schema';
import type { Element } from '@livediagram/document';
import { accountsServiceFor } from '../test-accounts-service';
import { sqliteD1, testShareLink, type SqliteD1 } from '../test-sqlite-d1';
import type { Env } from '../types';
import { handleDocuments } from './documents';
import { selectionOf, turnsOf } from './ai-draw';
import { makeTestRouteContext } from './test-route-context';

// Draw with AI's routes end to end on real SQLite (docs/specs/024-agents/ai-drawing.md; blueprint ai-drawing.md
// "Testing"): who may draw, the plan answered from a scripted built-in AI, the AI's presence, the apply written as an
// attributed agent changeset and reverted, and every refusal. No network.

const keyFor = vi.hoisted(() => vi.fn<(...args: unknown[]) => Promise<unknown>>(async () => null));
vi.mock('@liveworkspace/auth-client/ai-key', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@liveworkspace/auth-client/ai-key')>()),
  personAiKey: keyFor,
}));

// Built-in AI's day, counted as Ask counts it (the test rooms answer the canvas RPCs, not the count's).
const spent = vi.hoisted(() => ({ n: 0, cap: Infinity }));
vi.mock('@liveworkspace/ask/server', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@liveworkspace/ask/server')>()),
  spendAsk: vi.fn(async () => {
    spent.n += 1;
    return spent.n <= spent.cap;
  }),
}));

const OWNER = 'user_owner';
type Drafted = Extract<AiDrawResponse, { draft: AiDrawDraft }>;
const box = (id: string, label = id, x = 0): Element => ({
  id,
  type: 'shape',
  shape: 'square',
  x,
  y: 0,
  width: 160,
  height: 64,
  label,
});

const graphAnswer = JSON.stringify({
  reply: 'Drew a sign-in flow.',
  summary: 'Draw sign-in flow',
  graph: {
    style: 'flow',
    nodes: [
      { id: 'start', label: 'Open app', shape: 'stadium' },
      { id: 'creds', label: 'Enter details' },
      { id: 'ok', label: 'Valid?', shape: 'diamond' },
      { id: 'home', label: 'Show home', shape: 'stadium' },
    ],
    edges: [
      { from: 'start', to: 'creds' },
      { from: 'creds', to: 'ok' },
      { from: 'ok', to: 'home', label: 'yes' },
      { from: 'ok', to: 'creds', label: 'no' },
    ],
  },
});
const opsAnswer = (ops: string) => JSON.stringify({ reply: 'Done.', summary: 'Edit', ops });

type Selection = { elementIds: string[]; name: string; color: string; mine: boolean };

let presenceDown = false;
function setUpRoom(selections: Selection[] = []) {
  const calls: { url: string; body: unknown }[] = [];
  return {
    calls,
    binding: {
      idFromName: (name: string) => name,
      get: () => ({
        fetch: async (input: string, init?: RequestInit) => {
          calls.push({ url: input, body: init?.body ? sentJson(init) : null });
          if (input.includes('/selections')) return Response.json({ selections });
          if (input.includes('/presence'))
            return presenceDown
              ? new Response('down', { status: 500 })
              : Response.json({ expiresAt: 1, created: true, cleared: true });
          return new Response(null, { status: 204 });
        },
      }),
    },
  };
}

const pending: Promise<unknown>[] = [];
const settled = () => Promise.all(pending.splice(0));
let sent: TelemetryWireEvent[] = [];

type Who = { owner?: string; account?: boolean; token?: boolean; headers?: Record<string, string> };

function call(db: SqliteD1, path: string, body?: unknown, who: Who = {}, method = 'POST') {
  const owner = who.owner ?? OWNER;
  const account = who.account ?? true;
  return handleDocuments(
    makeTestRouteContext(method, path, {
      env: db.env,
      owner,
      accountUserId: account && !who.token ? owner : null,
      verifiedUserId: account ? owner : null,
      body,
      headers: who.headers,
      token: who.token ? { id: 'tok_1' } : null,
      waitUntil: (p) => void pending.push(p),
    }),
  );
}

async function setUp(
  elements: Element[] = [],
  replies: string[] = [graphAnswer],
  selections: Selection[] = [],
) {
  const room = setUpRoom(selections);
  sent = captureTelemetry();
  const asked: { messages: { role: string; content: string }[] }[] = [];
  const db = sqliteD1({
    DOCUMENT_ROOM: room.binding,
    AI: {
      run: async (_model: string, input: { messages: { role: string; content: string }[] }) => {
        asked.push(input);
        return { response: replies[Math.min(asked.length - 1, replies.length - 1)] };
      },
    },
    ...TELEMETRY_ON,
  } as unknown as Partial<Env>);
  const accounts = accountsServiceFor(db.env);
  accounts.accounts.set(OWNER, { name: 'Webber', email: null });
  accounts.profiles.set(OWNER, { name: 'Webber', color: '#123456', createdAt: 1 });
  const created = await call(db, '/api/documents', {
    id: 'D',
    name: 'Board',
    tabs: [{ id: 't1', name: 'Board', elements }],
  });
  expect(created.status).toBe(201);
  return { db, room, asked };
}

const plan = (db: SqliteD1, body: unknown, who: Who = {}) =>
  call(db, '/api/documents/D/tabs/t1/ai-draw', body, who);
const applyDraft = (db: SqliteD1, body: unknown, who: Who = {}) =>
  call(db, '/api/documents/D/tabs/t1/ai-draw/apply', body, who);
const stored = (db: SqliteD1) =>
  (
    JSON.parse(db.sql.prepare('SELECT data FROM tabs WHERE id = ?').get('t1')!.data as string) as {
      elements?: Element[];
    }
  ).elements ?? [];
const records = (db: SqliteD1) =>
  db.sql.prepare('SELECT * FROM agent_changesets ORDER BY rev').all() as Record<string, unknown>[];
const events = () => sent.map((e) => `${e.category}·${e.action}·${e.type}`);

const quiet = () => {
  vi.spyOn(console, 'info').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
};
afterEach(() => {
  vi.restoreAllMocks();
  spent.n = 0;
  presenceDown = false;
  spent.cap = Infinity;
  keyFor.mockReset();
  keyFor.mockResolvedValue(null);
});

describe('POST …/ai-draw (the plan)', () => {
  it('plans a create on an empty tab on built-in AI, showing the AI on the tab meanwhile, and writes nothing', async () => {
    quiet();
    const { db, room, asked } = await setUp();
    const res = await plan(db, { prompt: 'Draw a sign-in flow' });
    expect(res.status).toBe(200);
    const body = await res.json<Drafted>();
    expect(body.provider).toBe('built-in');
    expect(body.draft).toMatchObject({ mode: 'create', large: true, summary: 'Draw sign-in flow' });
    expect(body.draft.counts.added).toBeGreaterThanOrEqual(8);
    expect(asked).toHaveLength(1);
    expect(stored(db)).toEqual([]);
    const presence = room.calls.filter((c) => c.url.includes('/presence'));
    expect(presence[0]!.body).toMatchObject({
      tokenId: `ai:${OWNER}`,
      status: AI_DRAW_PRESENCE_STATUS,
      name: 'Webber',
    });
    await settled();
    // Cleared once the plan is done.
    expect(room.calls.filter((c) => c.url.includes('/presence'))).toHaveLength(2);
    expect(events()).toContain('UI·Ran·AiDraw');
    expect(console.info).toHaveBeenCalledWith(
      '[ai-draw] planned',
      expect.objectContaining({ answer: 'drafted', mode: 'create', provider: 'built-in' }),
    );
    // Never the prompt.
    expect(JSON.stringify((console.info as ReturnType<typeof vi.fn>).mock.calls)).not.toContain(
      'sign-in flow"',
    );
  });

  it('answers from the recorded eval on a localhost api with replay on, counting nothing', async () => {
    quiet();
    const { db, asked } = await setUp();
    Object.assign(db.env, { AI_DRAW_REPLAY: '1', APP_BASE_URL: 'http://localhost:3100' });
    const res = await plan(db, { prompt: 'A login flow with error handling' });
    const body = await res.json<Drafted>();
    expect(body.provider).toBe('replay');
    expect(body.draft.summary).toBe('Draw sign-in flow');
    expect(asked).toHaveLength(0);
    expect(spent.n).toBe(0);
  });

  it('draws on when the room cannot show the presence', async () => {
    quiet();
    presenceDown = true;
    const { db } = await setUp();
    expect((await plan(db, { prompt: 'Draw' })).status).toBe(200);
    expect(console.warn).toHaveBeenCalledWith('[ai-draw] presence unavailable', expect.anything());
  });

  it('answers in words when there is nothing to change', async () => {
    quiet();
    const { db, room } = await setUp([box('a')], [JSON.stringify({ reply: 'Nothing to do.' })]);
    const res = await plan(db, { prompt: 'Tidy', selection: ['a', 'gone'] });
    expect(room.calls.find((c) => c.url.includes('/presence'))!.body).toMatchObject({
      focus: ['a'],
    });
    expect(await res.json()).toEqual({
      draft: null,
      reply: 'Nothing to do.',
      provider: 'built-in',
    });
  });

  it('refuses an unreadable answer after three asks, and an unclean one, counting it', async () => {
    quiet();
    const unreadable = await setUp([box('a')], ['nope']);
    const res = await plan(unreadable.db, { prompt: 'Add b' });
    expect(res.status).toBe(422);
    expect(await res.json()).toMatchObject({ error: 'ai_draw_unreadable' });
    expect(unreadable.asked).toHaveLength(3);

    // Each refused answer is logged by where it failed and its codes: never the problem's words, the tab or the prompt.
    expect(console.info).toHaveBeenCalledWith('[ai-draw] refused', {
      ask: 1,
      stage: 'read',
      codes: ['not_json'],
      provider: 'built-in',
    });
    const engine = await setUp(
      [box('a', 'Secret label')],
      [opsAnswer('set "Nowhere private" fill=red\nroute a round b')],
    );
    await plan(engine.db, { prompt: 'Paint the private box' });
    const refusedCalls = (console.info as ReturnType<typeof vi.fn>).mock.calls.filter(
      ([tag]) => tag === '[ai-draw] refused',
    );
    expect(refusedCalls.at(-1)![1]).toEqual({
      ask: 3,
      stage: 'read',
      codes: ['unknown_operation'],
      provider: 'built-in',
    });
    const logged = JSON.stringify(refusedCalls);
    for (const words of ['Secret', 'Nowhere', 'private', 'route'])
      expect(logged).not.toContain(words);

    const unclean = await setUp([box('a')], [opsAnswer('add square id=c label="C" at:20,10')]);
    const bad = await plan(unclean.db, { prompt: 'Add c' });
    expect(await bad.json()).toMatchObject({ error: 'ai_draw_unclean' });
    expect(console.info).toHaveBeenCalledWith(
      '[ai-draw] refused',
      expect.objectContaining({ stage: 'gate', codes: expect.arrayContaining(['box-overlap']) }),
    );
    await settled();
    expect(events()).toContain('UI·Refused·AiDrawUnclean');

    const redraw = await setUp(
      [box('a'), box('b', 'b', 300), box('c', 'c', 600), box('d', 'd', 900)],
      [opsAnswer('rm a\nrm b\nrm c')],
    );
    expect(await (await plan(redraw.db, { prompt: 'Redo' })).json()).toMatchObject({
      error: 'ai_draw_redraw',
    });
  });

  it('refuses when the AI fails', async () => {
    quiet();
    const { db } = await setUp();
    (db.env as unknown as { AI: { run: () => Promise<never> } }).AI.run = async () => {
      throw new Error('down');
    };
    const res = await plan(db, { prompt: 'Draw' });
    expect(res.status).toBe(502);
  });

  it('refuses a bad body: not JSON, no prompt, too long, a bad selection', async () => {
    quiet();
    const { db, asked } = await setUp();
    for (const [body, words] of [
      [{ prompt: '  ' }, 'Say what to draw'],
      [{ prompt: 'x'.repeat(1001) }, 'more than'],
      [{ prompt: 'x', selection: 'a' }, 'couldn’t be read'],
      [{ prompt: 'x', selection: [1] }, 'couldn’t be read'],
      ['[1]', 'couldn’t be read'],
    ] as const) {
      const res = await plan(db, body);
      expect(res.status).toBe(400);
      expect((await res.json<{ message: string }>()).message).toContain(words);
    }
    expect(asked).toHaveLength(0);
  });

  it('refuses a tab too big to work on at once', async () => {
    quiet();
    const many = Array.from({ length: AI_DRAW_TAB_MAX_ELEMENTS + 1 }, (_, i) =>
      box(`n${i}`, `n${i}`, i * 200),
    );
    const { db } = await setUp(many);
    expect((await plan(db, { prompt: 'x' })).status).toBe(413);
  });

  it('answers only an Editor: never a guest, an agent token, a Viewer or a Participant', async () => {
    quiet();
    const { db, asked } = await setUp();
    const guest = await plan(db, { prompt: 'x' }, { owner: 'guest_1', account: false });
    expect(guest.status).toBe(403);
    expect(await guest.json()).toMatchObject({ error: 'ai_draw_needs_account' });
    const token = await plan(db, { prompt: 'x' }, { token: true });
    expect(await token.json()).toMatchObject({ error: 'ai_draw_forbidden' });
    testShareLink(db, 'D', 'VIEWCODE', 'view');
    testShareLink(db, 'D', 'PARTCODE', 'participate');
    for (const code of ['VIEWCODE', 'PARTCODE']) {
      const res = await plan(
        db,
        { prompt: 'x' },
        { owner: 'user_other', headers: { 'X-Share-Code': code } },
      );
      expect(res.status).toBe(403);
    }
    testShareLink(db, 'D', 'EDITCODE', 'edit');
    const editor = await plan(
      db,
      { prompt: 'x' },
      { owner: 'user_ed', headers: { 'X-Share-Code': 'EDITCODE' } },
    );
    expect(editor.status).toBe(200);
    expect(asked).toHaveLength(1);
  });

  it('is POST only, and 404s a document that is not there', async () => {
    quiet();
    const { db } = await setUp();
    expect((await call(db, '/api/documents/D/tabs/t1/ai-draw', undefined, {}, 'GET')).status).toBe(
      405,
    );
    expect((await call(db, '/api/documents/NOPE/tabs/t1/ai-draw', { prompt: 'x' })).status).toBe(
      404,
    );
    expect((await call(db, '/api/documents/D/tabs/gone/ai-draw', { prompt: 'x' })).status).toBe(
      404,
    );
  });
});

describe('POST …/ai-draw/apply', () => {
  it('writes the draft as one attributed agent changeset, which reverts in one step', async () => {
    quiet();
    const { db, room } = await setUp();
    const { draft } = await (await plan(db, { prompt: 'Draw a sign-in flow' })).json<Drafted>();
    const res = await applyDraft(db, {
      operations: draft.operations,
      base: draft.base,
      summary: draft.summary,
    });
    expect(res.status).toBe(200);
    const written = await res.json<{ changeset: { id: string } }>();
    expect(stored(db).length).toBe(draft.counts.added);
    expect(records(db)[0]).toMatchObject({
      token_id: `ai:${OWNER}`,
      author_id: OWNER,
      summary: 'Draw sign-in flow',
      added: draft.counts.added,
    });
    expect(JSON.stringify(records(db)[0])).toContain(AI_DRAW_AGENT_NAME);
    // Collaborators see it arrive live, as an agent's changeset.
    const relay = room.calls.find((c) => c.url.endsWith('/mutation'))!.body as {
      op: { kind: string; agentKey?: string };
    };
    expect(relay.op.kind).toBe('changeset');
    expect(relay.op.agentKey).toMatch(/^[0-9a-f]{12}$/);
    const reverted = await call(
      db,
      `/api/documents/D/changesets/${written.changeset.id}/revert`,
      {},
    );
    expect(reverted.status).toBe(200);
    expect(stored(db)).toEqual([]);
  });

  it('refuses a draft whose elements a person changed meanwhile, and one on elements someone holds', async () => {
    quiet();
    const { db } = await setUp(
      [box('a', 'Sign in'), box('b', 'Pay', 300)],
      [opsAnswer('set a label="Log in"')],
    );
    const { draft } = await (await plan(db, { prompt: 'rename' })).json<Drafted>();
    const person = await call(db, '/api/documents/D/tabs/t1/changesets', {
      operations: [{ op: 'set', target: 'a', fields: { label: 'Mine' } }],
    });
    expect(person.status).toBe(200);
    const res = await applyDraft(db, {
      operations: draft.operations,
      base: draft.base,
      summary: 'x',
    });
    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ error: 'ai_draw_conflict' });
    expect(stored(db).find((e) => e.id === 'a')).toMatchObject({ label: 'Mine' });

    const held = await setUp(
      [box('a', 'Sign in')],
      [opsAnswer('set a label="Log in"')],
      [{ elementIds: ['a'], name: 'Bea', color: '#f00', mine: false }],
    );
    const second = await (await plan(held.db, { prompt: 'rename' })).json<Drafted>();
    const blocked = await applyDraft(held.db, {
      operations: second.draft.operations,
      base: second.draft.base,
      summary: 'x',
    });
    expect(await blocked.json()).toMatchObject({ error: 'ai_draw_held' });
  });

  it('takes only operations, and only from an Editor', async () => {
    quiet();
    const { db } = await setUp([box('a')]);
    for (const body of [{ replace: { nodes: [] } }, { style: {} }, {}, 'nope'])
      expect((await applyDraft(db, body)).status).toBe(400);
    expect((await applyDraft(db, { operations: 'frob a' })).status).toBe(400);
    testShareLink(db, 'D', 'VIEWCODE', 'view');
    const viewer = await applyDraft(
      db,
      { operations: [{ op: 'rm', target: 'a' }] },
      { owner: 'user_v', headers: { 'X-Share-Code': 'VIEWCODE' } },
    );
    expect(viewer.status).toBe(403);
  });
});

describe('reading the body', () => {
  it('reads a selection of ids, or refuses it', () => {
    expect(selectionOf(undefined)).toEqual([]);
    expect(selectionOf(['a', 'a', 'b'])).toEqual(['a', 'b']);
    expect(selectionOf(['a', ''])).toBeNull();
    expect(selectionOf(Array.from({ length: 301 }, (_, i) => `n${i}`))).toBeNull();
  });

  it('keeps the last turns, each a prompt, a summary and its refs', () => {
    const turns = turnsOf([
      'junk',
      ...Array.from({ length: 6 }, (_, i) => ({
        prompt: `p${i}`,
        summary: `s${i}`,
        refs: ['a', 7],
      })),
    ]);
    expect(turns).toHaveLength(4);
    expect(turns[0]).toEqual({ prompt: 'p2', summary: 's2', refs: ['a'] });
    expect(turnsOf('x')).toEqual([]);
  });
});

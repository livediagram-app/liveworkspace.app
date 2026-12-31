// A card ticket (liveworkspace/docs/specs/011-workbench/workbench.md "A card ticket", Work Tracker 1862): the Inbox's
// card in place, an embed ticket for liveplanner's card page at the person's own level, hosted by liveworkspace.app
// too. The live embed ticket's own tests are in ./workbench.test.ts.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { handleAccountApi } from '../account-api.ts';
import type { Auth } from '../auth.ts';
import { __setBearerVerifier } from '../bearer.ts';
import type { Env } from '../env.ts';
import { addClient, addUser, testD1 } from '../test-d1.ts';
import { mintApiToken } from '../tokens.ts';
import { WORKBENCH_SESSION_GRACE_MS } from './store.ts';
import { memoryWorkbench, type MemoryWorkbench } from './test-store.ts';

const BASE = 'https://liveworkspace.app';
const PLANNER = `Basic ${btoa('liveplanner:secret')}`;
const HOST = 'https://www.liveworkspace.app';
const APP_HOST = 'https://www.livedocuments.app';

let env: Env;
let ns: MemoryWorkbench;
let sql: ReturnType<typeof testD1>['sql'];
let level: string;
let grantAnswer: () => Response;

const auth = {
  api: { getSession: async () => null },
  handler: async (request: Request) =>
    request.headers.get('authorization') === PLANNER
      ? Response.json({ active: false })
      : new Response(null, { status: 401 }),
} as unknown as Auth;

beforeEach(() => {
  const d1 = testD1();
  sql = d1.sql;
  addUser(sql, { id: 'user_ada', email: 'ada@example.com', name: 'Ada' });
  addClient(sql, 'liveplanner', 'liveplanner.app');
  ns = memoryWorkbench();
  level = 'edit';
  grantAnswer = () =>
    Response.json({ grant: 'g', level, tabId: null, expiresAt: Date.now() + 60_000 });
  const index = {
    fetch: async (input: RequestInfo | URL, init: RequestInit = {}) => {
      const url = new URL(new Request(input as RequestInfo, init).url);
      if (/\/items\/[^/]+\/grant$/.test(url.pathname)) return grantAnswer();
      return new Response(null, { status: 404 });
    },
  } as unknown as Fetcher;
  env = {
    BASE_URL: BASE,
    ENVIRONMENT: 'production',
    AUTH_DB: d1.db,
    INDEX_URL: `${BASE}/api/index`,
    INDEX_MERGE_KEY: 'merge-key',
    INDEX: index,
    WORKBENCH: ns,
  } as unknown as Env;
  __setBearerVerifier(() => async (bearer) => {
    if (bearer === 'at-ada')
      return {
        kind: 'account',
        userId: 'user_ada',
        email: 'ada@example.com',
        emailVerified: true,
        scopes: [],
        teams: [],
      };
    if (bearer === 'gt-guest') return { kind: 'guest', guestId: 'guest_g1' };
    return null;
  });
});

afterEach(() => {
  __setBearerVerifier(null);
  vi.restoreAllMocks();
});

type CallInit = { body?: unknown; bearer?: string | null; app?: string | null; basic?: string };

async function call(path: string, init: CallInit = {}): Promise<Response> {
  const headers: Record<string, string> = { 'content-type': 'application/json', origin: BASE };
  if (init.bearer) headers.authorization = `Bearer ${init.bearer}`;
  if (init.basic) headers.authorization = init.basic;
  if (init.app) headers['x-liveworkspace-proxy'] = init.app;
  return handleAccountApi(
    new Request(`${BASE}/api/account${path}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(init.body ?? {}),
    }),
    env,
    auth,
    () => {},
  );
}

// liveworkspace.app's Inbox asks straight, with no app's router in between.
const cardTicket = (body: Record<string, unknown> = {}, bearer: string | null = 'at-ada') =>
  call('/workbench/embed-tickets', {
    bearer,
    body: { target: 'liveplanner', itemId: 'plan1', card: 'card1', origin: HOST, ...body },
  });

const redeem = (ticket: string) =>
  call('/workbench/sessions', { app: 'liveplanner', body: { ticket } });

const check = (session: string) =>
  call('/internal/workbench/session', { basic: PLANNER, body: { session } });

type Minted = { ticket: string; path: string; expiresAt: number };
type Session = { session: string; role: string; origin: string; expiresAt: number };

async function mintedCard(body: Record<string, unknown> = {}): Promise<Minted> {
  const res = await cardTicket(body);
  expect(res.status).toBe(201);
  return (await res.json()) as Minted;
}

async function sessionOf(ticket: string): Promise<Session> {
  const res = await redeem(ticket);
  expect(res.status).toBe(201);
  return (await res.json()) as Session;
}

describe('a card ticket', () => {
  it('answers the card page path, on its own pairing, with the usual answer', async () => {
    ns.calls.length = 0;
    const before = Date.now();
    const minted = await mintedCard();
    expect(Object.keys(minted).sort()).toEqual(['expiresAt', 'path', 'ticket']);
    expect(minted.path).toBe('/embed/card?d=plan1&card=card1');
    expect(minted.expiresAt - before).toBeLessThanOrEqual(61_000);
    expect(ns.calls).toEqual(['embedPairing', 'mintTicket']);
    const pairings = await ns.entryOf('user_ada').core.listPairings(null);
    expect(pairings.map((p) => [p.tokenId, p.origin, p.scope])).toEqual([
      ['embed-card', HOST, 'item'],
    ]);
  });

  it('URL-encodes the plan and the card in the path', async () => {
    const minted = await mintedCard({ itemId: 'plan 1', card: 'c&d=x' });
    expect(minted.path).toBe('/embed/card?d=plan%201&card=c%26d%3Dx');
  });

  it("gives an Editor an edit session, bound to the host's origin, as short as a live embed's", async () => {
    const minted = await mintedCard();
    const before = Date.now();
    const session = await sessionOf(minted.ticket);
    expect(session.role).toBe('edit');
    expect(session.origin).toBe(HOST);
    expect(session.expiresAt - before).toBeLessThanOrEqual(30 * 60_000 + 1000);
    expect(session.expiresAt - before).toBeGreaterThan(29 * 60_000);
    // The app's check reads the session's own level, not a live embed's forced view.
    expect(await (await check(session.session)).json()).toMatchObject({
      level: 'edit',
      scope: 'item',
      itemId: 'plan1',
      tokenId: 'embed-card',
      expiresAt: session.expiresAt,
    });
  });

  it('gives a Participant a participate session and a Viewer a view session', async () => {
    level = 'participate';
    const participant = await sessionOf((await mintedCard()).ticket);
    expect(participant.role).toBe('participate');
    expect(((await (await check(participant.session)).json()) as { level: string }).level).toBe(
      'participate',
    );
    level = 'view';
    const viewer = await sessionOf((await mintedCard()).ticket);
    expect(viewer.role).toBe('view');
    expect(((await (await check(viewer.session)).json()) as { level: string }).level).toBe('view');
  });

  it('caps the level at redemption by the grant then, and refuses one lost meanwhile', async () => {
    const edit = await mintedCard();
    level = 'view';
    expect((await sessionOf(edit.ticket)).role).toBe('view');
    // A level raised between mint and redemption is not taken either: the ticket's is the ceiling.
    const viewed = await mintedCard();
    level = 'edit';
    expect((await sessionOf(viewed.ticket)).role).toBe('view');
    const lost = await mintedCard();
    grantAnswer = () => Response.json({ error: 'not_found' }, { status: 404 });
    expect((await redeem(lost.ticket)).status).toBe(404);
  });

  it('keeps a plain live embed view-only beside it', async () => {
    const res = await call('/workbench/embed-tickets', {
      bearer: 'at-ada',
      app: 'livedocuments',
      body: { target: 'liveplanner', itemId: 'plan1', origin: APP_HOST },
    });
    const minted = (await res.json()) as Minted;
    expect(minted.path).toBe('/embed/workbench?d=plan1');
    const session = await sessionOf(minted.ticket);
    expect(session.role).toBe('view');
    expect(((await (await check(session.session)).json()) as { level: string }).level).toBe('view');
  });

  it('is single use and short lived', async () => {
    const used = await mintedCard();
    await sessionOf(used.ticket);
    expect(await (await redeem(used.ticket)).json()).toEqual({
      error: 'invalid_ticket',
      reason: 'used',
    });
    const late = await mintedCard();
    vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 61_000);
    expect(await (await redeem(late.ticket)).json()).toEqual({
      error: 'invalid_ticket',
      reason: 'expired',
    });
  });

  it("is liveplanner's alone, with a card id of an id's shape", async () => {
    for (const target of [
      'livediagram',
      'livedocuments',
      'livedesign',
      'liveknowledge',
      'livesites',
      'livepeople',
    ]) {
      const res = await cardTicket({ target });
      expect(res.status).toBe(400);
      expect(await res.json()).toMatchObject({ error: 'invalid_value' });
    }
    for (const card of ['', 'x'.repeat(65), 7, null, ['c']]) {
      const res = await cardTicket({ card });
      expect(res.status).toBe(400);
      expect(await res.json()).toMatchObject({ error: 'invalid_value' });
    }
  });

  it('takes only the person’s own token, never an API token, a session or nothing', async () => {
    expect((await cardTicket({}, null)).status).toBe(401);
    expect((await cardTicket({}, 'forged')).status).toBe(401);
    const t = (await mintApiToken(env.AUTH_DB, 'user_ada', { name: 'T', readOnly: false }))!;
    expect((await cardTicket({}, t.secret)).status).toBe(403);
    expect((await cardTicket({}, `lvw_${'a'.repeat(43)}.${'0'.repeat(64)}`)).status).toBe(403);
    // A guest mints for the guest's own level.
    level = 'participate';
    const guest = (await (await cardTicket({}, 'gt-guest')).json()) as Minted;
    expect((await sessionOf(guest.ticket)).role).toBe('participate');
  });

  it("takes liveworkspace.app's origins and the apps', where a live embed takes the apps' alone", async () => {
    const liveEmbed = (origin: string) =>
      call('/workbench/embed-tickets', {
        bearer: 'at-ada',
        body: { target: 'liveplanner', itemId: 'plan1', origin },
      });
    for (const origin of ['https://liveworkspace.app', 'https://www.liveworkspace.app']) {
      expect((await cardTicket({ origin })).status).toBe(201);
      expect(await (await liveEmbed(origin)).json()).toEqual({ error: 'invalid_origin' });
    }
    expect((await cardTicket({ origin: APP_HOST })).status).toBe(201);
    for (const origin of [
      'https://evil.example',
      'https://staging.liveworkspace.app',
      'https://liveworkspace.app.evil.example',
      'http://www.liveworkspace.app',
      'http://localhost:3000',
    ])
      expect(await (await cardTicket({ origin })).json()).toEqual({ error: 'invalid_origin' });
    env = { ...env, ENVIRONMENT: 'staging' } as Env;
    expect((await cardTicket({ origin: 'https://staging.liveworkspace.app' })).status).toBe(201);
    expect((await cardTicket({ origin: HOST })).status).toBe(400);
    expect((await liveEmbed('https://staging.liveworkspace.app')).status).toBe(400);
    env = { ...env, ENVIRONMENT: 'development' } as Env;
    expect((await cardTicket({ origin: 'http://localhost:3000' })).status).toBe(201);
    expect((await cardTicket({ origin: 'https://evil.example' })).status).toBe(400);
  });

  it('shares the live embed limit', async () => {
    let left = 1;
    env.WORKBENCH_LIMITER = { limit: async () => ({ success: left-- > 0 }) } as RateLimit;
    expect((await cardTicket()).status).toBe(201);
    expect((await cardTicket()).status).toBe(429);
  });

  it('keeps its pairing out of Settings, and lets it go with its sessions', async () => {
    const { session } = await sessionOf((await mintedCard()).ticket);
    const listed = await handleAccountApi(
      new Request(`${BASE}/api/account/workbench/pairings`, {
        headers: { authorization: 'Bearer at-ada' },
      }),
      env,
      auth,
      () => {},
    );
    expect(((await listed.json()) as { pairings: unknown[] }).pairings).toEqual([]);
    expect(((await (await check(session)).json()) as { level: string }).level).toBe('edit');
    const { core, storage } = ns.entryOf('user_ada');
    await core.alarm(Date.now() + 31 * 60_000 + WORKBENCH_SESSION_GRACE_MS);
    expect(await core.listPairings(null)).toEqual([]);
    expect(storage.dropped).toBe(1);
  });
});

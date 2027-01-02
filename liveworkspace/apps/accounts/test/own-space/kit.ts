// Everything a person's own space touches, wired as the service bindings do it, with nothing stood in for: accounts', the
// index's, media's and subscription's own routes and databases, and tokens signed with what accounts says is in them. For
// tests about more than one service (liveworkspace/docs/specs/003-accounts/own-space.md).
import type { DatabaseSync } from 'node:sqlite';
import { expect, vi } from 'vitest';
import { exportJWK, generateKeyPair, SignJWT, type JWK } from 'jose';
import index from '../../../index/src/index';
import { clearFreshTeamsForTests } from '../../../index/src/fresh-teams';
import { testDb as indexDb } from '../../../index/src/test-sqlite-d1';
import media from '../../../media/src/index';
import { testDb as mediaDb } from '../../../media/src/test-sqlite-d1';
import { asApp, call as billingCall } from '../../../subscription/src/test-kit';
import { testDb as billingDb } from '../../../subscription/src/test-sqlite-d1';
import { handleAccountApi } from '../../src/account-api.ts';
import type { Auth } from '../../src/auth.ts';
import type { Env } from '../../src/env.ts';
import { runOwnSpaceJob } from '../../src/own-spaces/job.ts';
import { callOwnSpace } from '../../src/own-spaces/services.ts';
import { teamsClaim } from '../../src/teams/reads.ts';
import { TOKENS_RUN_OUT_MS } from '../../src/teams/own-space.ts';
import { addUser, testD1 } from '../../src/test-d1.ts';

const BASE = 'https://liveworkspace.app';
const AUDIENCE = 'https://liveplanner.app/api';
export const PEOPLE = {
  ada: { id: 'user_ada', name: 'Ada Byron', email: 'ada@example.com' },
  bea: { id: 'user_bea', name: 'Bea Lee', email: 'bea@example.com' },
} as const;
export type Who = keyof typeof PEOPLE;
export const ADA = PEOPLE.ada.id;
export const BEA = PEOPLE.bea.id;
export const SPACE = `my_${ADA}`;

type Service = 'index' | 'media' | 'subscription';
type Row = Record<string, unknown>;

/** One call of accounts' to another service, as it leaves: `drop` answers whether it is lost. */
export type Sent = { service: Service; path: string; body: Row };

export type Stack = Awaited<ReturnType<typeof ownSpaceStack>>;

// Made once: the index keeps the keys it has read.
let keys: ReturnType<typeof makeKeys> | null = null;
async function makeKeys() {
  const pair = await generateKeyPair('EdDSA', { crv: 'Ed25519' });
  const jwk: JWK = { ...(await exportJWK(pair.publicKey)), kid: 'acc1', alg: 'EdDSA' };
  const grants = await generateKeyPair('ES256', { extractable: true });
  const grantKey = JSON.stringify({ ...(await exportJWK(grants.privateKey)), kid: 'grant-1' });
  return { pair, jwk, grantKey };
}

/** The whole of it, with the clock stopped. `files`: media asks the index back, as an uploaded file needs. Undo with `vi.useRealTimers()` and `vi.restoreAllMocks()`. */
export async function ownSpaceStack({ files = false }: { files?: boolean } = {}) {
  const { pair, jwk, grantKey } = await (keys ??= makeKeys());
  let now = Date.UTC(2027, 0, 10, 12);
  vi.useFakeTimers({ now, toFake: ['Date'] });
  for (const level of ['info', 'warn', 'error', 'log'] as const)
    vi.spyOn(console, level).mockImplementation(() => {});
  clearFreshTeamsForTests();

  const after: Promise<unknown>[] = [];
  const waitUntil = (promise: Promise<unknown>) => void after.push(promise);
  const settle = async () => {
    while (after.length > 0) await Promise.all(after.splice(0));
  };
  const ctx = { waitUntil, passThroughOnException: () => {} } as unknown as ExecutionContext;

  const d1 = testD1();
  const sql: DatabaseSync = d1.sql;
  for (const person of Object.values(PEOPLE)) addUser(sql, person);
  let signedIn: Who = 'ada';
  const auth = {
    api: {
      getSession: async () => ({
        user: { ...PEOPLE[signedIn], emailVerified: true },
        session: {},
      }),
    },
    handler: async () => Response.json({ active: false }),
    $context: Promise.resolve({
      internalAdapter: {
        deleteUser: async (id: string) => {
          sql.prepare('DELETE FROM "user" WHERE id = ?').run(id);
        },
      },
    }),
  } as unknown as Auth;

  const billing = billingDb({ SUBSCRIPTION_KEY_LIVEWORKSPACE: 'lw-key' } as never);
  const pics = mediaDb({ INDEX_KEY_MEDIA: 'index-media-key' });
  const idx = indexDb({
    GRANT_SIGNING_KEY: grantKey,
    INDEX_KEY_MEDIA: 'index-media-key',
    MEDIA: {
      fetch: async (url: string, init?: RequestInit) =>
        media.fetch(new Request(url, init), pics.env),
    } as unknown as Fetcher,
    ACCOUNTS: {
      fetch: async (input: string | Request, init?: RequestInit) => {
        const request = new Request(input as Request, init);
        if (new URL(request.url).pathname.endsWith('/jwks')) return Response.json({ keys: [jwk] });
        return handleAccountApi(request, accounts, auth, waitUntil);
      },
    } as unknown as Fetcher,
  });

  const stack = {
    /** Every call accounts made to another service. */
    sent: [] as Sent[],
    /** Loses the calls it answers true for. */
    drop: null as ((sent: Sent) => boolean) | null,
    /** Runs before each call goes: what happens meanwhile. */
    meanwhile: null as ((sent: Sent) => Promise<void> | void) | null,
  };
  const carry = async (service: 'index' | 'subscription', url: string, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body ?? '{}')) as Row;
    const said: Sent = {
      service: body['service'] === 'media' ? 'media' : service,
      path: new URL(url).pathname.split('/').at(-1)!,
      body,
    };
    stack.sent.push(said);
    await stack.meanwhile?.(said);
    if (stack.drop?.(said)) throw new Error('lost');
    return service === 'index'
      ? index.fetch(new Request(url, init), idx.env, ctx)
      : billingCall(billing.env, new URL(url).pathname.replace('/api/subscription', ''), init);
  };
  if (files)
    Object.assign(pics.env, {
      INDEX_URL: `${BASE}/api/index`,
      INDEX: {
        fetch: async (url: string, init?: RequestInit) =>
          index.fetch(new Request(url, init), idx.env, ctx),
      },
      ACCOUNTS: { fetch: async () => new Response(null, { status: 404 }) },
      ACCOUNTS_KEY_MEDIA: 'accounts-media-key',
    });
  const accounts = {
    BASE_URL: BASE,
    AUTH_DB: d1.db,
    ENVIRONMENT: 'production',
    BETTER_AUTH_SECRET: 'x'.repeat(40),
    INDEX_URL: `${BASE}/api/index`,
    INDEX_MERGE_KEY: 'merge-key',
    INDEX: { fetch: (url: string, init?: RequestInit) => carry('index', url, init) },
    SUBSCRIPTION_KEY: 'lw-key',
    SUBSCRIPTION: { fetch: (url: string, init?: RequestInit) => carry('subscription', url, init) },
  } as unknown as Env;

  const later = (ms: number) => vi.setSystemTime((now += ms));

  /** One of accounts' routes, from the site. */
  async function asks(who: Who, method: string, path: string, body?: unknown) {
    signedIn = who;
    const res = await handleAccountApi(
      new Request(`${BASE}/api/account${path}`, {
        method,
        headers: { 'content-type': 'application/json', origin: BASE },
        body: body === undefined ? undefined : JSON.stringify(body),
      }),
      accounts,
      auth,
      waitUntil,
    );
    await settle();
    return { status: res.status, body: (await res.json()) as Record<string, never> };
  }

  /** A token as accounts mints it this moment. */
  const token = async (who: Who) =>
    new SignJWT({ teams: await teamsClaim(d1.db, PEOPLE[who].id) })
      .setProtectedHeader({ alg: 'EdDSA', kid: 'acc1' })
      .setIssuer(`${BASE}/api/auth`)
      .setAudience(AUDIENCE)
      .setSubject(PEOPLE[who].id)
      .setIssuedAt()
      .setExpirationTime('15m')
      .sign(pair.privateKey);

  /** One of the index's routes, with a token. */
  async function opens(bearer: string, method: string, path: string, body?: unknown) {
    const res = await index.fetch(
      new Request(`${BASE}/api/index${path}`, {
        method,
        headers: { 'content-type': 'application/json', authorization: `Bearer ${bearer}` },
        body: body === undefined ? undefined : JSON.stringify(body),
      }),
      idx.env,
      ctx,
    );
    await settle();
    const text = await res.text();
    return { status: res.status, body: text ? JSON.parse(text) : null };
  }
  const makes = async (who: Who, input: Row = {}, bearer?: string) => {
    const by = bearer ?? (await token(who));
    const res = await opens(by, 'POST', '/items', { app: 'liveplanner', ...input });
    expect(res.status, JSON.stringify(res.body)).toBe(201);
    return res.body.item.id as string;
  };
  const reads = async (who: Who, id: string) =>
    (await opens(await token(who), 'GET', `/items/${id}`)).status;

  const queue = (action = 'convert', id: string = ADA) =>
    sql
      .prepare(
        `INSERT INTO own_space_job (person_id, action, queued_at) VALUES (?, ?, ?)
         ON CONFLICT (person_id) DO UPDATE SET action = excluded.action, state = 'queued', tries = 0, error = NULL`,
      )
      .run(id, action, now);
  const jobOn = () =>
    sql
      .prepare(
        `INSERT INTO own_space_switch (name, is_on, changed_at) VALUES ('job', 1, ?)
         ON CONFLICT (name) DO UPDATE SET is_on = 1`,
      )
      .run(now);
  const run = () => runOwnSpaceJob(d1.db, callOwnSpace(accounts));
  /** Her space is made, and nothing of hers has moved: as it is for 20 minutes at least. */
  const makesSpace = async () => {
    jobOn();
    queue();
    await run();
  };
  const converts = async () => {
    await makesSpace();
    later(TOKENS_RUN_OUT_MS + 1);
    await run();
    expect(jobRow(), String(jobRow()['error'])).toMatchObject({ state: 'done' });
  };
  const jobRow = (id: string = ADA) =>
    sql.prepare('SELECT * FROM own_space_job WHERE person_id = ?').get(id) as Row;

  async function joins(who: Who, space: string, by: Who, role = 'member') {
    const sent = await asks(by, 'POST', `/teams/${space}/members`, {
      email: PEOPLE[who].email,
      role,
    });
    expect(sent.status, JSON.stringify(sent.body)).toBeLessThan(300);
    expect((await asks(who, 'POST', `/invitations/${sent.body['id']}/accept`)).status).toBe(200);
  }
  const memberId = (who: Who, space: string) =>
    sql
      .prepare(`SELECT id FROM team_member WHERE teamId = ? AND userId = ? AND status = 'joined'`)
      .get(space, PEOPLE[who].id)?.['id'] as string;

  /** A picture of hers from before, as her own gallery keeps it. */
  const picture = (id: string, owner: string = ADA) =>
    pics.sql
      .prepare(
        `INSERT INTO images (id, owner, app, content_type, byte_size, width, height, sha256, created_at)
         VALUES (?, ?, 'livediagram.app', 'image/png', 10, 1, 1, ?, 1)`,
      )
      .run(id, owner, `sha_${id}`);
  /** What media does as an app says an account has gone. */
  const forgets = async (owner: string) =>
    media.fetch(
      new Request(`${BASE}/api/media/app/owners/${owner}`, {
        method: 'DELETE',
        headers: { authorization: 'Bearer ld-key', 'x-media-app': 'livediagram.app' },
      }),
      pics.env,
    );
  const tier = async (owner: string) =>
    ((await (await asApp(billing.env, '/entitlement', { owner })).json()) as { tier: string }).tier;

  return Object.assign(stack, {
    accounts,
    auth,
    db: d1.db,
    sql,
    idx,
    pics,
    billing,
    settle,
    later,
    asks,
    token,
    opens,
    makes,
    reads,
    queue,
    jobOn,
    run,
    makesSpace,
    converts,
    jobRow,
    joins,
    memberId,
    picture,
    forgets,
    tier,
    now: () => now,
    items: () =>
      idx.sql.prepare('SELECT id, owner_id, team_id, scope FROM items ORDER BY id').all() as Row[],
    images: () =>
      pics.sql.prepare('SELECT id, owner, private_to FROM images ORDER BY id').all() as Row[],
  });
}

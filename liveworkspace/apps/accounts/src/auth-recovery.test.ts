// The sign-in instance in each isolate (liveworkspace/docs/specs/003-accounts/accounts.md "The sign-in instance in each
// isolate", Work Tracker 2037), through the whole Worker as production runs it: a real Better Auth over an in-memory D1,
// an app registered as the Worker registers one, signed in with a real code flow, then refreshed.
//
// The Workers runtime ties a setup's D1 I/O to the request that started it, and once that request has ended the setup
// can never settle. Here a held database stands in for that: its queries never settle while it is held, as a setup's
// do once its request is gone. (In workerd itself, a request that awaits such a promise fails at once with "This
// promise was created by a request that has since ended, so it can never settle", the error these tests name.)
import { makeSignature } from 'better-auth/crypto';
import type { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AUTH_NOT_READY } from '@liveworkspace/auth-client';
import { WORKSPACE_PROXY_HEADER } from '@liveworkspace/sites/workspace-proxy';
import { betterAuth } from 'better-auth';
import { authOptions, REFRESH_REPLAY_SECONDS } from './auth-options.ts';
import {
  AuthSetupError,
  CROSS_REQUEST_ERROR,
  forgetAuthAfter,
  getAuth,
  settleAuth,
  settleGoogleAuth,
} from './auth.ts';
import type { Env } from './env.ts';
import worker from './index.ts';
import { RESOURCES } from './resources.ts';
import { testD1 } from './test-d1.ts';

// The next `broken` builds come back with a setup that rejects, as one whose plugin init threw would.
const setup = vi.hoisted(() => ({ broken: 0 }));
vi.mock('better-auth', async (importOriginal) => {
  const real = await importOriginal<typeof import('better-auth')>();
  return {
    ...real,
    betterAuth: ((options: Parameters<typeof real.betterAuth>[0]) => {
      const auth = real.betterAuth(options);
      if (setup.broken === 0) return auth;
      setup.broken -= 1;
      return { ...auth, $context: Promise.reject(new Error('plugin init failed')) };
    }) as typeof real.betterAuth,
  };
});

const BASE = 'https://www.liveworkspace.app';
const SECRET = 'test-secret-that-is-at-least-32-characters';
const CALLBACK = 'https://www.liveplanner.app/api/auth/callback';
const RESOURCE = 'https://liveplanner.app/api';
const SESSION = '__Secure-better-auth.session_token';
const ctx = {
  waitUntil: () => {},
  passThroughOnException: () => {},
} as unknown as ExecutionContext;

// A database whose queries never settle while it is held: a setup's I/O once the request that started it has ended.
function holdable(db: D1Database) {
  let held = false;
  const never = () => new Promise<never>(() => {});
  const statement = (s: D1PreparedStatement): D1PreparedStatement =>
    new Proxy(s, {
      get(target, key) {
        const value: unknown = Reflect.get(target, key, target);
        if (typeof value !== 'function') return value;
        return (...args: unknown[]) => {
          if (held && key !== 'bind') return never();
          const out: unknown = value.apply(target, args);
          return key === 'bind' ? statement(out as D1PreparedStatement) : out;
        };
      },
    });
  const wrapped = new Proxy(db, {
    get(target, key) {
      if (key === 'prepare') return (query: string) => statement(target.prepare(query));
      if (key === 'batch') {
        return (statements: D1PreparedStatement[]) => (held ? never() : target.batch(statements));
      }
      return Reflect.get(target, key, target);
    },
  });
  return { db: wrapped, hold: (on: boolean) => void (held = on) };
}

let sql: DatabaseSync;
let gate: ReturnType<typeof holdable>;
let base: Env;
// A fresh object is a fresh isolate: the instances are kept per `env` object.
const isolate = (): Env => ({ ...base });

beforeEach(() => {
  setup.broken = 0;
  const made = testD1();
  sql = made.sql;
  gate = holdable(made.db);
  // Turnstile and anything else outbound always pass.
  vi.stubGlobal('fetch', async () => Response.json({ success: true }));
  base = {
    ENVIRONMENT: 'production',
    BASE_URL: BASE,
    BETTER_AUTH_SECRET: SECRET,
    ADMIN_TOKEN: 'admin',
    AUTH_DB: gate.db,
    SIGN_IN_ON_APP_ORIGINS: 'false',
    GOOGLE_ON_APP_ORIGINS: 'false',
  } as unknown as Env;
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const call = (env: Env, path: string, init?: RequestInit) =>
  worker.fetch(new Request(`${BASE}${path}`, init), env, ctx);

// Whether a request answered within `ms`, or is still waiting.
async function within<T>(promise: Promise<T>, ms = 300): Promise<T | 'still waiting'> {
  return Promise.race([
    promise,
    new Promise<'still waiting'>((resolve) => setTimeout(() => resolve('still waiting'), ms)),
  ]);
}

type App = { clientId: string; secret: string };

async function registerPlanner(env: Env): Promise<App> {
  const response = await call(env, '/api/auth/internal/clients', {
    method: 'POST',
    headers: { authorization: 'Bearer admin', 'content-type': 'application/json' },
    body: JSON.stringify({
      name: 'liveplanner.app',
      redirectUris: [CALLBACK],
      resource: RESOURCE,
      app: 'liveplanner.app',
    }),
  });
  expect(response.status).toBe(200);
  const body = (await response.json()) as { client_id: string; client_secret: string };
  return { clientId: body.client_id, secret: body.client_secret };
}

// A browser signed in on liveworkspace.app: an account, its session and the cookie Better Auth reads.
async function signedInCookie(): Promise<string> {
  const userId = `user_${crypto.randomUUID()}`;
  const token = crypto.randomUUID();
  const now = new Date().toISOString();
  const later = new Date(Date.now() + 86_400_000).toISOString();
  sql
    .prepare(
      'INSERT INTO "user" (id, name, email, emailVerified, createdAt, updatedAt) VALUES (?, ?, ?, 1, ?, ?)',
    )
    .run(userId, 'Ada', `${userId}@example.com`, now, now);
  sql
    .prepare(
      'INSERT INTO "session" (id, expiresAt, token, createdAt, updatedAt, userId) VALUES (?, ?, ?, ?, ?, ?)',
    )
    .run(crypto.randomUUID(), later, token, now, now, userId);
  return `${SESSION}=${encodeURIComponent(`${token}.${await makeSignature(token, SECRET)}`)}`;
}

const basic = (app: App) =>
  `Basic ${btoa(`${encodeURIComponent(app.clientId)}:${encodeURIComponent(app.secret)}`)}`;

const tokenRequest = (env: Env, app: App, params: Record<string, string>) =>
  call(env, '/api/auth/oauth2/token', {
    method: 'POST',
    headers: {
      authorization: basic(app),
      'content-type': 'application/x-www-form-urlencoded',
      accept: 'application/json',
    },
    body: new URLSearchParams(params).toString(),
  });

const refresh = (env: Env, app: App, refreshToken: string) =>
  tokenRequest(env, app, {
    grant_type: 'refresh_token',
    refresh_token: refreshToken,
    resource: RESOURCE,
  });

// The app's sign-in as its Worker runs it: authorize with the browser's session, then the code for tokens.
async function signInToPlanner(env: Env, app: App): Promise<string> {
  const verifier = 'v'.repeat(43);
  const challenge = Buffer.from(
    await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)),
  ).toString('base64url');
  const query = new URLSearchParams({
    response_type: 'code',
    client_id: app.clientId,
    redirect_uri: CALLBACK,
    scope: 'openid profile email offline_access',
    state: 'state-1',
    code_challenge: challenge,
    code_challenge_method: 'S256',
    resource: RESOURCE,
  });
  const authorized = await call(env, `/api/auth/oauth2/authorize?${query}`, {
    headers: { cookie: await signedInCookie() },
  });
  const location =
    authorized.headers.get('location') ?? ((await authorized.json()) as { url?: string }).url;
  const code = new URL(location ?? '').searchParams.get('code');
  expect(code).toBeTruthy();
  const tokens = await tokenRequest(env, app, {
    grant_type: 'authorization_code',
    code: code!,
    redirect_uri: CALLBACK,
    code_verifier: verifier,
    resource: RESOURCE,
  });
  expect(tokens.status).toBe(200);
  return ((await tokens.json()) as { refresh_token: string }).refresh_token;
}

async function refreshTokenOf(response: Response): Promise<string> {
  expect(response.status).toBe(200);
  return ((await response.json()) as { refresh_token: string }).refresh_token;
}

describe('the cause: one setup promise for every request (Work Tracker 2037)', () => {
  it("leaves every later call of Better Auth waiting when the setup's request has gone", async () => {
    gate.hold(true);
    // Built as getAuth used to build it, on first use, in whichever request came first.
    const auth = betterAuth(
      authOptions(
        {
          baseUrl: BASE,
          secret: SECRET,
          resources: RESOURCES.production,
          turnstileSecretKey: 'turnstile',
          adminToken: 'admin',
          google: null,
          sendCode: async () => {},
        },
        gate.db,
      ),
    );
    // Its setup has asked D1 for the token resources, and that request ended before the answer came: the answer can
    // never arrive. The database itself is fine again.
    expect(await within(auth.$context, 100)).toBe('still waiting');
    gate.hold(false);
    // A later request, fine on its own, awaits the same setup and never answers. In workerd it fails at once with
    // the cross-request error instead, in this isolate until it is recycled.
    const later = auth.handler(new Request(`${BASE}/api/auth/jwks`));
    expect(await within(later)).toBe('still waiting');
  });
});

describe('the fix: only a settled setup is shared', () => {
  it('refreshes, rotates and replays in a fresh isolate whose first request left its setup unsettled', async () => {
    const first = isolate();
    const planner = await registerPlanner(first);
    const signedIn = await signInToPlanner(first, planner);

    // A fresh isolate (a deploy, an eviction). Its first request is the index's, which never needs Better Auth: the
    // old getAuth started the setup in it and answered at once, leaving the setup behind.
    const fresh = isolate();
    gate.hold(true);
    const index = call(fresh, '/api/account/index/teams', { method: 'POST' });
    // Now it waits for its own setup rather than answering ahead of it: here that setup never settles, as when the
    // runtime cancels a request (its caller gave up).
    expect(await within(index)).toBe('still waiting');
    gate.hold(false);

    // The next refresh builds and settles its own instance, never awaiting the one left behind.
    const rotated = await refreshTokenOf(await refresh(fresh, planner, signedIn));
    expect(rotated).not.toBe(signedIn);
    const kept = getAuth(fresh);
    // Rotation goes on in the same isolate, on the instance now kept.
    const next = await refreshTokenOf(await refresh(fresh, planner, rotated));
    expect(next).not.toBe(rotated);
    expect(getAuth(fresh)).toBe(kept);
    // Within the replay window a token already rotated replays its answer (two tabs at once), not a reuse.
    expect(await refreshTokenOf(await refresh(fresh, planner, rotated))).toBe(next);
  });

  it('still refuses a rotated token reused past the replay window', async () => {
    const env = isolate();
    const planner = await registerPlanner(env);
    const signedIn = await signInToPlanner(env, planner);
    const rotated = await refreshTokenOf(await refresh(env, planner, signedIn));
    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + (REFRESH_REPLAY_SECONDS + 5) * 1000 });
    const reused = await refresh(env, planner, signedIn);
    expect(reused.status).toBeGreaterThanOrEqual(400);
    expect(reused.status).toBeLessThan(500);
    // Reuse detection ended the grant: the token it rotated to is refused too.
    expect((await refresh(env, planner, rotated)).status).toBeGreaterThanOrEqual(400);
  });

  it('builds once per isolate: two requests at once keep the first settled instance', async () => {
    const env = isolate();
    const [a, b] = await Promise.all([settleAuth(env), settleAuth(env)]);
    expect(a).toBe(b);
    expect(await settleAuth(env)).toBe(a);
    expect(getAuth(env)).toBe(a);
    // Another isolate's env is another instance.
    expect(await settleAuth(isolate())).not.toBe(a);
  });

  it('never keeps an instance built outside a request', () => {
    const env = isolate();
    expect(getAuth(env)).not.toBe(getAuth(env));
  });

  it('answers 503 auth_not_ready when the setup fails, keeps nothing, and the next refresh succeeds', async () => {
    const first = isolate();
    const planner = await registerPlanner(first);
    const signedIn = await signInToPlanner(first, planner);
    const fresh = isolate();
    setup.broken = 1;
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const failed = await refresh(fresh, planner, signedIn);
    expect(failed.status).toBe(503);
    expect(failed.headers.get('Retry-After')).toBe('1');
    expect(failed.headers.get('Cache-Control')).toBe('no-store');
    expect(await failed.json()).toEqual({ error: AUTH_NOT_READY });
    // The token was never read: the same one refreshes on the next request, which builds afresh.
    expect(await refreshTokenOf(await refresh(fresh, planner, signedIn))).not.toBe(signedIn);
  });

  it('answers a page load whose setup failed with the calm error page', async () => {
    setup.broken = 1;
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const page = await call(isolate(), '/api/auth/oauth2/authorize?client_id=x', {
      headers: {
        Accept: 'text/html',
        'Sec-Fetch-Mode': 'navigate',
        'Sec-Fetch-Dest': 'document',
      },
    });
    expect(page.status).toBe(503);
    expect(page.headers.get('content-type')).toMatch(/text\/html/);
  });

  it('serves the sign-in options without building Better Auth', async () => {
    setup.broken = 1;
    const options = await call(isolate(), '/api/auth/sign-in-options');
    expect(options.status).toBe(200);
    // The broken build was never asked for.
    expect(setup.broken).toBe(1);
  });
});

describe("the runtime's cross-request error", () => {
  const crossRequest = () =>
    new Error(
      'This promise was created by a request that has since ended, so it can never settle.',
    );

  it('names both of its forms, through a cause too', () => {
    expect(CROSS_REQUEST_ERROR.test(crossRequest().message)).toBe(true);
    expect(CROSS_REQUEST_ERROR.test('Cannot perform I/O on behalf of a different request.')).toBe(
      true,
    );
    expect(CROSS_REQUEST_ERROR.test('D1_ERROR: internal error')).toBe(false);
  });

  it('drops the kept instances, and the next request builds afresh', async () => {
    const env = isolate();
    const kept = await settleAuth(env);
    const google = await settleGoogleAuth(env, 'https://www.liveplanner.app');
    // Anything else that fails keeps them.
    forgetAuthAfter(new Error('something else'));
    forgetAuthAfter('not an error');
    expect(getAuth(env)).toBe(kept);
    // A route that fails the cross-request way (here the guest limiter's call).
    const failing = {
      ...env,
      GUEST_LIMITER: {
        limit: async () => {
          throw new Error('wrapped', { cause: crossRequest() });
        },
      },
    } as unknown as Env;
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const kept2 = await settleAuth(failing);
    const answer = await call(failing, '/api/auth/guest?client_id=x');
    expect(answer.status).toBe(500);
    expect(getAuth(failing)).not.toBe(kept2);
    expect(getAuth(env)).not.toBe(kept);
    expect(await settleGoogleAuth(env, 'https://www.liveplanner.app')).not.toBe(google);
    // The next request settles a new one, kept from then on.
    const rebuilt = await settleAuth(env);
    expect(getAuth(env)).toBe(rebuilt);
  });
});

describe('Google on an app address', () => {
  it('keeps one settled instance per app origin', async () => {
    const env = isolate();
    const planner = await settleGoogleAuth(env, 'https://www.liveplanner.app');
    const [again, raced] = await Promise.all([
      settleGoogleAuth(env, 'https://www.liveplanner.app'),
      settleGoogleAuth(env, 'https://www.livediagram.app'),
    ]);
    expect(again).toBe(planner);
    expect(raced).not.toBe(planner);
    expect(await settleGoogleAuth(env, 'https://www.livediagram.app')).toBe(raced);
    // Two at once for an origin not built yet: the first kept stays.
    const [x, y] = await Promise.all([
      settleGoogleAuth(env, 'https://www.livedesign.app'),
      settleGoogleAuth(env, 'https://www.livedesign.app'),
    ]);
    expect(x).toBe(y);
  });

  it('keeps nothing when its setup fails, and refuses a short secret', async () => {
    const env = isolate();
    setup.broken = 1;
    await expect(settleGoogleAuth(env, 'https://www.liveplanner.app')).rejects.toBeInstanceOf(
      AuthSetupError,
    );
    const built = await settleGoogleAuth(env, 'https://www.liveplanner.app');
    expect(await settleGoogleAuth(env, 'https://www.liveplanner.app')).toBe(built);
    const short = { ...env, BETTER_AUTH_SECRET: 'short' } as Env;
    await expect(settleGoogleAuth(short, 'https://www.liveplanner.app')).rejects.toThrow(
      /BETTER_AUTH_SECRET/,
    );
  });

  it('answers a Google sign-in on an app address with that origin', async () => {
    const env = { ...isolate(), GOOGLE_ON_APP_ORIGINS: 'true' } as Env;
    const response = await call(env, '/api/auth/sign-in/social', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'https://www.liveplanner.app',
        [WORKSPACE_PROXY_HEADER]: '1',
        'x-forwarded-host': 'www.liveplanner.app',
      },
      body: JSON.stringify({ provider: 'google' }),
    });
    // No Google configured here: Better Auth's own refusal, from the app origin's settled instance.
    expect(response.status).toBeLessThan(500);
    const kept = await settleGoogleAuth(env, 'https://www.liveplanner.app');
    expect(await settleGoogleAuth(env, 'https://www.liveplanner.app')).toBe(kept);
  });
});

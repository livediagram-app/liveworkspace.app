// How people sign in, counted (liveworkspace/docs/specs/003-accounts/sign-in.md "Counting how people sign in"): a real
// Better Auth over an in-memory D1 with GitHub and Google stubbed, and the batches the telemetry service is sent, for a
// new and a returning account by each method, from an app and on liveworkspace.app itself, a second app opened from the
// session already here, connecting a provider, the client registrar, and a failure at each point.
import { betterAuth } from 'better-auth';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DatabaseSync } from 'node:sqlite';
import { allAppOrigins, type Auth } from './auth.ts';
import { authOptions } from './auth-options.ts';
import { RESOURCES } from './resources.ts';
import { countNewAccount, countSignIn, methodOfRoute, type SignInCount } from './sign-in-method.ts';
import { reportSignInMethod } from './sign-in-report.ts';
import { flushServerEvents, flushServerEventsAfter, waitingServerEvents } from './telemetry.ts';
import type { Env } from './env.ts';
import { registerClient } from './clients.ts';
import { addClient, testD1 } from './test-d1.ts';

const BASE = 'https://liveworkspace.app';
const RESOURCE = 'https://liveplanner.app/api';
const CALLBACK = 'https://liveplanner.app/auth/callback';
const PLANNER = 'liveplanner-client';
const DRIVE = 'a-service-client';
const SECRET = 'test-secret-that-is-at-least-32-characters';
const JSON_HEADERS = { 'content-type': 'application/json', origin: BASE };

let db: D1Database;
let sql: DatabaseSync;
let auth: Auth;
let codes: Map<string, string>;
let env: Env;
let onSignIn: (what: SignInCount) => void;
// What reached the telemetry service: each event's app, action and method.
let sent: [string, string, string][];
let bodies: string[];

// The telemetry service: it takes liveworkspace.app's batch and liveplanner's with the one key there is.
async function telemetry(request: Request): Promise<Response> {
  expect(request.headers.get('X-Telemetry-Key')).toBe('lp-key');
  const text = await request.text();
  bodies.push(text);
  const { app, events } = JSON.parse(text) as {
    app: string;
    events: { category: string; action: string; type: string }[];
  };
  for (const e of events) {
    expect(e.category).toBe('Session');
    sent.push([app, e.action, e.type]);
  }
  return new Response(null, { status: 204 });
}

// Google's answer is an id token it signed; only its claims are read here (Better Auth fetched it from Google itself).
const googleIdToken = () => {
  const part = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');
  return `${part({ alg: 'none' })}.${part({
    sub: 'g-1',
    email: 'ada@example.com',
    email_verified: true,
    name: 'Ada Lovelace',
  })}.sig`;
};

beforeEach(() => {
  ({ db, sql } = testD1());
  codes = new Map();
  sent = [];
  bodies = [];
  addClient(sql, PLANNER, 'liveplanner.app');
  addClient(sql, DRIVE, null);
  sql
    .prepare('UPDATE oauthClient SET redirectUris = ?, disabled = 0, skipConsent = 1')
    .run(JSON.stringify([CALLBACK]));
  const now = new Date().toISOString();
  sql
    .prepare(
      'INSERT INTO oauthResource (id, identifier, name, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?)',
    )
    .run('r1', RESOURCE, RESOURCE, now, now);
  env = {
    ENVIRONMENT: 'production',
    AUTH_DB: db,
    BASE_URL: BASE,
    BETTER_AUTH_SECRET: SECRET,
    ADMIN_TOKEN: 'admin',
    TELEMETRY_URL: `${BASE}/api/telemetry`,
    TELEMETRY_KEY_LIVEPLANNER: 'lp-key',
    TELEMETRY: { fetch: telemetry },
  } as unknown as Env;
  onSignIn = (what) => reportSignInMethod(env, db, what);
  vi.stubGlobal('fetch', async (input: string | URL | Request) => {
    const url = input instanceof Request ? input.url : String(input);
    if (url === 'https://github.com/login/oauth/access_token')
      return Response.json({ access_token: 'gh', token_type: 'bearer', scope: 'user:email' });
    if (url === 'https://api.github.com/user')
      return Response.json({ id: 1001, login: 'ada-l', name: 'Ada', email: null });
    if (url === 'https://api.github.com/user/emails')
      return Response.json([{ email: 'ada@example.com', primary: true, verified: true }]);
    if (url === 'https://oauth2.googleapis.com/token')
      return Response.json({ access_token: 'g', id_token: googleIdToken(), token_type: 'Bearer' });
    return Response.json({ success: true });
  });
  auth = betterAuth(
    authOptions(
      {
        baseUrl: BASE,
        secret: SECRET,
        resources: RESOURCES.production,
        turnstileSecretKey: 'turnstile',
        adminToken: 'admin',
        google: { clientId: 'google-id', clientSecret: 'google-secret' },
        github: { clientId: 'github-id', clientSecret: 'github-secret' },
        appOrigins: allAppOrigins('production'),
        sendCode: async (email, code) => void codes.set(email, code),
        onSignIn: (what) => onSignIn(what),
      },
      db,
    ),
  ) as unknown as Auth;
});

afterEach(async () => {
  await flushServerEvents({});
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const cookiesOf = (response: Response) =>
  response.headers
    .getSetCookie()
    .map((c) => c.split(';')[0]!)
    .join('; ');

// What index.ts does after the response.
async function flush(with_: Env = env) {
  const kept: Promise<unknown>[] = [];
  flushServerEventsAfter(with_, { waitUntil: (p) => void kept.push(p) });
  await Promise.all(kept);
}

// An app's authorize request, from a browser with these cookies.
const authorize = (clientId: string, cookie = '') =>
  auth.handler(
    new Request(
      `${BASE}/api/auth/oauth2/authorize?${new URLSearchParams({
        client_id: clientId,
        redirect_uri: CALLBACK,
        response_type: 'code',
        scope: 'openid profile email',
        state: 'state-1',
        code_challenge: 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM',
        code_challenge_method: 'S256',
      })}`,
      { redirect: 'manual', headers: { cookie } },
    ),
  );

// The signed query authorize puts on the sign-in page's address when nobody is signed in, as the page sends it back
// (site lib/accounts.ts signedOAuthQuery): what says which app a sign-in is for.
async function queryOf(clientId: string): Promise<string> {
  const location = (await authorize(clientId)).headers.get('location') ?? '';
  const params = new URL(location, BASE).searchParams;
  expect(params.get('sig')).toBeTruthy();
  const allowed = new Set(params.getAll('ba_param'));
  const out = new URLSearchParams();
  for (const [key, value] of params)
    if (key === 'sig' || key === 'ba_param' || allowed.has(key)) out.append(key, value);
  return out.toString();
}

async function withEmail(clientId: string | null = null) {
  const email = 'ada@example.com';
  await auth.handler(
    new Request(`${BASE}/api/auth/email-otp/send-verification-otp`, {
      method: 'POST',
      headers: { ...JSON_HEADERS, 'x-captcha-response': 'ok' },
      body: JSON.stringify({ email, type: 'sign-in' }),
    }),
  );
  return auth.handler(
    new Request(`${BASE}/api/auth/sign-in/email-otp`, {
      method: 'POST',
      headers: JSON_HEADERS,
      body: JSON.stringify({
        email,
        otp: codes.get(email),
        ...(clientId && { oauth_query: await queryOf(clientId) }),
      }),
    }),
  );
}

// Better Auth's own start and callback, `route` being the sign-in page's or Settings' (link-social).
async function withProvider(
  provider: string,
  clientId: string | null = null,
  { route = 'sign-in/social', cookie = '' } = {},
) {
  const started = await auth.handler(
    new Request(`${BASE}/api/auth/${route}`, {
      method: 'POST',
      headers: { ...JSON_HEADERS, cookie },
      body: JSON.stringify({
        provider,
        callbackURL: '/x',
        errorCallbackURL: '/x',
        ...(clientId && { oauth_query: await queryOf(clientId) }),
      }),
    }),
  );
  const to = new URL(((await started.json()) as { url: string }).url);
  return auth.handler(
    new Request(
      `${BASE}/api/auth/callback/${provider}?code=c&state=${to.searchParams.get('state')}`,
      { headers: { cookie: [cookie, cookiesOf(started)].filter(Boolean).join('; ') } },
    ),
  );
}

const WAYS = [
  ['Email', withEmail],
  ['Google', (clientId: string | null) => withProvider('google', clientId)],
  ['GitHub', (clientId: string | null) => withProvider('github', clientId)],
] as const;
const PLACES = [
  ['liveplanner.app', PLANNER],
  ['liveworkspace.app', null],
] as const;
const CASES = WAYS.flatMap(([method, way]) =>
  PLACES.map(([app, clientId]) => ({ method, way, app, clientId })),
);

// One sign-in, seen through to the session, and what it counted.
async function signIn(
  way: (clientId: string | null) => Promise<Response>,
  clientId: string | null,
) {
  sent = [];
  const response = await way(clientId);
  expect(response.status).toBeLessThan(400);
  expect(cookiesOf(response)).toContain('session_token');
  // Nothing is sent before the response.
  expect(sent).toEqual([]);
  await flush();
  return { cookie: cookiesOf(response), counted: sent };
}

describe('what is counted', () => {
  it.each(CASES)(
    'is a new account once, then each sign-in once: $method on $app',
    async ({ method, way, app, clientId }) => {
      expect((await signIn(way, clientId)).counted).toEqual([[app, 'AccountCreated', method]]);
      expect((await signIn(way, clientId)).counted).toEqual([[app, 'AccountSignedIn', method]]);
      expect((await signIn(way, clientId)).counted).toEqual([[app, 'AccountSignedIn', method]]);
      expect(sql.prepare('SELECT COUNT(*) AS n FROM "user"').get()).toEqual({ n: 1 });
    },
  );

  it.each(CASES)(
    'adds nothing for a second app opened from that session: $method on $app',
    async ({ way, clientId }) => {
      const { cookie } = await signIn(way, clientId);
      sent = [];
      for (let visit = 0; visit < 2; visit++) {
        const opened = await authorize(PLANNER, cookie);
        // Straight back to the app with a code: no sign-in page, so no method.
        expect(opened.headers.get('location')).toMatch(/^https:\/\/liveplanner\.app\/.*code=/);
        await flush();
      }
      expect(sent).toEqual([]);
    },
  );

  it('is the method used, not another one the account has connected', async () => {
    await signIn((id) => withProvider('google', id), null);
    expect((await signIn((id) => withProvider('github', id), null)).counted).toEqual([
      ['liveworkspace.app', 'AccountSignedIn', 'GitHub'],
    ]);
    expect((await signIn(withEmail, PLANNER)).counted).toEqual([
      ['liveplanner.app', 'AccountSignedIn', 'Email'],
    ]);
    expect(sql.prepare('SELECT providerId FROM account ORDER BY providerId').all()).toEqual([
      { providerId: 'github' },
      { providerId: 'google' },
    ]);
  });

  it('is liveworkspace.app’s for a client that is no app’s', async () => {
    expect((await signIn(withEmail, DRIVE)).counted).toEqual([
      ['liveworkspace.app', 'AccountCreated', 'Email'],
    ]);
  });

  it.each(['github', 'google'])('is nothing for connecting %s in Settings', async (provider) => {
    const { cookie } = await signIn(withEmail, null);
    sent = [];
    await withProvider(provider, null, { route: 'link-social', cookie });
    await flush();
    expect(
      sql.prepare('SELECT COUNT(*) AS n FROM account WHERE providerId = ?').get(provider),
    ).toEqual({ n: 1 });
    expect(sent).toEqual([]);
  });

  it('is nothing for the client registrar, whose account and session are nobody’s', async () => {
    const response = await registerClient(
      new Request(`${BASE}/api/auth/internal/clients`, {
        method: 'POST',
        headers: { ...JSON_HEADERS, authorization: 'Bearer admin' },
        body: JSON.stringify({
          name: 'liveplanner',
          redirectUris: [CALLBACK],
          resource: RESOURCE,
          app: 'liveplanner.app',
        }),
      }),
      env,
      auth,
    );
    expect(response.status).toBeLessThan(300);
    expect(sql.prepare('SELECT COUNT(*) AS n FROM "user"').get()).toEqual({ n: 1 });
    expect(waitingServerEvents()).toEqual([]);
  });

  it('sends only the app and the method’s name, and stores neither', async () => {
    await signIn((id) => withProvider('github', id), PLANNER);
    expect(bodies.map((b) => JSON.parse(b))).toEqual([
      {
        app: 'liveplanner.app',
        events: [{ category: 'Session', action: 'AccountCreated', type: 'GitHub' }],
      },
    ]);
    expect(
      sql.prepare("SELECT 1 FROM verification WHERE identifier LIKE 'sign-in-method%'").all(),
    ).toEqual([]);
  });
});

describe('when counting fails or is off', () => {
  it.each(WAYS)('signs in with %s all the same when it can’t be counted', async (_, way) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    onSignIn = () => {
      throw new Error('ada@example.com user_1');
    };
    expect((await signIn(way, null)).counted).toEqual([]);
    expect(warn).toHaveBeenCalledWith('[sign-in-method] not counted');
    expect(JSON.stringify(warn.mock.calls)).not.toMatch(/ada|user_1/);
  });

  it('counts for liveworkspace.app when the client or its app can’t be read', async () => {
    const seen: SignInCount[] = [];
    await countSignIn(
      { count: (what) => void seen.push(what), clientId: () => Promise.reject(new Error('gone')) },
      { userId: 'user_1' },
      { path: '/sign-in/email-otp' },
    );
    expect(seen).toEqual([{ action: 'AccountSignedIn', method: 'Email', clientId: null }]);
    const broken = {
      prepare: () => {
        throw new Error('down');
      },
    } as unknown as D1Database;
    reportSignInMethod(env, broken, { ...seen[0]!, clientId: PLANNER });
    await flush();
    expect(sent).toEqual([['liveworkspace.app', 'AccountSignedIn', 'Email']]);
  });

  it('signs in and sends nothing with telemetry off, or with no key to send it with', async () => {
    env = { ...env, TELEMETRY_URL: '' } as Env;
    expect((await signIn(withEmail, null)).counted).toEqual([]);
    expect(waitingServerEvents()).toEqual([]);
    env = { ...env, TELEMETRY_URL: BASE, TELEMETRY_KEY_LIVEPLANNER: undefined } as Env;
    expect((await signIn(withEmail, null)).counted).toEqual([]);
  });

  it('does nothing where nothing is counted', async () => {
    const clientId = vi.fn(async () => null);
    await countNewAccount({ clientId }, { id: 'user_1' }, { path: '/callback/:id' });
    await countSignIn({ clientId }, { userId: 'user_1' }, { path: '/callback/:id' });
    expect(clientId).not.toHaveBeenCalled();
  });
});

it('reads the method from the route, Not Known for a way in the list doesn’t have', () => {
  expect(methodOfRoute({ path: '/sign-in/social', body: { provider: 'google' } })).toBe('Google');
  expect(methodOfRoute({ path: '/callback/:id', params: { id: 'apple' } })).toBe('Unknown');
  expect(methodOfRoute({ path: '/callback/:id' })).toBe('Unknown');
  expect(methodOfRoute({ path: '/anything' })).toBe('Unknown');
  expect(methodOfRoute(null)).toBeNull();
});

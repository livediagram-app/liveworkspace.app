// Your Devices on liveworkspace.app (liveworkspace/docs/specs/003-accounts/accounts.md "Where You're Signed In"), over a
// real Better Auth and its session cookie: the sessions listed and ended by id, however long ago the person signed in.
import { betterAuth } from 'better-auth';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { handleAccountApi } from '../account-api.ts';
import { authOptions } from '../auth-options.ts';
import type { Auth } from '../auth.ts';
import type { Env } from '../env.ts';
import { RESOURCES } from '../resources.ts';
import { addClient, testD1 } from '../test-d1.ts';

const BASE = 'https://liveworkspace.app';
const DAY = 24 * 60 * 60 * 1000;

let env: Env;
let auth: Auth;
let sql: ReturnType<typeof testD1>['sql'];
let codes: Map<string, string>;
let warn: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  const made = testD1();
  sql = made.sql;
  codes = new Map();
  vi.stubGlobal('fetch', async () => Response.json({ success: true }));
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  env = { ENVIRONMENT: 'production', BASE_URL: BASE, AUTH_DB: made.db } as unknown as Env;
  auth = betterAuth(
    authOptions(
      {
        baseUrl: BASE,
        secret: 'test-secret-that-is-at-least-32-characters',
        resources: RESOURCES.production,
        turnstileSecretKey: 'turnstile',
        adminToken: 'admin',
        google: null,
        sendCode: async (email, code) => void codes.set(email, code),
      },
      made.db,
    ),
  ) as unknown as Auth;
  addClient(sql, 'liveplanner', 'liveplanner.app');
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

type Device = { cookie: string; id: string; token: string };

async function signIn(email: string, userAgent: string): Promise<Device> {
  const post = (path: string, body: object) =>
    auth.handler(
      new Request(`${BASE}/api/auth${path}`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          origin: BASE,
          'user-agent': userAgent,
          'x-captcha-response': 'ok',
        },
        body: JSON.stringify(body),
      }),
    );
  await post('/email-otp/send-verification-otp', { email, type: 'sign-in' });
  const signedIn = await post('/sign-in/email-otp', { email, otp: codes.get(email) });
  expect(signedIn.status).toBe(200);
  const cookie = signedIn.headers
    .getSetCookie()
    .map((c) => c.split(';')[0])
    .join('; ');
  const { session } = (await auth.api.getSession({ headers: new Headers({ cookie }) }))!;
  // An app signed in from it, as its Worker holds it.
  sql
    .prepare(
      `INSERT INTO oauthRefreshToken (id, token, clientId, sessionId, userId, expiresAt, createdAt, scopes)
       VALUES (?, ?, 'liveplanner', ?, ?, '2099', '2026', 'openid')`,
    )
    .run(`r-${session.id}`, `rt-${session.id}`, session.id, session.userId);
  return { cookie, id: session.id, token: session.token };
}

// Signed in `days` ago, on every device the account has.
const signedInDaysAgo = (days: number) =>
  sql
    .prepare('UPDATE session SET createdAt = ?')
    .run(new Date(Date.now() - days * DAY).toISOString());

const call = (path: string, cookie: string | null, method = 'GET', origin = BASE) =>
  handleAccountApi(
    new Request(`${BASE}/api/account/sessions${path}`, {
      method,
      headers: {
        ...(cookie ? { cookie } : {}),
        ...(method === 'GET' ? {} : { origin }),
      },
    }),
    env,
    auth,
  );

const left = (table: 'session' | 'oauthRefreshToken', column: string) =>
  sql
    .prepare(`SELECT ${column} AS id FROM ${table}`)
    .all()
    .map((row) => (row as { id: string }).id)
    .sort();

const ada = 'ada@example.com';

describe('Your Devices over the session cookie', () => {
  it('lists the devices of someone who signed in more than a day ago, this one marked', async () => {
    const here = await signIn(ada, 'Firefox');
    const there = await signIn(ada, 'Safari');
    await signIn('grace@example.com', 'Chrome');
    signedInDaysAgo(2);
    // The cause (Work Tracker 2164): Better Auth's own list refuses a session older than its `freshAge`, a day.
    const own = await auth.handler(
      new Request(`${BASE}/api/auth/list-sessions`, { headers: { cookie: here.cookie } }),
    );
    expect(own.status).toBe(403);
    expect(((await own.json()) as { code: string }).code).toBe('SESSION_NOT_FRESH');

    const listed = await call('', here.cookie);
    expect(listed.status).toBe(200);
    expect(listed.headers.get('cache-control')).toBe('no-store');
    const text = await listed.text();
    const { sessions } = JSON.parse(text) as {
      sessions: { id: string; current: boolean; userAgent: string }[];
    };
    expect(Object.fromEntries(sessions.map((s) => [s.id, [s.current, s.userAgent]]))).toEqual({
      [here.id]: [true, 'Firefox'],
      [there.id]: [false, 'Safari'],
    });
    expect(text).not.toContain(here.token);
    expect(text).not.toContain(there.token);
    expect(warn).not.toHaveBeenCalled();
  });

  it('signs another device out by its id, with its apps, and leaves this one', async () => {
    const here = await signIn(ada, 'Firefox');
    const there = await signIn(ada, 'Safari');
    signedInDaysAgo(2);
    const ended = await call(`/${there.id}`, here.cookie, 'DELETE');
    expect(await ended.json()).toEqual({ id: there.id });
    expect(left('session', 'id')).toEqual([here.id]);
    expect(left('oauthRefreshToken', 'sessionId')).toEqual([here.id]);
    // The device signed out is signed out here too.
    expect((await call('', there.cookie)).status).toBe(401);
  });

  it('signs every other device out, with their apps', async () => {
    const here = await signIn(ada, 'Firefox');
    await signIn(ada, 'Safari');
    await signIn(ada, 'Chrome');
    const grace = await signIn('grace@example.com', 'Chrome');
    signedInDaysAgo(2);
    const ended = await call('/revoke-others', here.cookie, 'POST');
    expect(await ended.json()).toEqual({ ended: 2 });
    expect(left('session', 'id')).toEqual([here.id, grace.id].sort());
    expect(left('oauthRefreshToken', 'sessionId')).toEqual([here.id, grace.id].sort());
  });

  it("answers 404 for a stranger's session, a session's token and a path it has not, ending nothing", async () => {
    const here = await signIn(ada, 'Firefox');
    const grace = await signIn('grace@example.com', 'Chrome');
    for (const [path, method] of [
      [`/${grace.id}`, 'DELETE'],
      [`/${here.token}`, 'DELETE'],
      ['/nope', 'DELETE'],
      [`/${here.id}/more`, 'DELETE'],
      [`/${here.id}`, 'GET'],
      ['', 'POST'],
    ] as const) {
      expect((await call(path, here.cookie, method)).status, `${method} ${path}`).toBe(404);
    }
    expect(left('session', 'id')).toEqual([here.id, grace.id].sort());
    expect(left('oauthRefreshToken', 'sessionId')).toEqual([here.id, grace.id].sort());
  });

  it('refuses someone signed out, and a write from another site', async () => {
    const here = await signIn(ada, 'Firefox');
    const there = await signIn(ada, 'Safari');
    expect((await call('', null)).status).toBe(401);
    expect((await call(`/${there.id}`, null, 'DELETE')).status).toBe(401);
    expect((await call('/revoke-others', null, 'POST')).status).toBe(401);
    for (const [path, method] of [
      [`/${there.id}`, 'DELETE'],
      ['/revoke-others', 'POST'],
    ] as const) {
      expect((await call(path, here.cookie, method, 'https://evil.example')).status).toBe(403);
    }
    expect(left('session', 'id')).toHaveLength(2);
  });

  it('logs a refusal by its route, status and code, never an id, a token or the cookie', async () => {
    const here = await signIn(ada, 'Firefox');
    const grace = await signIn('grace@example.com', 'Chrome');
    await call(`/${grace.id}`, here.cookie, 'DELETE');
    await call('', null);
    expect(warn.mock.calls).toEqual([
      ['[own-sessions] refused', { door: 'cookie', route: 'end', status: 404, error: 'not_found' }],
      [
        '[own-sessions] refused',
        { door: 'cookie', route: 'list', status: 401, error: 'signed_out' },
      ],
    ]);
  });

  it('throws a session that could not be read on to the request guard, never reads it as signed out', async () => {
    const down = {
      api: {
        getSession: async () => {
          throw new Error('D1_ERROR: internal error');
        },
      },
    } as unknown as Auth;
    await expect(
      handleAccountApi(new Request(`${BASE}/api/account/sessions`), env, down),
    ).rejects.toThrow('D1_ERROR');
  });
});

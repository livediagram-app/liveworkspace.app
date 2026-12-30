// How a sign-in was made (liveworkspace/docs/specs/003-accounts/sign-in.md "Counting how people sign in"): a real Better
// Auth over an in-memory D1 with GitHub and Google stubbed, for a new and a returning account by each method, an app
// opened from a session already here, connecting a provider, and a failure at each point.
import { betterAuth } from 'better-auth';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DatabaseSync } from 'node:sqlite';
import { allAppOrigins, type Auth } from './auth.ts';
import { authOptions } from './auth-options.ts';
import { RESOURCES } from './resources.ts';
import {
  keepSignInNotes,
  methodOfRoute,
  noteSignIn,
  SIGN_IN_NOTE_TTL_MS,
  takeSignInMethod,
  waitingSignInNotes,
  type SignInNote,
} from './sign-in-method.ts';
import { testD1 } from './test-d1.ts';

const BASE = 'https://liveworkspace.app';
const DIAGRAM = 'livediagram-client';
const PLANNER = 'liveplanner-client';
const JSON_HEADERS = { 'content-type': 'application/json', origin: BASE };

let db: D1Database;
let sql: DatabaseSync;
let auth: Auth;
let codes: Map<string, string>;
let onSession: (session: { id: string }, how: SignInNote) => void;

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
  onSession = (session, how) => noteSignIn(session.id, how);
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
        secret: 'test-secret-that-is-at-least-32-characters',
        resources: RESOURCES.production,
        turnstileSecretKey: 'turnstile',
        adminToken: 'admin',
        google: { clientId: 'google-id', clientSecret: 'google-secret' },
        github: { clientId: 'github-id', clientSecret: 'github-secret' },
        appOrigins: allAppOrigins('production'),
        sendCode: async (email, code) => void codes.set(email, code),
        onSession: (session, how) => onSession(session, how),
      },
      db,
    ),
  ) as unknown as Auth;
});

afterEach(async () => {
  await flush();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const cookiesOf = (response: Response) =>
  response.headers
    .getSetCookie()
    .map((c) => c.split(';')[0]!)
    .join('; ');

// What index.ts does after the response.
async function flush(database = db) {
  const kept: Promise<unknown>[] = [];
  keepSignInNotes(database, { waitUntil: (p) => void kept.push(p) });
  await Promise.all(kept);
}

async function withEmail() {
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
      body: JSON.stringify({ email, otp: codes.get(email) }),
    }),
  );
}

// Better Auth's own start and callback, `route` being the sign-in page's or Settings' (link-social).
async function withProvider(provider: string, route = 'sign-in/social', cookie = '') {
  const started = await auth.handler(
    new Request(`${BASE}/api/auth/${route}`, {
      method: 'POST',
      headers: { ...JSON_HEADERS, cookie },
      body: JSON.stringify({ provider, callbackURL: '/x', errorCallbackURL: '/x' }),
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
  ['Google', () => withProvider('google')],
  ['GitHub', () => withProvider('github')],
] as const;

const newestSession = () =>
  sql.prepare('SELECT id, userId FROM session ORDER BY rowid DESC LIMIT 1').get() as {
    id: string;
    userId: string;
  };
const notes = () =>
  sql.prepare("SELECT value FROM verification WHERE identifier LIKE 'sign-in-method:%'").all();

// The session made for a sign-in that started at an app's authorize request, noted against that app's client.
async function arrive(way: () => Promise<Response>, clientId: string | null = DIAGRAM) {
  onSession = (session, how) => noteSignIn(session.id, { ...how, clientId });
  const response = await way();
  expect(response.ok || response.status === 302).toBe(true);
  expect(cookiesOf(response)).toContain('session_token');
  await flush();
  const { id, userId } = newestSession();
  return { sessionId: id, userId };
}

describe('how a sign-in was made', () => {
  it.each(WAYS)('is %s, for a new account and for a returning one', async (method, way) => {
    const first = await arrive(way);
    expect(await takeSignInMethod(db, { ...first, clientId: DIAGRAM })).toBe(method);
    const second = await arrive(way);
    expect(second.sessionId).not.toBe(first.sessionId);
    expect(second.userId).toBe(first.userId);
    expect(await takeSignInMethod(db, { ...second, clientId: DIAGRAM })).toBe(method);
  });

  it('is the method used, not another one the account has connected', async () => {
    await arrive(() => withProvider('google'));
    await arrive(() => withProvider('github'));
    const byEmail = await arrive(withEmail);
    expect(sql.prepare('SELECT providerId FROM account ORDER BY providerId').all()).toEqual([
      { providerId: 'github' },
      { providerId: 'google' },
    ]);
    expect(await takeSignInMethod(db, { ...byEmail, clientId: DIAGRAM })).toBe('Email');
  });

  it('is Already Signed In for another app, and for the same app again', async () => {
    const session = await arrive(withEmail);
    expect(await takeSignInMethod(db, { ...session, clientId: PLANNER })).toBe('AlreadySignedIn');
    // Opening another app first takes nothing from the one signed in to.
    expect(await takeSignInMethod(db, { ...session, clientId: DIAGRAM })).toBe('Email');
    expect(await takeSignInMethod(db, { ...session, clientId: DIAGRAM })).toBe('AlreadySignedIn');
  });

  it('is Already Signed In for every app after signing in on liveworkspace.app itself', async () => {
    const session = await arrive(withEmail, null);
    expect(await takeSignInMethod(db, { ...session, clientId: DIAGRAM })).toBe('AlreadySignedIn');
  });

  it('is Already Signed In once the note has had its hour, and once it is swept', async () => {
    const session = await arrive(withEmail);
    const later = Date.now() + SIGN_IN_NOTE_TTL_MS + 60_000;
    const read = () => takeSignInMethod(db, { ...session, clientId: DIAGRAM }, later);
    expect(await read()).toBe('AlreadySignedIn');
    sql.exec('DELETE FROM verification');
    expect(await read()).toBe('AlreadySignedIn');
  });

  it('counts the method once when two arrive together', async () => {
    const session = await arrive(withEmail);
    const both = [0, 1].map(() => takeSignInMethod(db, { ...session, clientId: DIAGRAM }));
    expect((await Promise.all(both)).sort()).toEqual(['AlreadySignedIn', 'Email']);
  });

  it('takes no note of connecting a provider in Settings', async () => {
    const signedIn = await withEmail();
    await flush();
    const before = notes();
    await withProvider('github', 'link-social', cookiesOf(signedIn));
    expect(
      sql.prepare("SELECT 1 AS n FROM account WHERE providerId = 'github'").all(),
    ).toHaveLength(1);
    expect(waitingSignInNotes()).toEqual([]);
    expect(notes()).toEqual(before);
  });

  it('keeps only the method and the app, for an hour', async () => {
    const session = await arrive(() => withProvider('github'));
    const row = sql
      .prepare("SELECT * FROM verification WHERE identifier LIKE 'sign-in-method:%'")
      .get() as Record<string, string>;
    expect(row.value).toBe(`GitHub ${DIAGRAM}`);
    expect(Date.parse(row.expiresAt!) - Date.parse(row.createdAt!)).toBe(SIGN_IN_NOTE_TTL_MS);
    expect(JSON.stringify(row)).not.toMatch(/ada|1001/i);
    expect(JSON.stringify(row)).not.toContain(session.userId);
  });
});

describe('when counting fails', () => {
  const broken = {
    prepare: () => {
      throw new Error('ada@example.com user_1');
    },
    batch: () => {
      throw new Error('ada@example.com user_1');
    },
  } as unknown as D1Database;

  it.each(WAYS)('signs in with %s all the same when the note can’t be taken', async (_, way) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    onSession = () => {
      throw new Error('ada@example.com user_1');
    };
    const response = await way();
    expect(cookiesOf(response)).toContain('session_token');
    expect(warn).toHaveBeenCalledWith('[sign-in-method] not noted');
    expect(JSON.stringify(warn.mock.calls)).not.toMatch(/ada|user_1/);
  });

  it('is Not Known when the note couldn’t be written, read or spent, and names nobody', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await withEmail();
    await flush(broken);
    expect(notes()).toEqual([]);
    const { id: sessionId, userId } = newestSession();
    const asked = { sessionId, userId, clientId: DIAGRAM };
    expect(await takeSignInMethod(db, asked)).toBe('Unknown');
    expect(await takeSignInMethod(broken, asked)).toBe('Unknown');
    expect(JSON.stringify(warn.mock.calls)).not.toMatch(/ada|user_1/);
  });

  it('never throws when the write can’t be kept alive', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    noteSignIn('sess_1', { method: 'Email', clientId: null });
    const waitUntil = () => {
      throw new Error('gone');
    };
    expect(() => keepSignInNotes(db, { waitUntil })).not.toThrow();
  });

  it('is Not Known for a session that isn’t this account’s', async () => {
    const { sessionId } = await arrive(withEmail);
    expect(await takeSignInMethod(db, { sessionId, userId: 'user_b', clientId: DIAGRAM })).toBe(
      'Unknown',
    );
  });
});

it('reads the method from the route that made the session, and nothing else', () => {
  expect(methodOfRoute({ path: '/sign-in/social', body: { provider: 'google' } })).toBe('Google');
  expect(methodOfRoute({ path: '/callback/:id', params: { id: 'apple' } })).toBe('Unknown');
  expect(methodOfRoute({ path: '/anything' })).toBe('Unknown');
  expect(methodOfRoute(null)).toBe('Unknown');
});

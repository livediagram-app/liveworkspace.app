// Continue with GitHub (liveworkspace/docs/specs/003-accounts/sign-in.md "Continue with GitHub"): a real Better Auth over
// an in-memory D1, GitHub's token endpoint and API stubbed. Signing up, signing in to the account of the same verified
// address, every address GitHub hasn't verified refused, a cancel, connecting from Settings (on liveworkspace.app and
// over an app's bearer), and Google's picture left alone.
import { betterAuth } from 'better-auth';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DatabaseSync } from 'node:sqlite';
import { allAppOrigins, type Auth } from './auth.ts';
import { authOptions } from './auth-options.ts';
import type { Env } from './env.ts';
import { githubNames, githubUserInfo, verifiedPrimaryEmail } from './github-sign-in.ts';
import { linkHop, readLinkTicket, signLinkTicket, startLink } from './link-social.ts';
import { RESOURCES } from './resources.ts';
import { testD1 } from './test-d1.ts';

const BASE = 'https://liveworkspace.app';
const SECRET = 'test-secret-that-is-at-least-32-characters';
const PICTURE = 'https://lh3.googleusercontent.com/a/ada';

type Email = { email: string; primary: boolean; verified: boolean; visibility?: string | null };

let env: Env;
let auth: Auth;
let sql: DatabaseSync;
let codes: Map<string, string>;
// What GitHub answers for the account that signs in.
let github: {
  id: number;
  login: string;
  name: string | null;
  email: string | null;
  emails: Email[] | 'fail';
  token: 'ok' | 'refused';
};
let asked: { url: string; auth: string | null; body?: string }[];

beforeEach(() => {
  const made = testD1();
  sql = made.sql;
  codes = new Map();
  asked = [];
  github = {
    id: 1001,
    login: 'ada-l',
    name: 'Ada King Lovelace',
    email: null,
    emails: [
      { email: 'ada.old@example.com', primary: false, verified: true },
      { email: 'Ada@Example.com', primary: true, verified: true, visibility: 'private' },
    ],
    token: 'ok',
  };
  vi.stubGlobal('fetch', async (input: string | URL | Request, init?: RequestInit) => {
    const request = new Request(input, init);
    const url = request.url;
    asked.push({
      url,
      auth: request.headers.get('authorization'),
      body: request.method === 'POST' ? await request.clone().text() : undefined,
    });
    if (url === 'https://github.com/login/oauth/access_token') {
      return github.token === 'ok'
        ? Response.json({ access_token: 'gh-access', token_type: 'bearer', scope: 'user:email' })
        : Response.json({ error: 'bad_verification_code' });
    }
    if (url === 'https://api.github.com/user') {
      return Response.json({
        id: github.id,
        login: github.login,
        name: github.name,
        email: github.email,
        avatar_url: 'https://avatars.githubusercontent.com/u/1001',
      });
    }
    if (url === 'https://api.github.com/user/emails') {
      return github.emails === 'fail'
        ? Response.json({ message: 'Not Found' }, { status: 404 })
        : Response.json(github.emails);
    }
    // Turnstile always passes.
    return Response.json({ success: true });
  });
  env = {
    ENVIRONMENT: 'production',
    BASE_URL: BASE,
    BETTER_AUTH_SECRET: SECRET,
    GITHUB_CLIENT_ID: 'github-id',
    GITHUB_CLIENT_SECRET: 'github-secret',
    AUTH_DB: made.db,
  } as unknown as Env;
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
        storePicture: async (userId, picture) => {
          sql.prepare('UPDATE "user" SET image = ? WHERE id = ?').run(String(picture), userId);
        },
      },
      made.db,
    ),
  ) as unknown as Auth;
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const JSON_HEADERS = { 'content-type': 'application/json', origin: BASE };

const cookiesOf = (response: Response) =>
  response.headers
    .getSetCookie()
    .map((c) => c.split(';')[0]!)
    .join('; ');

async function signInWithCode(email = 'ada@example.com') {
  await auth.handler(
    new Request(`${BASE}/api/auth/email-otp/send-verification-otp`, {
      method: 'POST',
      headers: { ...JSON_HEADERS, 'x-captcha-response': 'ok' },
      body: JSON.stringify({ email, type: 'sign-in' }),
    }),
  );
  const response = await auth.handler(
    new Request(`${BASE}/api/auth/sign-in/email-otp`, {
      method: 'POST',
      headers: JSON_HEADERS,
      body: JSON.stringify({ email, otp: codes.get(email) }),
    }),
  );
  expect(response.status).toBe(200);
  const row = sql
    .prepare(
      'SELECT s.id AS sessionId, s.userId FROM session s JOIN "user" u ON u.id = s.userId WHERE u.email = ?',
    )
    .get(email) as { sessionId: string; userId: string };
  return { ...row, cookie: cookiesOf(response) };
}

// The sign-in page's Continue with GitHub: Better Auth's /sign-in/social, then GitHub's answer to its callback.
async function continueWithGitHub(
  answer: { code: string } | { error: string } = { code: 'gh-code' },
  page = '/sign-in',
) {
  const started = await auth.handler(
    new Request(`${BASE}/api/auth/sign-in/social`, {
      method: 'POST',
      headers: JSON_HEADERS,
      body: JSON.stringify({ provider: 'github', callbackURL: page, errorCallbackURL: page }),
    }),
  );
  expect(started.status).toBe(200);
  const to = new URL(((await started.json()) as { url: string }).url);
  const query = new URLSearchParams({ state: to.searchParams.get('state')!, ...answer });
  const back = await auth.handler(
    new Request(`${BASE}/api/auth/callback/github?${query}`, {
      headers: { cookie: cookiesOf(started) },
    }),
  );
  return { to, back, location: new URL(back.headers.get('location') ?? '/', BASE) };
}

const users = () => sql.prepare('SELECT id, email, emailVerified FROM "user" ORDER BY email').all();
const githubLinks = () =>
  sql.prepare("SELECT accountId, userId FROM account WHERE providerId = 'github'").all();

describe('Continue with GitHub', () => {
  it('asks GitHub for the addresses alone, and comes back to this Worker’s own callback', async () => {
    const { to } = await continueWithGitHub();
    expect(`${to.origin}${to.pathname}`).toBe('https://github.com/login/oauth/authorize');
    expect(to.searchParams.get('client_id')).toBe('github-id');
    expect(to.searchParams.get('scope')).toBe('user:email');
    expect(to.searchParams.get('redirect_uri')).toBe(`${BASE}/api/auth/callback/github`);
  });

  it('makes a new account with GitHub’s verified primary address and its names, and no picture', async () => {
    const { back, location } = await continueWithGitHub({ code: 'gh-code' }, '/sign-up');
    expect(back.status).toBe(302);
    expect(location.pathname).toBe('/sign-up');
    expect(location.searchParams.get('error')).toBeNull();
    expect(cookiesOf(back)).toContain('session_token');
    const made = sql
      .prepare('SELECT email, emailVerified, name, givenName, familyName, image FROM "user"')
      .all();
    expect(made).toEqual([
      {
        email: 'ada@example.com',
        emailVerified: 1,
        name: 'Ada King Lovelace',
        givenName: 'Ada King',
        familyName: 'Lovelace',
        image: null,
      },
    ]);
    expect(githubLinks()).toEqual([{ accountId: '1001', userId: expect.any(String) }]);
    // The token went to GitHub's API only, as a bearer.
    const api = asked.filter((a) => a.url.startsWith('https://api.github.com/'));
    expect(api.map((a) => [a.url, a.auth])).toEqual([
      ['https://api.github.com/user', 'Bearer gh-access'],
      ['https://api.github.com/user/emails', 'Bearer gh-access'],
    ]);
  });

  it('signs in to the account of the same verified address, making no second one', async () => {
    const ada = await signInWithCode();
    const { back } = await continueWithGitHub();
    expect(back.status).toBe(302);
    expect(cookiesOf(back)).toContain('session_token');
    expect(users()).toEqual([{ id: ada.userId, email: 'ada@example.com', emailVerified: 1 }]);
    expect(githubLinks()).toEqual([{ accountId: '1001', userId: ada.userId }]);
    // Again, and it is the same account through the same link.
    await continueWithGitHub();
    expect(users()).toHaveLength(1);
    expect(githubLinks()).toHaveLength(1);
  });

  it('leaves a Google picture and its switch as they were', async () => {
    const ada = await signInWithCode();
    sql.prepare('UPDATE "user" SET image = ? WHERE id = ?').run(PICTURE, ada.userId);
    sql
      .prepare(
        `INSERT INTO profile (owner_id, show_picture, created_at, updated_at) VALUES (?, 0, 1, 1)`,
      )
      .run(ada.userId);
    await continueWithGitHub();
    expect(sql.prepare('SELECT image FROM "user"').get()).toEqual({ image: PICTURE });
    expect(sql.prepare('SELECT show_picture FROM profile').get()).toEqual({ show_picture: 0 });
  });

  it.each([
    [
      'a primary address GitHub hasn’t verified',
      [{ email: 'ada@example.com', primary: true, verified: false }],
    ],
    [
      'a verified address that isn’t the primary',
      [
        { email: 'ada@example.com', primary: false, verified: true },
        { email: 'mallory@example.com', primary: true, verified: false },
      ],
    ],
    ['no addresses at all', []],
    ['a list GitHub wouldn’t give', 'fail' as const],
  ])('refuses %s as email_not_found, reaching and making no account', async (_, emails) => {
    const ada = await signInWithCode();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    github.emails = emails;
    // The profile's public address is never trusted on its own.
    github.email = 'ada@example.com';
    const { back, location } = await continueWithGitHub();
    expect(back.status).toBe(302);
    expect(`${location.pathname}?${location.searchParams}`).toBe('/sign-in?error=email_not_found');
    expect(cookiesOf(back)).not.toContain('session_token');
    expect(users()).toEqual([{ id: ada.userId, email: 'ada@example.com', emailVerified: 1 }]);
    expect(githubLinks()).toEqual([]);
  });

  it('makes no account for an unverified address nobody has yet', async () => {
    github.emails = [{ email: 'new@example.com', primary: true, verified: false }];
    const { location } = await continueWithGitHub({ code: 'gh-code' }, '/sign-up');
    expect(location.searchParams.get('error')).toBe('email_not_found');
    expect(users()).toEqual([]);
  });

  it('comes back with access_denied when the person cancels at GitHub, and with invalid_code for a stale code', async () => {
    const cancelled = await continueWithGitHub({ error: 'access_denied' });
    expect(cancelled.location.pathname).toBe('/sign-in');
    expect(cancelled.location.searchParams.get('error')).toBe('access_denied');
    github.token = 'refused';
    const stale = await continueWithGitHub();
    expect(stale.location.searchParams.get('error')).toBe('invalid_code');
    expect(users()).toEqual([]);
  });

  it('never signs in through another account’s GitHub address: a different address is an account of its own', async () => {
    const ada = await signInWithCode();
    github.emails = [{ email: 'ada.personal@example.com', primary: true, verified: true }];
    await continueWithGitHub();
    expect(githubLinks()).toEqual([
      { accountId: '1001', userId: expect.not.stringMatching(ada.userId) },
    ]);
    expect(users()).toHaveLength(2);
  });
});

describe('connecting GitHub in Settings', () => {
  const SETTINGS = `${BASE}/explorer?settings=profile&method=github`;

  // liveworkspace.app's own Settings: Better Auth's /link-social with the session cookie.
  async function link(cookie: string) {
    const res = await auth.handler(
      new Request(`${BASE}/api/auth/link-social`, {
        method: 'POST',
        headers: { ...JSON_HEADERS, cookie },
        body: JSON.stringify({
          provider: 'github',
          callbackURL: SETTINGS,
          errorCallbackURL: SETTINGS,
        }),
      }),
    );
    expect(res.status).toBe(200);
    const to = new URL(((await res.json()) as { url: string }).url);
    return auth.handler(
      new Request(
        `${BASE}/api/auth/callback/github?state=${to.searchParams.get('state')}&code=gh`,
        {
          headers: { cookie: [cookie, cookiesOf(res)].join('; ') },
        },
      ),
    );
  }

  it('links the GitHub account of the same verified address, back to Settings', async () => {
    const ada = await signInWithCode();
    const back = await link(ada.cookie);
    expect(back.headers.get('location')).toBe(SETTINGS);
    expect(githubLinks()).toEqual([{ accountId: '1001', userId: ada.userId }]);
  });

  it('refuses another address, and one GitHub hasn’t verified, back to Settings with the reason', async () => {
    const ada = await signInWithCode();
    github.emails = [{ email: 'ada.personal@example.com', primary: true, verified: true }];
    expect(
      new URL((await link(ada.cookie)).headers.get('location')!).searchParams.get('error'),
    ).toBe('email_does_not_match');
    github.emails = [{ email: 'ada@example.com', primary: true, verified: false }];
    expect(
      new URL((await link(ada.cookie)).headers.get('location')!).searchParams.get('error'),
    ).toBe('unable_to_link_account');
    expect(githubLinks()).toEqual([]);
  });

  it('refuses a GitHub account that already signs in to another account', async () => {
    await continueWithGitHub();
    const bea = await signInWithCode('bea@example.com');
    github.emails = [{ email: 'bea@example.com', primary: true, verified: true }];
    const location = new URL((await link(bea.cookie)).headers.get('location')!);
    expect(location.searchParams.get('error')).toBe('account_already_linked_to_different_user');
  });

  it('from an app, over the bearer: the hop goes on to GitHub, and GitHub comes back to the app', async () => {
    const ada = await signInWithCode();
    const back = 'https://livediagram.app/d/1?settings=account%3Aaccount&method=github';
    const started = await startLink(
      'github',
      new Request(`${BASE}/api/account/sign-in-methods/github`, {
        method: 'POST',
        body: JSON.stringify({ callbackURL: back }),
      }),
      env,
      ada.userId,
      ada.sessionId,
    );
    const { url } = (await started.json()) as { url: string };
    expect(new URL(url).pathname).toBe('/api/auth/link-github');
    const hop = await linkHop('github', new Request(url), env, auth);
    expect(hop.status).toBe(302);
    const to = new URL(hop.headers.get('location')!);
    expect(`${to.origin}${to.pathname}`).toBe('https://github.com/login/oauth/authorize');
    expect(hop.headers.getSetCookie().join(';')).not.toContain('session_token');
    const answered = await auth.handler(
      new Request(
        `${BASE}/api/auth/callback/github?state=${to.searchParams.get('state')}&code=gh`,
        {
          headers: { cookie: cookiesOf(hop) },
        },
      ),
    );
    expect(answered.headers.get('location')).toBe(back);
    expect(githubLinks()).toEqual([{ accountId: '1001', userId: ada.userId }]);
  });

  it('takes no Google ticket at GitHub’s hop, nor a GitHub one at Google’s', async () => {
    const ticket = {
      u: 'user_a',
      s: 's1',
      c: `${BASE}/explorer`,
      e: Math.floor(Date.now() / 1000) + 60,
    };
    const forGoogle = await signLinkTicket(ticket, SECRET, 'google');
    const forGitHub = await signLinkTicket(ticket, SECRET, 'github');
    expect(await readLinkTicket(forGoogle, SECRET, Date.now(), 'github')).toBeNull();
    expect(await readLinkTicket(forGitHub, SECRET, Date.now(), 'google')).toBeNull();
    expect(await readLinkTicket(forGitHub, SECRET, Date.now(), 'github')).toEqual(ticket);
    const hop = await linkHop(
      'github',
      new Request(`${BASE}/api/auth/link-github?ticket=${encodeURIComponent(forGoogle)}`),
      env,
      auth,
    );
    expect(hop.status).toBe(400);
  });
});

describe('reading GitHub', () => {
  it('trusts only the primary address, and only when verified', () => {
    expect(
      verifiedPrimaryEmail([
        { email: 'a@x.io', primary: false, verified: true },
        { email: ' B@X.io ', primary: true, verified: true },
      ]),
    ).toBe('b@x.io');
    for (const odd of [
      null,
      'list',
      [],
      [{ email: 'a@x.io', primary: true, verified: false }],
      [{ email: 'a@x.io', primary: true, verified: 'true' }],
      [{ email: 42, primary: true, verified: true }],
      [{ email: 'not-an-address', primary: true, verified: true }],
      [null],
    ]) {
      expect(verifiedPrimaryEmail(odd)).toBeNull();
    }
  });

  it('splits the display name at its last word, and falls back on the login', () => {
    expect(githubNames('  Ada   King  Lovelace ', 'ada')).toEqual({
      givenName: 'Ada King',
      familyName: 'Lovelace',
      name: 'Ada King Lovelace',
    });
    expect(githubNames('Ada', 'ada')).toEqual({ givenName: 'Ada', familyName: '', name: 'Ada' });
    expect(githubNames(null, 'ada-l')).toEqual({
      givenName: 'ada-l',
      familyName: '',
      name: 'ada-l',
    });
    expect(githubNames(undefined, undefined)).toEqual({ givenName: '', familyName: '', name: '' });
  });

  it('answers nothing without a token, or when GitHub won’t say who it is', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(await githubUserInfo({})).toBeNull();
    vi.stubGlobal('fetch', async () =>
      Response.json({ message: 'Bad credentials' }, { status: 401 }),
    );
    expect(await githubUserInfo({ accessToken: 'x' })).toBeNull();
    vi.stubGlobal('fetch', async () => Response.json({ login: 'no-id' }));
    expect(await githubUserInfo({ accessToken: 'x' })).toBeNull();
  });
});

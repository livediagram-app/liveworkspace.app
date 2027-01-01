import { betterAuth } from 'better-auth';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { authOptions } from './auth-options.ts';
import type { Auth } from './auth.ts';
import type { Env } from './env.ts';
import { guestToExplorer, guestToExplorerProof } from './guest-explorer.ts';
import { GUEST_PROOF_COOKIE, GUEST_PROOF_MAX_AGE_SECONDS } from './guest-proof.ts';
import { GUEST_COOKIE, GUEST_NEW_COOKIE, guestHandoff, guestRenewal } from './guests.ts';
import { RESOURCES } from './resources.ts';
import { testD1 } from './test-d1.ts';
import { workspaceToken } from './workspace-token.ts';

// accounts.md "Opening the Explorer without the cookie", driven as a browser drives it: a cookie jar for
// liveworkspace.app, the app's page posting its token, and each redirect followed.

const BASE = 'https://www.liveworkspace.app';
const SECRET = 'test-secret-that-is-at-least-32-characters';
const APP = 'https://www.liveplanner.app';
const OTHER = 'https://www.livediagram.app';
const DAY_MS = 24 * 60 * 60 * 1000;
const clientOf = (origin: string) => ({
  client_id: `client-${origin}`,
  redirect_uri: `${origin}/auth/guest`,
  resource: `${origin}/api`,
});

let env: Env;
let auth: Auth;
let codes: Map<string, string>;
let jar: Map<string, string>;

beforeEach(() => {
  const { db, sql } = testD1();
  const now = new Date().toISOString();
  for (const origin of [APP, OTHER]) {
    const client = clientOf(origin);
    sql
      .prepare(
        'INSERT INTO oauthClient (id, clientId, redirectUris, disabled, createdAt, updatedAt) VALUES (?, ?, ?, 0, ?, ?)',
      )
      .run(origin, client.client_id, JSON.stringify([client.redirect_uri]), now, now);
    sql
      .prepare(
        'INSERT INTO oauthResource (id, identifier, name, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?)',
      )
      .run(origin, client.resource, client.resource, now, now);
    sql
      .prepare(
        'INSERT INTO oauthClientResource (id, clientId, resourceId, createdAt) VALUES (?, ?, ?, ?)',
      )
      .run(origin, client.client_id, client.resource, now);
  }
  codes = new Map();
  jar = new Map();
  vi.stubGlobal('fetch', async () => Response.json({ success: true }));
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  env = {
    ENVIRONMENT: 'production',
    BASE_URL: BASE,
    BETTER_AUTH_SECRET: SECRET,
    AUTH_DB: db,
    GUEST_LIMITER: { limit: async () => ({ success: true }) },
  } as unknown as Env;
  auth = betterAuth(
    authOptions(
      {
        baseUrl: BASE,
        secret: SECRET,
        resources: RESOURCES.production,
        turnstileSecretKey: 'turnstile',
        adminToken: 'admin',
        google: null,
        sendCode: async (email, code) => void codes.set(email, code),
      },
      db,
    ),
  ) as unknown as Auth;
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const claimsOf = (token: string) =>
  JSON.parse(Buffer.from(token.split('.')[1]!, 'base64url').toString('utf8')) as Record<
    string,
    unknown
  >;

// The browser's side: keeps what is set, sends what it holds.
function keep(response: Response): Response {
  for (const cookie of response.headers.getSetCookie()) {
    const pair = cookie.split(';')[0]!;
    const name = pair.slice(0, pair.indexOf('='));
    if (/Max-Age=0\b/.test(cookie)) jar.delete(name);
    else jar.set(name, pair.slice(name.length + 1));
  }
  return response;
}
const get = (url: string) =>
  new Request(new URL(url, BASE), {
    headers: { cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; ') },
  });

const forgotten = () => jar.delete(GUEST_COOKIE) && jar.delete(GUEST_NEW_COOKIE);

/** The form an app's page sends: cross-site, so without liveworkspace.app's Lax cookies. */
const post = (path: string, query: Record<string, string>, token: string, origin?: string) =>
  new Request(`${BASE}/api/auth${path}?${new URLSearchParams(query)}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/x-www-form-urlencoded',
      ...(origin ? { origin } : {}),
    },
    body: new URLSearchParams({ guest_token: token }).toString(),
  });

/** Opening the Explorer from `app`, which holds `token`: where it ends, every hop's address along the way. */
async function prove(token: string, app = APP, origin: string | undefined = app) {
  const posted = keep(
    await guestToExplorerProof(post('/guest/explorer', clientOf(app), token, origin), env, auth),
  );
  expect(posted.status).toBe(303);
  const next = posted.headers.get('location')!;
  const back = keep(await guestToExplorer(get(next), env, auth));
  expect(back.status).toBe(302);
  for (const hop of [posted, back]) {
    expect(hop.headers.get('cache-control')).toBe('no-store');
    expect(hop.headers.get('referrer-policy')).toBe('no-referrer');
  }
  return { location: back.headers.get('location')!, hops: [next, back.headers.get('location')!] };
}

/** An app's hand-off, renewing `token` when it holds one. */
async function handoff(token?: string, app = APP): Promise<string> {
  const query = { ...clientOf(app), state: 's1' };
  const url = token
    ? keep(await guestRenewal(post('/guest', query, token, app), env, auth)).headers.get(
        'location',
      )!
    : `${BASE}/api/auth/guest?${new URLSearchParams(query)}`;
  const done = keep(await guestHandoff(get(url), env, auth));
  return new URLSearchParams(done.headers.get('location')!.split('#')[1]).get('guest_token')!;
}

/** What the Explorer's own ask answers. */
async function explorer(known = false) {
  const url = `${BASE}/api/auth/workspace-token${known ? '?known=1' : ''}`;
  return (await keep(await workspaceToken(get(url), env, auth)).json()) as {
    sub?: string;
    kind?: string;
    guest?: null;
  };
}

async function sign(payload: Record<string, unknown>) {
  const now = Math.floor(Date.now() / 1000);
  const body = {
    payload: {
      iss: `${BASE}/api/auth`,
      aud: `${APP}/api`,
      kind: 'guest',
      iat: now,
      exp: now + 3600,
      ...payload,
    },
  };
  return (await auth.api.signJWT({ body })).token;
}

async function signIn() {
  const json = { 'content-type': 'application/json', origin: BASE };
  const email = 'ada@example.com';
  await auth.handler(
    new Request(`${BASE}/api/auth/email-otp/send-verification-otp`, {
      method: 'POST',
      headers: { ...json, 'x-captcha-response': 'ok' },
      body: JSON.stringify({ email, type: 'sign-in' }),
    }),
  );
  keep(
    await auth.handler(
      new Request(`${BASE}/api/auth/sign-in/email-otp`, {
        method: 'POST',
        headers: json,
        body: JSON.stringify({ email, otp: codes.get(email) }),
      }),
    ),
  );
}

const GUEST_B = 'guest_00000000-0000-4000-8000-00000000000b';

describe('opening the Explorer from an app with the cookie gone', () => {
  it('finds the guest the app proves, and the renewal after keeps them', async () => {
    const held = await handoff();
    const guest = claimsOf(held).sub;
    forgotten();
    expect(await explorer(true)).toEqual({ guest: null });
    expect(jar.size).toBe(0);

    const { location, hops } = await prove(held);
    expect(location).toBe('/explorer?from=liveplanner');
    // Nothing that names or proves the guest is in an address.
    for (const hop of hops) {
      expect(hop).not.toContain(String(guest));
      expect(hop).not.toContain(held.split('.')[2]);
      expect(hop).not.toContain('guest_token');
    }
    expect(jar.has(GUEST_PROOF_COOKIE)).toBe(false);
    expect(await explorer()).toMatchObject({ kind: 'guest', sub: guest });
    expect(claimsOf(await handoff(held)).sub).toBe(guest);
  });

  it('makes nobody when the app has no guest, and the Explorer then makes a new one', async () => {
    expect((await prove('')).location).toBe('/explorer?from=liveplanner');
    expect(jar.size).toBe(0);
    const made = await explorer();
    expect(made.sub).toMatch(/^guest_/);
    // Known from here on: no app is asked again.
    expect((await explorer(true)).sub).toBe(made.sub);
  });

  it("keeps the cookie's guest when the app holds another", async () => {
    const mine = claimsOf(await handoff()).sub;
    await prove(await sign({ sub: GUEST_B }));
    expect((await explorer(true)).sub).toBe(mine);
    expect(claimsOf(await handoff(await sign({ sub: GUEST_B }))).sub).toBe(mine);
  });

  it('leaves someone signed in alone', async () => {
    await signIn();
    await prove(await sign({ sub: GUEST_B }));
    expect(jar.has(GUEST_COOKIE)).toBe(false);
    expect((await explorer(true)).kind).toBe('account');
  });
});

describe('a proof that is not one', () => {
  const refused = async (run: () => Promise<unknown>) => {
    await run();
    expect(jar.has(GUEST_COOKIE)).toBe(false);
    expect(await explorer(true)).toEqual({ guest: null });
  };

  it('is refused from another site, another app or no origin', async () => {
    const token = await sign({ sub: GUEST_B });
    for (const origin of ['https://evil.example', OTHER, 'null'])
      await refused(() => prove(token, APP, origin));
    const bare = await guestToExplorerProof(
      post('/guest/explorer', clientOf(APP), token),
      env,
      auth,
    );
    expect(bare.headers.getSetCookie()).toEqual([]);
  });

  it("is refused forged, lapsed, too old, an account's or another app's", async () => {
    const now = Math.floor(Date.now() / 1000);
    const good = await sign({ sub: GUEST_B });
    const [head, , mac] = good.split('.');
    const forged = Buffer.from(
      JSON.stringify({ ...claimsOf(good), sub: 'guest_00000000-0000-4000-8000-00000000000c' }),
    ).toString('base64url');
    for (const token of [
      `${head}.${forged}.${mac}`,
      await sign({ sub: GUEST_B, iat: now - 7200, exp: now - 3600 }),
      await sign({ sub: GUEST_B, oiat: now - GUEST_PROOF_MAX_AGE_SECONDS - 60 }),
      await sign({ sub: 'user_ada', kind: undefined }),
      await sign({ sub: GUEST_B, aud: `${OTHER}/api` }),
      'junk',
    ])
      await refused(() => prove(token));
  });

  it('is never read from a link', async () => {
    const token = await sign({ sub: GUEST_B });
    const query = new URLSearchParams({ ...clientOf(APP), guest_token: token });
    await refused(async () =>
      keep(await guestToExplorer(get(`${BASE}/api/auth/guest/explorer?${query}`), env, auth)),
    );
  });

  it('is checked again on the GET, and spent once', async () => {
    jar.set(GUEST_PROOF_COOKIE, await sign({ sub: GUEST_B, aud: `${OTHER}/api` }));
    const url = `${BASE}/api/auth/guest/explorer?${new URLSearchParams(clientOf(APP))}`;
    await refused(async () => keep(await guestToExplorer(get(url), env, auth)));
    expect(jar.has(GUEST_PROOF_COOKIE)).toBe(false);

    await prove(await sign({ sub: GUEST_B }));
    forgotten();
    // The same address again, as a reload or a copied link: nothing is left to prove anyone.
    await refused(async () => keep(await guestToExplorer(get(url), env, auth)));
  });

  it('never goes anywhere but the Explorer, and refuses an unknown client or address', async () => {
    const at = (query: Record<string, string>) =>
      guestToExplorer(
        get(`${BASE}/api/auth/guest/explorer?${new URLSearchParams(query)}`),
        env,
        auth,
      );
    const extra = { return_to: 'https://evil.example', state: 'x' };
    expect((await at({ ...clientOf(APP), ...extra })).headers.get('location')).toBe(
      '/explorer?from=liveplanner',
    );
    for (const wrong of [
      { client_id: 'nobody' },
      { redirect_uri: 'https://evil.example/auth/guest' },
      { resource: `${OTHER}/api` },
    ]) {
      const query = { ...clientOf(APP), ...wrong };
      expect((await at(query)).status).toBe(400);
      const posted = post('/guest/explorer', query, await sign({ sub: GUEST_B }), APP);
      expect((await guestToExplorerProof(posted, env, auth)).status).toBe(400);
    }
  });

  it("names the site's own address when the request came to another origin", async () => {
    const asked = new Request(
      `${APP}/api/auth/guest/explorer?${new URLSearchParams(clientOf(APP))}`,
    );
    expect((await guestToExplorer(asked, env, auth)).headers.get('location')).toBe(
      `${BASE}/explorer?from=liveplanner`,
    );
  });

  it('still reaches the Explorer when the session cannot be read', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const posted = keep(
      await guestToExplorerProof(
        post('/guest/explorer', clientOf(APP), await sign({ sub: GUEST_B }), APP),
        env,
        auth,
      ),
    );
    jar.set('__Secure-better-auth.session_token', 'x.y');
    const broken = {
      ...auth,
      api: { ...auth.api, getSession: () => Promise.reject(new Error('down')) },
    } as unknown as Auth;
    const back = keep(await guestToExplorer(get(posted.headers.get('location')!), env, broken));
    expect(back.headers.get('location')).toBe('/explorer?from=liveplanner');
    expect(jar.has(GUEST_COOKIE)).toBe(false);
  });
});

describe('a guest the Explorer made knowing nobody', () => {
  it('never takes an app its own guest, and neither is swapped', async () => {
    const held = await handoff();
    const mine = claimsOf(held);
    forgotten();
    // The Explorer's address typed: no app to ask.
    const made = (await explorer()).sub;
    expect(made).not.toBe(mine.sub);

    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 31 * DAY_MS });
    const renewed = claimsOf(await handoff(held));
    expect(renewed.sub).toBe(mine.sub);
    // No cookie vouched for it, so its chain goes on rather than starting again.
    expect(renewed.oiat).toBe(mine.oiat);
    expect((await explorer(true)).sub).toBe(made);
    // An app with no guest of its own takes the cookie's, and the first app still keeps its own after that.
    expect(claimsOf(await handoff(undefined, OTHER)).sub).toBe(made);
    expect(claimsOf(await handoff(held)).sub).toBe(mine.sub);
  });

  it('gives way to no unproven token, and its mark is good for it alone', async () => {
    const made = (await explorer()).sub;
    expect(claimsOf(await handoff(await sign({ sub: GUEST_B, aud: `${OTHER}/api` }))).sub).toBe(
      made,
    );
    const mark = jar.get(GUEST_NEW_COOKIE)!;
    for (const value of ['', 'bm9wZQ', '%%']) {
      jar.set(GUEST_NEW_COOKIE, value);
      expect(claimsOf(await handoff(await sign({ sub: GUEST_B }))).sub).toBe(made);
    }
    forgotten();
    const other = claimsOf(await handoff()).sub;
    jar.set(GUEST_NEW_COOKIE, mark);
    expect(claimsOf(await handoff(await sign({ sub: GUEST_B }))).sub).toBe(other);
  });
});

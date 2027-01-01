import { betterAuth } from 'better-auth';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { authOptions } from './auth-options.ts';
import type { Auth } from './auth.ts';
import type { Env } from './env.ts';
import { GUEST_COOKIE, readGuestCookie, signGuestCookie } from './guests.ts';
import { RESOURCES } from './resources.ts';
import { testD1 } from './test-d1.ts';
import { WORKSPACE_TOKEN_TTL_SECONDS, workspaceToken } from './workspace-token.ts';

const BASE = 'https://liveworkspace.app';
const SECRET = 'test-secret-that-is-at-least-32-characters';

let env: Env;
let auth: Auth;
let codes: Map<string, string>;
let limited: boolean;

beforeEach(() => {
  const { db } = testD1();
  codes = new Map();
  limited = false;
  // Turnstile always passes.
  vi.stubGlobal('fetch', async () => Response.json({ success: true }));
  env = {
    ENVIRONMENT: 'production',
    BASE_URL: BASE,
    BETTER_AUTH_SECRET: SECRET,
    AUTH_DB: db,
    GUEST_LIMITER: { limit: async () => ({ success: !limited }) },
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
  vi.unstubAllGlobals();
});

const decode = (token: string) =>
  JSON.parse(Buffer.from(token.split('.')[1]!, 'base64url').toString('utf8')) as Record<
    string,
    unknown
  >;

function ask(headers: Record<string, string> = {}) {
  return workspaceToken(new Request(`${BASE}/api/auth/workspace-token`, { headers }), env, auth);
}

async function sessionCookie(): Promise<string> {
  const email = 'ada@example.com';
  const json = { 'content-type': 'application/json', origin: BASE };
  await auth.handler(
    new Request(`${BASE}/api/auth/email-otp/send-verification-otp`, {
      method: 'POST',
      headers: { ...json, 'x-captcha-response': 'ok' },
      body: JSON.stringify({ email, type: 'sign-in' }),
    }),
  );
  const response = await auth.handler(
    new Request(`${BASE}/api/auth/sign-in/email-otp`, {
      method: 'POST',
      headers: json,
      body: JSON.stringify({ email, otp: codes.get(email) }),
    }),
  );
  return response.headers
    .getSetCookie()
    .map((c) => c.split(';')[0])
    .join('; ');
}

describe("liveworkspace.app's own token", () => {
  it("gives a signed-in person a short access token for every app's API, with their teams", async () => {
    const cookie = await sessionCookie();
    const response = await ask({ cookie });
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    const body = (await response.json()) as { token: string; kind: string; sub: string };
    expect(body.kind).toBe('account');
    expect(body.sub).toMatch(/^user_/);
    const claims = decode(body.token);
    expect(claims).toMatchObject({
      iss: `${BASE}/api/auth`,
      aud: RESOURCES.production,
      sub: body.sub,
      email: 'ada@example.com',
      teams: [],
    });
    // The session it was minted for, as an app's access token names it.
    expect(claims.sid).toEqual(expect.any(String));
    expect(claims.kind).toBeUndefined();
    expect((claims.exp as number) - (claims.iat as number)).toBe(WORKSPACE_TOKEN_TTL_SECONDS);
  });

  it('gives anyone else a guest token, keeping the browser’s guest and setting its cookie', async () => {
    const guestId = 'guest_00000000-0000-4000-8000-000000000001';
    const response = await ask({
      cookie: `${GUEST_COOKIE}=${await signGuestCookie(guestId, SECRET)}`,
    });
    const body = (await response.json()) as { token: string; kind: string; sub: string };
    expect(body).toMatchObject({ kind: 'guest', sub: guestId });
    expect(decode(body.token)).toMatchObject({
      sub: guestId,
      kind: 'guest',
      aud: RESOURCES.production,
    });
    const set = response.headers.getSetCookie()[0]!;
    expect(set).toMatch(/HttpOnly/);
    expect(await readGuestCookie(set.split(';')[0]!.slice(GUEST_COOKIE.length + 1), SECRET)).toBe(
      guestId,
    );
  });

  it('makes a new guest for a first visit, limited per network', async () => {
    const body = (await (await ask()).json()) as { kind: string; sub: string };
    expect(body.kind).toBe('guest');
    expect(body.sub).toMatch(/^guest_[0-9a-f-]{36}$/);
    limited = true;
    expect((await ask()).status).toBe(429);
  });

  it('refuses a request from another site', async () => {
    expect((await ask({ 'sec-fetch-site': 'cross-site' })).status).toBe(403);
  });

  it('never makes someone a guest because their session could not be read', async () => {
    const cookie = await sessionCookie();
    vi.spyOn(auth.api, 'getSession').mockRejectedValueOnce(
      Object.assign(new Error('Failed to get session'), { statusCode: 500 }),
    );
    await expect(ask({ cookie })).rejects.toThrow('Failed to get session');

    // Ended while it was being read: signed out, so a guest.
    vi.spyOn(auth.api, 'getSession').mockRejectedValueOnce(
      Object.assign(new Error('Failed to get session'), { statusCode: 401 }),
    );
    expect(((await (await ask({ cookie })).json()) as { kind: string }).kind).toBe('guest');
  });

  it('makes nobody when only asked who is known, and never spends the limit on it', async () => {
    limited = true;
    const known = (headers: Record<string, string> = {}) =>
      workspaceToken(
        new Request(`${BASE}/api/auth/workspace-token?known=1`, { headers }),
        env,
        auth,
      );
    const nobody = await known({ cookie: `${GUEST_COOKIE}=forged.mac` });
    expect(await nobody.json()).toEqual({ guest: null });
    expect(nobody.headers.getSetCookie()).toEqual([]);
    expect(nobody.headers.get('cache-control')).toBe('no-store');
    // Someone it knows is answered at once, in the same one request.
    const guestId = 'guest_00000000-0000-4000-8000-000000000001';
    const cookie = `${GUEST_COOKIE}=${await signGuestCookie(guestId, SECRET)}`;
    expect(await (await known({ cookie })).json()).toMatchObject({ kind: 'guest', sub: guestId });
    const account = await known({ cookie: await sessionCookie() });
    expect(await account.json()).toMatchObject({ kind: 'account' });
  });

  it('marks only a guest it makes itself', async () => {
    const names = (r: Response) => r.headers.getSetCookie().map((c) => c.split('=')[0]);
    const made = await ask();
    expect(names(made)).toEqual([GUEST_COOKIE, 'lw_guest_new']);
    const cookies = made.headers.getSetCookie().map((c) => c.split(';')[0]);
    expect(names(await ask({ cookie: cookies.join('; ') }))).toEqual(names(made));
    expect(names(await ask({ cookie: cookies[0]! }))).toEqual([GUEST_COOKIE]);
  });
});

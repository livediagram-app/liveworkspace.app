import { describeAuthRoutes } from '@liveworkspace/api-core/testing/auth-routes-suite';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Env } from '../types';

const reportSignIn = vi.fn(async (_env: Env, _userId: string) => null);
vi.mock('../auth/session-telemetry', () => ({
  reportSignIn: (env: Env, userId: string) => reportSignIn(env, userId),
}));

import { handleAuth, readCookie, safeReturnPath } from './auth';

// The sign-in round trip through the accounts Worker (docs/specs/014-identity/auth-and-guest-access.md
// "Signing in"). The accounts Worker's token endpoint is stubbed; what is pinned here is what this
// worker sends it, what it keeps in cookies, and where the browser is sent.

const ENV = {
  ACCOUNTS_URL: 'https://accounts.example',
  ACCOUNTS_CLIENT_ID: 'client-lp',
  ACCOUNTS_CLIENT_SECRET: 'shh',
  API_RESOURCE: 'https://lp.example/api',
} as unknown as Env;

const APP = 'https://lp.example';

function b64url(value: unknown): string {
  return btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
const jwt = (payload: Record<string, unknown>) => `${b64url({ alg: 'none' })}.${b64url(payload)}.`;

const fetchMock = vi.fn<typeof fetch>();
beforeEach(() => {
  fetchMock.mockReset();
  reportSignIn.mockClear();
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

function tokenResponse(over: Record<string, unknown> = {}) {
  return new Response(
    JSON.stringify({
      access_token: 'access-1',
      refresh_token: 'refresh-2',
      id_token: jwt({ sub: 'user_abc', email: 'ada@example.com', name: 'Ada Lovelace' }),
      expires_in: 3600,
      ...over,
    }),
    { status: 200, headers: { 'content-type': 'application/json' } },
  );
}

const waitUntil = vi.fn();
function call(path: string, init: RequestInit & { env?: Env } = {}) {
  const request = new Request(`${APP}${path}`, init);
  const segments = new URL(request.url).pathname.slice(1).split('/');
  return handleAuth(request, init.env ?? ENV, segments, waitUntil);
}

const setCookies = (res: Response) => res.headers.getSetCookie();
const cookieValue = (res: Response, name: string) =>
  setCookies(res)
    .find((c) => c.startsWith(`${name}=`))
    ?.split(';')[0]!
    .slice(name.length + 1);

async function signInCookie(returnTo = '/site/abc') {
  const res = await call(`/api/auth/sign-in?return_to=${encodeURIComponent(returnTo)}`);
  const location = new URL(res.headers.get('Location')!);
  return { res, location, pkce: cookieValue(res, 'lsite_pkce')! };
}

describeAuthRoutes({
  item: 'site',
  handleAuth,
  readCookie,
  safeReturnPath,
  reportSignIn,
  C: 'lsite',
});

describe('GET /api/auth/sign-in', () => {
  it('returns to AUTH_ORIGIN when set (local dev behind the router)', async () => {
    const res = await call('/api/auth/sign-in', {
      env: { ...ENV, AUTH_ORIGIN: 'http://localhost:3700/' },
    });
    const location = new URL(res.headers.get('Location')!);
    expect(location.searchParams.get('redirect_uri')).toBe(
      'http://localhost:3700/api/auth/callback',
    );
  });
});

describe('GET /api/auth/callback', () => {
  it('goes back to a return path past Latin-1, which the cookie carries as UTF-8', async () => {
    fetchMock.mockResolvedValue(tokenResponse());
    const { location, pkce } = await signInCookie('/explorer/home?q=日本Café#カード');
    const res = await call(
      `/api/auth/callback?code=the-code&state=${location.searchParams.get('state')!}`,
      { headers: { Cookie: `lsite_pkce=${pkce}` } },
    );
    expect(res.status).toBe(302);
    expect(decodeURI(res.headers.get('Location')!)).toBe('/explorer/home?q=日本Café#カード');
  });
});

describe('POST /api/auth/token', () => {
  // docs/specs/014-identity/profile-and-email-notifications.md "Avatars": within the accounts Worker's reuse window a
  // refresh can replay an earlier response, so the page is told how old the ID token is, in the server's own clock.
  it("says how old the session's ID token is, and nothing when it carries no issue time", async () => {
    const now = Date.now();
    vi.spyOn(Date, 'now').mockReturnValue(now);
    fetchMock.mockResolvedValueOnce(
      tokenResponse({ id_token: jwt({ sub: 'user_abc', iat: Math.floor(now / 1000) - 20 }) }),
    );
    const res = await call('/api/auth/token', {
      method: 'POST',
      headers: { Cookie: 'lsite_refresh=refresh-2' },
    });
    const body = await res.json<{ tokenAgeMs?: number }>();
    expect(body.tokenAgeMs).toBeGreaterThanOrEqual(20_000);
    expect(body.tokenAgeMs).toBeLessThan(21_000);

    fetchMock.mockResolvedValueOnce(tokenResponse());
    const plain = await call('/api/auth/token', {
      method: 'POST',
      headers: { Cookie: 'lsite_refresh=refresh-2' },
    });
    expect(await plain.json()).not.toHaveProperty('tokenAgeMs');
    vi.restoreAllMocks();
  });
});

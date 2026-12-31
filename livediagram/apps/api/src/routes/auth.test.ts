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

async function signInCookie(returnTo = '/document/abc') {
  const res = await call(`/api/auth/sign-in?return_to=${encodeURIComponent(returnTo)}`);
  const location = new URL(res.headers.get('Location')!);
  return { res, location, pkce: cookieValue(res, 'ld_pkce')! };
}

describeAuthRoutes({
  item: 'document',
  handleAuth,
  readCookie,
  safeReturnPath,
  reportSignIn,
  C: 'ld',
});

describe('GET /api/auth/sign-in', () => {
  // docs/specs/014-identity/auth-and-guest-access.md: a raw non-ASCII return path comes back percent-encoded. It threw
  // in the PKCE cookie's btoa, and the sign-in answered 500.
  it('takes a return path with non-ASCII characters and returns to it encoded', async () => {
    fetchMock.mockResolvedValue(tokenResponse());
    const { res, location, pkce } = await signInCookie('/explorer?q=Équipe-Café-😀#t=日本');
    expect(res.status).toBe(302);
    const back = await call(
      `/api/auth/callback?code=the-code&state=${location.searchParams.get('state')!}`,
      { headers: { Cookie: `ld_pkce=${pkce}` } },
    );
    expect(back.headers.get('Location')).toBe(
      '/explorer?q=%C3%89quipe-Caf%C3%A9-%F0%9F%98%80#t=%E6%97%A5%E6%9C%AC',
    );
  });

  it('returns to AUTH_ORIGIN when set (local dev behind the router)', async () => {
    const res = await call('/api/auth/sign-in', {
      env: { ...ENV, AUTH_ORIGIN: 'http://localhost:3100/' },
    });
    const location = new URL(res.headers.get('Location')!);
    expect(location.searchParams.get('redirect_uri')).toBe(
      'http://localhost:3100/api/auth/callback',
    );
  });
});

describe('the account name cookie (ld_account)', () => {
  // liveworkspace/docs/specs/003-accounts/accounts.md "An app's signed-in cookies": who is signed in, for the marketing header.
  const named = (claims: Record<string, unknown>) =>
    tokenResponse({ id_token: jwt({ sub: 'user_abc', email: 'ada@example.com', ...claims }) });

  // liveworkspace/docs/specs/003-accounts/accounts.md "Profile pictures".
  it("keeps the account's Google picture beside it, and says when Show My Google Picture is off", async () => {
    const picture = 'https://lh3.googleusercontent.com/a/ada=s96-c';
    fetchMock.mockResolvedValueOnce(named({ name: 'Ada', picture, picture_hidden: true }));
    const shown = await call('/api/auth/token', {
      method: 'POST',
      headers: { Cookie: 'ld_refresh=refresh-2' },
    });
    expect(cookieValue(shown, 'ld_account_picture')).toBe(encodeURIComponent(picture));
    const body: { user: { picture: unknown; pictureHidden: unknown } } = await shown.json();
    expect(body.user).toMatchObject({ picture, pictureHidden: true });

    fetchMock.mockResolvedValueOnce(named({ name: 'Ada', picture: 'https://evil.example/a.png' }));
    const foreign = await call('/api/auth/token', {
      method: 'POST',
      headers: { Cookie: 'ld_refresh=refresh-2' },
    });
    expect(cookieValue(foreign, 'ld_account_picture')).toBe('');
    const none: { user: { picture: unknown; pictureHidden: unknown } } = await foreign.json();
    expect(none.user).toMatchObject({ picture: null, pictureHidden: false });
  });
});

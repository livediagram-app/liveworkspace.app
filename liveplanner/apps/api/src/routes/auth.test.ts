import { describeAuthRoutes } from '@liveworkspace/api-core/testing/auth-routes-suite';
import { sentForm } from '@liveworkspace/vitest-config/sent-request';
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
      id_token: jwt({
        sub: 'user_abc',
        email: 'ada@example.com',
        given_name: 'Ada',
        family_name: 'Lovelace',
        name: 'Ada Lovelace',
      }),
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

async function signInCookie(returnTo = '/project/abc') {
  const res = await call(`/api/auth/sign-in?return_to=${encodeURIComponent(returnTo)}`);
  const location = new URL(res.headers.get('Location')!);
  return { res, location, pkce: cookieValue(res, 'lp_pkce')! };
}

describeAuthRoutes({
  item: 'project',
  handleAuth,
  readCookie,
  safeReturnPath,
  reportSignIn,
  C: 'lp',
});

describe('GET /api/auth/sign-in', () => {
  it('asks for the registration page from /get-started', async () => {
    const res = await call('/api/auth/sign-in?return_to=%2Fnew&screen=sign-up');
    const location = new URL(res.headers.get('Location')!);
    expect(location.searchParams.get('prompt')).toBe('create');
  });

  it('returns to AUTH_ORIGIN when set (local dev behind the router)', async () => {
    const res = await call('/api/auth/sign-in', {
      env: { ...ENV, AUTH_ORIGIN: 'http://localhost:3200/' },
    });
    const location = new URL(res.headers.get('Location')!);
    expect(location.searchParams.get('redirect_uri')).toBe(
      'http://localhost:3200/api/auth/callback',
    );
  });
});

describe('GET /api/auth/callback', () => {
  it('carries a return path past Latin-1 there and back (Équipe Café, ☕東京)', async () => {
    fetchMock.mockResolvedValue(tokenResponse());
    const { res: start, location, pkce } = await signInCookie('/x/Équipe%20Café?q=☕東京#☕');
    expect(start.status).toBe(302);
    const res = await call(
      `/api/auth/callback?code=the-code&state=${location.searchParams.get('state')}`,
      { headers: { Cookie: `lp_pkce=${pkce}` } },
    );
    expect(res.status).toBe(302);
    expect(res.headers.get('Location')).toBe(
      '/x/%C3%89quipe%20Caf%C3%A9?q=%E2%98%95%E6%9D%B1%E4%BA%AC#%E2%98%95',
    );
  });

  it('finishes a sign-in whose cookie the old Latin-1 encoder wrote (mid-sign-in across a deploy)', async () => {
    fetchMock.mockResolvedValue(tokenResponse());
    const old = btoa(JSON.stringify({ state: 'st', verifier: 'v', returnTo: '/x/Équipe' }))
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
    const res = await call('/api/auth/callback?code=the-code&state=st', {
      headers: { Cookie: `lp_pkce=${old}` },
    });
    expect(res.headers.get('Location')).toBe('/x/%C3%89quipe');
    expect(sentForm(fetchMock.mock.calls[0]![1]).get('code_verifier')).toBe('v');
  });
});

describe('safeReturnPath', () => {
  // The cases live with the one check, in @liveworkspace/auth-client/return-path; this binds the Explorer fallback.
  it('keeps a path on this site and sends anything else to the Explorer', () => {
    expect(safeReturnPath('/project/abc?tab=1')).toBe('/project/abc?tab=1');
    expect(safeReturnPath('/x/☕東京')).toBe('/x/%E2%98%95%E6%9D%B1%E4%BA%AC');
    for (const unsafe of [null, '//evil.example', '/\t/evil.example']) {
      expect(safeReturnPath(unsafe)).toBe('/explorer/home');
    }
  });
});

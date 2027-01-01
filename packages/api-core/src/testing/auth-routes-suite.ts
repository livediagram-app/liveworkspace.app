import { decodePkceCookie } from '@liveworkspace/auth-client/pkce-cookie';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { sentForm, sentJson, sentUrl } from '@liveworkspace/vitest-config/sent-request';
import type { Bound, ItemNoun, TestEnv } from './bindings';

// Sign-in's return leg (each product's docs/specs/014-identity/auth-and-guest-access.md): the browser sent to the
// accounts site, the code swapped for tokens, the refresh token kept in this origin's own cookie, and signing out.
export function describeAuthRoutes(
  f: ItemNoun & {
    handleAuth: Bound<
      [
        request: Request,
        env: TestEnv,
        segments: string[],
        waitUntil: (p: Promise<unknown>) => void,
      ],
      Promise<Response>
    >;
    readCookie: Bound<[request: Request, name: string], string | null>;
    safeReturnPath: Bound<[path: string | null], string>;
    reportSignIn: Mock;
    /** The prefix of the product's cookies. */
    C: string;
  },
): void {
  const { item, handleAuth, readCookie, safeReturnPath, reportSignIn, C } = f;
  describe('auth routes', () => {
    const ENV = {
      ACCOUNTS_URL: 'https://accounts.example',
      ACCOUNTS_CLIENT_ID: 'client-lp',
      ACCOUNTS_CLIENT_SECRET: 'shh',
      API_RESOURCE: 'https://lp.example/api',
    } as unknown as TestEnv;

    const APP = 'https://lp.example';

    function b64url(value: unknown): string {
      return btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    }
    const jwt = (payload: Record<string, unknown>) =>
      `${b64url({ alg: 'none' })}.${b64url(payload)}.`;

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
    function call(path: string, init: RequestInit & { env?: TestEnv } = {}) {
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

    async function signInCookie(returnTo = `/${item}/abc`) {
      const res = await call(`/api/auth/sign-in?return_to=${encodeURIComponent(returnTo)}`);
      const location = new URL(res.headers.get('Location')!);
      return { res, location, pkce: cookieValue(res, `${C}_pkce`)! };
    }

    describe('GET /api/auth/sign-in', () => {
      it('sends the browser to the accounts site with PKCE, state and this API as the resource', async () => {
        const { res, location } = await signInCookie();
        expect(res.status).toBe(302);
        expect(location.origin + location.pathname).toBe(
          'https://accounts.example/api/auth/oauth2/authorize',
        );
        expect(location.searchParams.get('client_id')).toBe('client-lp');
        expect(location.searchParams.get('redirect_uri')).toBe(`${APP}/api/auth/callback`);
        expect(location.searchParams.get('resource')).toBe('https://lp.example/api');
        expect(location.searchParams.get('code_challenge_method')).toBe('S256');
        expect(location.searchParams.get('state')).toBeTruthy();
      });

      it('asks for the registration page for Create account', async () => {
        const res = await call('/api/auth/sign-in?return_to=%2Fnew&screen=sign-up');
        const location = new URL(res.headers.get('Location')!);
        expect(location.searchParams.get('prompt')).toBe('create');
      });

      it('keeps the verifier in an HttpOnly cookie scoped to /api/auth', async () => {
        const { res } = await signInCookie();
        const pkce = setCookies(res).find((c) => c.startsWith(`${C}_pkce=`))!;
        expect(pkce).toContain('HttpOnly');
        expect(pkce).toContain('Secure');
        expect(pkce).toContain('Path=/api/auth');
        expect(pkce).toContain('Max-Age=600');
      });
    });

    describe('GET /api/auth/callback', () => {
      async function callback(opts: { state?: string; cookie?: string } = {}) {
        const { location, pkce } = await signInCookie();
        const state = opts.state ?? location.searchParams.get('state')!;
        return call(`/api/auth/callback?code=the-code&state=${state}`, {
          headers: { Cookie: `other=1; ${C}_pkce=${opts.cookie ?? pkce}` },
        });
      }

      it('swaps the code with the client secret, keeps the refresh token, and goes back', async () => {
        fetchMock.mockResolvedValue(tokenResponse());
        const res = await callback();

        expect(res.status).toBe(302);
        expect(res.headers.get('Location')).toBe(`/${item}/abc`);
        const [url, init] = fetchMock.mock.calls[0]!;
        expect(sentUrl(url)).toBe('https://accounts.example/api/auth/oauth2/token');
        expect(new Headers(init?.headers).get('authorization')).toBe(
          `Basic ${btoa('client-lp:shh')}`,
        );
        const body = sentForm(init);
        expect(body.get('grant_type')).toBe('authorization_code');
        expect(body.get('code')).toBe('the-code');
        expect(body.get('code_verifier')).toBeTruthy();

        expect(cookieValue(res, `${C}_refresh`)).toBe('refresh-2');
        const refresh = setCookies(res).find((c) => c.startsWith(`${C}_refresh=`))!;
        expect(refresh).toContain('HttpOnly');
        expect(refresh).toContain('SameSite=Strict');
        expect(cookieValue(res, `${C}_pkce`)).toBe('');
        // The page-readable hint, site-wide and not HttpOnly, holding nothing secret.
        const hint = setCookies(res).find((c) => c.startsWith(`${C}_signed_in=`))!;
        expect(hint).toContain(`${C}_signed_in=1;`);
        expect(hint).toContain('Path=/;');
        expect(hint).not.toContain('HttpOnly');
      });

      it('counts the completed sign-in once (docs/specs/017-telemetry/telemetry.md)', async () => {
        fetchMock.mockResolvedValue(tokenResponse());
        await callback();
        expect(reportSignIn).toHaveBeenCalledWith(ENV, 'user_abc');
        expect(waitUntil).toHaveBeenCalled();
      });

      it('refuses a state that does not match, without swapping anything', async () => {
        const res = await callback({ state: 'forged' });
        expect(res.headers.get('Location')).toBe('/sign-in?error=expired');
        expect(fetchMock).not.toHaveBeenCalled();
        expect(cookieValue(res, `${C}_refresh`)).toBeUndefined();
      });

      it('refuses a callback with no sign-in cookie', async () => {
        const res = await call('/api/auth/callback?code=c&state=s');
        expect(res.headers.get('Location')).toBe('/sign-in?error=expired');
        expect(fetchMock).not.toHaveBeenCalled();
      });

      it('sends the browser back to sign in when the swap fails', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        fetchMock.mockResolvedValue(new Response('{"error":"invalid_grant"}', { status: 400 }));
        const res = await callback();
        expect(res.headers.get('Location')).toBe('/sign-in?error=failed');
        expect(cookieValue(res, `${C}_refresh`)).toBeUndefined();
        warn.mockRestore();
      });
    });

    describe('POST /api/auth/token', () => {
      it('answers 401 signed out without a refresh cookie, calling nobody', async () => {
        const res = await call('/api/auth/token', { method: 'POST' });
        expect(res.status).toBe(401);
        expect(await res.json()).toEqual({ signedIn: false });
        expect(fetchMock).not.toHaveBeenCalled();
      });

      it('refreshes, rotates the cookie, and hands the page an access token and its account', async () => {
        fetchMock.mockResolvedValue(tokenResponse({ refresh_token: 'refresh-3' }));
        const res = await call('/api/auth/token', {
          method: 'POST',
          headers: { Cookie: `${C}_refresh=refresh-2` },
        });
        expect(res.status).toBe(200);
        expect(res.headers.get('Cache-Control')).toBe('no-store');
        const body = await res.json<Record<string, unknown>>();
        expect(body).toMatchObject({
          signedIn: true,
          accessToken: 'access-1',
          user: { id: 'user_abc', email: 'ada@example.com', name: 'Ada Lovelace' },
        });
        expect(typeof body.expiresAt).toBe('number');
        expect(cookieValue(res, `${C}_refresh`)).toBe('refresh-3');
        const sent = sentForm(fetchMock.mock.calls[0]![1]);
        expect(sent.get('grant_type')).toBe('refresh_token');
        expect(sent.get('refresh_token')).toBe('refresh-2');
        expect(sent.get('resource')).toBe('https://lp.example/api');
      });

      it('signs out, dropping the cookie, when the refresh is refused', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        fetchMock.mockResolvedValue(new Response('{"error":"invalid_grant"}', { status: 400 }));
        const res = await call('/api/auth/token', {
          method: 'POST',
          headers: { Cookie: `${C}_refresh=stale` },
        });
        expect(res.status).toBe(401);
        expect(cookieValue(res, `${C}_refresh`)).toBe('');
        expect(cookieValue(res, `${C}_signed_in`)).toBe('0');
        warn.mockRestore();
      });
    });

    describe('POST /api/auth/sign-out', () => {
      it('drops the refresh cookie and the hint', async () => {
        const res = await call('/api/auth/sign-out', { method: 'POST' });
        expect(res.status).toBe(200);
        expect(cookieValue(res, `${C}_refresh`)).toBe('');
        expect(cookieValue(res, `${C}_signed_in`)).toBe('0');
        // No refresh token to end a session with: this app alone, and no hop.
        expect(await res.json()).toEqual({ signedIn: false, next: null });
        expect(fetchMock).not.toHaveBeenCalled();
      });

      // liveworkspace/docs/specs/003-accounts/accounts.md "Signing out".
      it('ends the liveworkspace session and answers the hop back to ?return=', async () => {
        fetchMock.mockResolvedValueOnce(Response.json({ ended: true, ticket: 'tk.1' }));
        const res = await call('/api/auth/sign-out?return=%2Fpricing%3Fx%3D1', {
          method: 'POST',
          headers: { Cookie: `${C}_refresh=refresh-1` },
        });
        expect(sentUrl(fetchMock.mock.calls[0]![0])).toBe(
          'https://accounts.example/api/auth/end-session',
        );
        const init = fetchMock.mock.calls[0]![1]!;
        expect(new Headers(init.headers).get('authorization')).toBe(
          `Basic ${btoa('client-lp:shh')}`,
        );
        expect(sentJson(init)).toEqual({ token: 'refresh-1' });
        const { next } = await res.json<{ next: string }>();
        const hop = new URL(next);
        expect(hop.origin + hop.pathname).toBe('https://accounts.example/api/auth/end-session');
        expect(Object.fromEntries(hop.searchParams)).toEqual({
          client_id: 'client-lp',
          post_logout_redirect_uri: `${APP}/pricing?x=1`,
          ticket: 'tk.1',
        });
        expect(cookieValue(res, `${C}_refresh`)).toBe('');
        // Signed out everywhere: no mark, and the page it lands on spends no bounce.
        expect(cookieValue(res, `${C}_signed_out`)).toBe('');
        expect(cookieValue(res, `${C}_silent`)).toBe('1');
      });

      it('comes back only to this site', async () => {
        fetchMock.mockResolvedValueOnce(Response.json({ ticket: 'tk.1' }));
        const res = await call('/api/auth/sign-out?return=%2F%2Fevil.example', {
          method: 'POST',
          headers: { Cookie: `${C}_refresh=refresh-1` },
        });
        const { next } = await res.json<{ next: string }>();
        expect(new URL(new URL(next).searchParams.get('post_logout_redirect_uri')!).origin).toBe(
          APP,
        );
      });

      it('still signs out of this app when the accounts site refuses or is down', async () => {
        fetchMock.mockResolvedValueOnce(Response.json({ error: 'invalid_token' }, { status: 401 }));
        const refused = await call('/api/auth/sign-out', {
          method: 'POST',
          headers: { Cookie: `${C}_refresh=stale` },
        });
        expect(await refused.json()).toEqual({ signedIn: false, next: null });
        expect(cookieValue(refused, `${C}_refresh`)).toBe('');

        fetchMock.mockRejectedValueOnce(new TypeError('network'));
        const down = await call('/api/auth/sign-out', {
          method: 'POST',
          headers: { Cookie: `${C}_refresh=refresh-1` },
        });
        expect(await down.json()).toEqual({ signedIn: false, next: null });
        // Signed out of this app alone: remembered, so no silent sign-in undoes it.
        expect(cookieValue(down, `${C}_signed_out`)).toMatch(/^t\d+$/);
      });
    });

    describe('GET /api/auth/guest', () => {
      it("sends the browser to the accounts site's guest handoff with this app's client, coming back to /auth/guest", async () => {
        const res = await call('/api/auth/guest?state=abcdefgh12');
        expect(res.status).toBe(302);
        const to = new URL(res.headers.get('Location')!);
        expect(`${to.origin}${to.pathname}`).toBe('https://accounts.example/api/auth/guest');
        expect(Object.fromEntries(to.searchParams)).toEqual({
          client_id: 'client-lp',
          redirect_uri: 'https://lp.example/auth/guest',
          state: 'abcdefgh12',
          resource: 'https://lp.example/api',
        });
        expect(setCookies(res)).toEqual([]);
      });

      it('comes straight back, saying so, on a deployment with no accounts site', async () => {
        const res = await call('/api/auth/guest?state=abcdefgh12', { env: {} });
        expect(res.status).toBe(302);
        expect(res.headers.get('Location')).toBe(
          '/auth/guest#error=guest_not_configured&state=abcdefgh12',
        );
      });

      it('refuses a missing or odd state rather than redirect with it', async () => {
        for (const q of ['', '?state=short', '?state=has%20space%20in%20it']) {
          expect((await call(`/api/auth/guest${q}`)).status, q).toBe(400);
        }
      });
    });

    describe('the /api/auth surface', () => {
      it('answers 404 on a guest-only deployment', async () => {
        const res = await call('/api/auth/sign-in', { env: {} });
        expect(res.status).toBe(404);
        expect(await res.json()).toEqual({ error: 'sign_in_not_configured' });
      });

      it('answers 404 to an unknown step or method', async () => {
        expect((await call('/api/auth/elsewhere')).status).toBe(404);
        expect((await call('/api/auth/token')).status).toBe(404);
        expect((await call('/api/auth/sign-in/extra')).status).toBe(404);
      });

      it('is rate limited per network', async () => {
        const limit = vi.fn(async () => ({ success: false }));
        const res = await call('/api/auth/token', {
          method: 'POST',
          headers: { 'CF-Connecting-IP': '203.0.113.9' },
          env: { ...ENV, WRITE_RATE_LIMITER: { limit } } as unknown as TestEnv,
        });
        expect(res.status).toBe(429);
        expect(limit).toHaveBeenCalledWith({ key: 'auth:203.0.113.9' });
      });
    });

    describe('the account name cookie (ldes_account)', () => {
      // liveworkspace/docs/specs/003-accounts/accounts.md "An app's signed-in cookies": who is signed in, for the marketing header.
      const named = (claims: Record<string, unknown>) =>
        tokenResponse({ id_token: jwt({ sub: 'user_abc', email: 'ada@example.com', ...claims }) });

      it('names the account beside the hint at sign-in, readable on the whole site', async () => {
        const { location, pkce } = await signInCookie();
        fetchMock.mockResolvedValue(named({ name: 'Ada Lovelace', given_name: 'Ada' }));
        const res = await call(
          `/api/auth/callback?code=c&state=${location.searchParams.get('state')}`,
          { headers: { Cookie: `${C}_pkce=${pkce}` } },
        );
        expect(cookieValue(res, `${C}_account`)).toBe('Ada');
        const name = setCookies(res).find((c) => c.startsWith(`${C}_account=`))!;
        expect(name).toContain('Path=/;');
        expect(name).not.toContain('HttpOnly');
      });

      it('names it afresh at every refresh, encoded, falling back to the full name and then the email', async () => {
        fetchMock.mockResolvedValueOnce(named({ name: 'Ada Lovelace' }));
        const full = await call('/api/auth/token', {
          method: 'POST',
          headers: { Cookie: `${C}_refresh=refresh-2` },
        });
        expect(cookieValue(full, `${C}_account`)).toBe(encodeURIComponent('Ada Lovelace'));

        fetchMock.mockResolvedValueOnce(named({}));
        const email = await call('/api/auth/token', {
          method: 'POST',
          headers: { Cookie: `${C}_refresh=refresh-2` },
        });
        expect(cookieValue(email, `${C}_account`)).toBe(encodeURIComponent('ada@example.com'));
      });

      it("keeps the profile's presence colour beside it, and clears it with none or at sign-out", async () => {
        fetchMock.mockResolvedValueOnce(named({ name: 'Ada', presence_color: '#0ea5e9' }));
        const coloured = await call('/api/auth/token', {
          method: 'POST',
          headers: { Cookie: `${C}_refresh=refresh-2` },
        });
        expect(cookieValue(coloured, `${C}_account_colour`)).toBe(encodeURIComponent('#0ea5e9'));
        const body: { user: { color: unknown } } = await coloured.json();
        expect(body.user.color).toBe('#0ea5e9');

        fetchMock.mockResolvedValueOnce(named({ name: 'Ada' }));
        const automatic = await call('/api/auth/token', {
          method: 'POST',
          headers: { Cookie: `${C}_refresh=refresh-2` },
        });
        expect(cookieValue(automatic, `${C}_account_colour`)).toBe('');

        const out = await call('/api/auth/sign-out', { method: 'POST' });
        expect(setCookies(out).find((c) => c.startsWith(`${C}_account_colour=`))).toContain(
          'Max-Age=0',
        );
      });

      it('clears it when the refresh is refused and at sign-out', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        fetchMock.mockResolvedValue(new Response('{"error":"invalid_grant"}', { status: 400 }));
        const refused = await call('/api/auth/token', {
          method: 'POST',
          headers: { Cookie: `${C}_refresh=stale` },
        });
        expect(cookieValue(refused, `${C}_account`)).toBe('');
        warn.mockRestore();

        const out = await call('/api/auth/sign-out', { method: 'POST' });
        expect(cookieValue(out, `${C}_account`)).toBe('');
        expect(setCookies(out).find((c) => c.startsWith(`${C}_account=`))).toContain('Max-Age=0');
      });
    });

    describe('safeReturnPath', () => {
      // The cases live with the one check, in @liveworkspace/auth-client/return-path; this binds the Explorer fallback.
      it('keeps a path on this site and sends anything else to the Explorer', () => {
        expect(safeReturnPath(`/${item}/abc?tab=1`)).toBe(`/${item}/abc?tab=1`);
        for (const unsafe of [null, '//evil.example', '/\t/evil.example']) {
          expect(safeReturnPath(unsafe)).toBe('/explorer/home');
        }
      });
    });

    describe('readCookie', () => {
      it('finds one cookie among several', () => {
        const req = new Request(APP, { headers: { Cookie: `a=1; ${C}_refresh=xyz ; b=2` } });
        expect(readCookie(req, `${C}_refresh`)).toBe('xyz');
        expect(readCookie(req, 'missing')).toBeNull();
      });
    });

    // Signing in without a click (liveworkspace/docs/specs/003-accounts/accounts.md "Signing in without a click"): the page's boot
    // script sends a browser with no session here once per browser session; it always comes back to where it was.
    describe('GET /api/auth/silent', () => {
      async function bounce(
        returnTo = '/explorer/home?x=1#card',
        init: RequestInit & { env?: TestEnv } = {},
      ) {
        return call(`/api/auth/silent?return=${encodeURIComponent(returnTo)}`, init);
      }

      it('asks the accounts site with prompt=none, guarding against a second bounce', async () => {
        const res = await bounce();
        const location = new URL(res.headers.get('Location')!);
        expect(location.origin + location.pathname).toBe(
          'https://accounts.example/api/auth/oauth2/authorize',
        );
        expect(location.searchParams.get('prompt')).toBe('none');
        expect(location.searchParams.get('redirect_uri')).toBe(`${APP}/api/auth/callback`);
        expect(cookieValue(res, `${C}_silent`)).toBe('1');
        expect(cookieValue(res, `${C}_silent_pkce`)).toBeTruthy();
        // A clicked sign-in in another tab keeps its own cookie.
        expect(cookieValue(res, `${C}_pkce`)).toBeUndefined();
      });

      it('takes a new account on from the welcome to the page it signed up from', async () => {
        const started = await call('/api/auth/sign-in?return_to=%2Fdocument%2Fshared%3Fs%3Dabc');
        const pkce = cookieValue(started, `${C}_pkce`);
        const from = async (query: string, Cookie = `${C}_pkce=${pkce}`) => {
          const res = await call(`/api/auth/silent?${query}return=%2F`, { headers: { Cookie } });
          return decodePkceCookie(cookieValue(res, `${C}_silent_pkce`))?.returnTo;
        };
        expect(await from('resume=1&')).toBe('/document/shared?s=abc');
        // Without the word, or once that cookie has gone, it goes where it was told.
        expect(await from('')).toBe('/');
        expect(await from('resume=1&', '')).toBe('/');
      });

      it('goes straight back after the person signed out of this app', async () => {
        const res = await bounce('/new', { headers: { Cookie: `${C}_signed_out=2` } });
        expect(res.headers.get('Location')).toBe('/new');
      });

      it('goes straight back on a guest-only deployment, never to an error page', async () => {
        const res = await bounce('/new', { env: {} });
        expect(res.status).toBe(302);
        expect(res.headers.get('Location')).toBe('/new');
      });

      it('goes straight back when rate limited', async () => {
        const limit = vi.fn(async () => ({ success: false }));
        const res = await bounce('/new', {
          env: { ...ENV, WRITE_RATE_LIMITER: { limit } } as unknown as TestEnv,
        });
        expect(res.headers.get('Location')).toBe('/new');
      });

      async function comeBack(query: (state: string) => string) {
        const out = await bounce();
        const state = new URL(out.headers.get('Location')!).searchParams.get('state')!;
        return call(`/api/auth/callback?${query(state)}`, {
          headers: { Cookie: `${C}_silent_pkce=${cookieValue(out, `${C}_silent_pkce`)}` },
        });
      }

      it('signs in at the callback when the accounts site had a session, back to the same address', async () => {
        fetchMock.mockResolvedValueOnce(tokenResponse());
        const res = await comeBack((state) => `code=c1&state=${state}`);
        expect(res.headers.get('Location')).toBe('/explorer/home?x=1#card');
        expect(cookieValue(res, `${C}_refresh`)).toBe('refresh-2');
        expect(cookieValue(res, `${C}_signed_in`)).toBe('1');
        expect(cookieValue(res, `${C}_signed_out`)).toBe('');
        expect(cookieValue(res, `${C}_silent_pkce`)).toBe('');
        expect(reportSignIn).toHaveBeenCalledWith(expect.anything(), 'user_abc');
      });

      it('comes back a guest on login_required, swapping nothing', async () => {
        const res = await comeBack((state) => `error=login_required&state=${state}`);
        expect(res.headers.get('Location')).toBe('/explorer/home?x=1#card');
        expect(fetchMock).not.toHaveBeenCalled();
        expect(cookieValue(res, `${C}_refresh`)).toBeUndefined();
        expect(cookieValue(res, `${C}_silent_pkce`)).toBe('');
      });
    });

    describe('signing out, and signing in again', () => {
      it('remembers a sign-out of this app alone, so no silent sign-in undoes it', async () => {
        const res = await call('/api/auth/sign-out', { method: 'POST' });
        expect(cookieValue(res, `${C}_signed_out`)).toMatch(/^t\d+$/);
        const out = setCookies(res).find((c) => c.startsWith(`${C}_signed_out=`))!;
        expect(out).toContain('Path=/');
        expect(out).not.toContain('HttpOnly');
      });

      it('forgets it at the next clicked sign-in', async () => {
        const { location, pkce } = await signInCookie();
        fetchMock.mockResolvedValueOnce(tokenResponse());
        const res = await call(
          `/api/auth/callback?code=c1&state=${location.searchParams.get('state')}`,
          { headers: { Cookie: `${C}_pkce=${pkce}; ${C}_signed_out=1` } },
        );
        expect(cookieValue(res, `${C}_signed_out`)).toBe('');
      });
    });
  });
}

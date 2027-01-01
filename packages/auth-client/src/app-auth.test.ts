import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  configured,
  createAppAuth,
  decodeLatin1PkceCookie,
  decodeUtf8PkceCookie,
  encodeLatin1PkceCookie,
  encodeUtf8PkceCookie,
  readCookie,
  type AppAuthEnv,
} from './app-auth';
import {
  GUEST_RENEWAL_COOKIE,
  GUEST_RENEWAL_COOKIE_MAX_AGE_SECONDS,
  guestRenewalCookie,
  guestRenewalPage,
  guestTokenStorageKey,
  renewalToken,
} from './guest-renewal';
import { AUTH_NOT_READY, TOKEN_REQUEST_TIMEOUT_MS } from './oauth';

// The shared /api/auth routes (each product's docs/specs/014-identity/auth-and-guest-access.md "Signing in"). Each
// product's apps/api routes/auth.test.ts drives its own binding end to end; these pin the options its copies had
// drifted on, and the cookie codecs.

const ENV: AppAuthEnv = {
  ACCOUNTS_URL: 'https://accounts.example',
  ACCOUNTS_CLIENT_ID: 'client',
  ACCOUNTS_CLIENT_SECRET: 'shh',
  API_RESOURCE: 'https://app.example/api',
};
const APP = 'https://app.example';

const b64url = (value: unknown) =>
  btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const jwt = (payload: Record<string, unknown>) => `${b64url({ alg: 'none' })}.${b64url(payload)}.`;

const fetchMock = vi.fn<typeof fetch>();
beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const tokenResponse = (idToken: string) =>
  new Response(
    JSON.stringify({ access_token: 'a', refresh_token: 'r2', id_token: idToken, expires_in: 60 }),
    { status: 200, headers: { 'content-type': 'application/json' } },
  );

const json = (body: unknown, init?: ResponseInit) => Response.json(body, init);
function routes(over: Partial<Parameters<typeof createAppAuth>[0]> = {}) {
  return createAppAuth<AppAuthEnv>({
    app: 'liveplanner',
    hintCookie: 'x_signed_in',
    pkceCookie: 'x_pkce',
    refreshCookie: 'x_refresh',
    safeReturnPath: (v) => (v?.startsWith('/') ? v : '/explorer/home'),
    encodePkce: encodeUtf8PkceCookie,
    decodePkce: decodeUtf8PkceCookie,
    json,
    notFound: () => new Response('nf', { status: 404 }),
    rateLimited: () => new Response('rl', { status: 429 }),
    clientRateKey: () => 'ip',
    reportSignIn: async () => null,
    ...over,
  });
}
const call = (
  auth: ReturnType<typeof routes>,
  path: string,
  init: RequestInit = {},
  env: AppAuthEnv = ENV,
) => {
  const request = new Request(`${APP}${path}`, init);
  return auth.handleAuth(request, env, new URL(request.url).pathname.slice(1).split('/'), () => {});
};

describe('the PKCE cookie codecs', () => {
  const value = { state: 's', verifier: 'v', returnTo: '/a' };
  it('round-trips, and reads a malformed or partial cookie as none', () => {
    expect(decodeLatin1PkceCookie(encodeLatin1PkceCookie(value))).toEqual(value);
    expect(
      decodeUtf8PkceCookie(encodeUtf8PkceCookie({ ...value, returnTo: '/☕' }))?.returnTo,
    ).toBe('/☕');
    for (const decode of [decodeLatin1PkceCookie, decodeUtf8PkceCookie]) {
      expect(decode(null)).toBeNull();
      expect(decode('%%%')).toBeNull();
      expect(decode(b64url({ state: 's' }))).toBeNull();
    }
  });
});

describe('readCookie and configured', () => {
  it('reads one cookie by name', () => {
    const request = new Request(APP, { headers: { Cookie: 'a=1; b= ; c=3' } });
    expect(readCookie(request, 'c')).toBe('3');
    expect(readCookie(request, 'b')).toBeNull();
    expect(readCookie(new Request(APP), 'a')).toBeNull();
  });

  it('is null on a guest-only deployment', () => {
    expect(configured({})).toBeNull();
    expect(configured(ENV)?.clientId).toBe('client');
  });
});

describe('the options a product binds', () => {
  it('gives the user the family name beside the given name', async () => {
    const id = jwt({
      sub: 'u',
      given_name: 'Ada',
      family_name: ' Lovelace ',
      display_name: 'Ada L',
    });
    fetchMock.mockResolvedValueOnce(tokenResponse(id));
    const withFamily = routes();
    const res = await call(withFamily, '/api/auth/token', {
      method: 'POST',
      headers: { Cookie: 'x_refresh=r1' },
    });
    const body = (await res.json()) as { user: Record<string, unknown> };
    expect(Object.keys(body.user)).toEqual([
      'id',
      'email',
      'givenName',
      'familyName',
      'name',
      'displayName',
      'color',
      'picture',
      'pictureHidden',
    ]);
    expect(body.user.familyName).toBe('Lovelace');
    expect(body.user.displayName).toBe('Ada L');
  });

  it('says the token age only when asked, and only with an issue time', async () => {
    const now = Date.now();
    vi.spyOn(Date, 'now').mockReturnValue(now);
    const aged = routes({ tokenAge: true });
    const post = { method: 'POST', headers: { Cookie: 'x_refresh=r1' } };
    fetchMock.mockResolvedValueOnce(tokenResponse(jwt({ sub: 'u', iat: now / 1000 - 5 })));
    expect((await (await call(aged, '/api/auth/token', post)).json()).tokenAgeMs).toBe(5000);
    fetchMock.mockResolvedValueOnce(tokenResponse(jwt({ sub: 'u' })));
    expect(await (await call(aged, '/api/auth/token', post)).json()).not.toHaveProperty(
      'tokenAgeMs',
    );
    fetchMock.mockResolvedValueOnce(tokenResponse('not-a-jwt'));
    const unread = await (await call(aged, '/api/auth/token', post)).json();
    expect(unread.user).toBeNull();
    expect(unread).not.toHaveProperty('tokenAgeMs');
  });

  it('percent-encodes a Location past ASCII only when asked', async () => {
    const limited = { ...ENV, WRITE_RATE_LIMITER: { limit: async () => ({ success: false }) } };
    const back = () => '/☕';
    const ascii = routes({ asciiLocation: true, safeReturnPath: back });
    const res = await call(ascii, '/api/auth/silent', {}, limited);
    expect(res.headers.get('Location')).toBe('/%E2%98%95');
    await expect(
      call(routes({ safeReturnPath: back }), '/api/auth/silent', {}, limited),
    ).rejects.toThrow();
  });
});

describe('counting a completed sign-in', () => {
  const access = () =>
    Response.json({
      access_token: jwt({ sub: 'user_1' }),
      refresh_token: 'r2',
      id_token: jwt({ sub: 'user_1' }),
      expires_in: 60,
    });

  // A clicked sign-in, or a silent bounce, back at the callback with its own cookie.
  async function signIn(
    reportSignIn: Parameters<typeof createAppAuth>[0]['reportSignIn'],
    { silent = false, waitUntil = (_p: Promise<unknown>) => {} } = {},
  ) {
    const auth = routes({ reportSignIn });
    const out = await call(
      auth,
      silent ? '/api/auth/silent?return=/x' : '/api/auth/sign-in?return_to=/x',
    );
    const state = new URL(out.headers.get('Location')!).searchParams.get('state')!;
    const cookie = out.headers.getSetCookie().map((c) => c.split(';')[0]);
    fetchMock.mockResolvedValueOnce(access());
    const request = new Request(`${APP}/api/auth/callback?code=c&state=${state}`, {
      headers: { Cookie: cookie.join('; ') },
    });
    return auth.handleAuth(request, ENV, ['api', 'auth', 'callback'], waitUntil);
  }
  const signedIn = (res: Response) =>
    res.headers.get('Location') === '/x' &&
    res.headers.getSetCookie().some((c) => c.startsWith('x_refresh=r2'));

  it.each([false, true])(
    'is reported once, with the account and the callback’s request (silent: %s)',
    async (silent) => {
      const report = vi.fn(async () => null);
      await signIn(report, { silent });
      expect(report.mock.calls).toEqual([[ENV, 'user_1', expect.any(Request)]]);
    },
  );

  it.each([false, true])(
    'signs in whether counting rejects, throws, hangs or can’t be kept alive (silent: %s)',
    async (silent) => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const kept: Promise<unknown>[] = [];
      const waitUntil = (p: Promise<unknown>) => void kept.push(p);
      const rejects = await signIn(async () => Promise.reject(new Error('user_1 a@b.c')), {
        silent,
        waitUntil,
      });
      expect(signedIn(rejects)).toBe(true);
      await expect(Promise.all(kept)).resolves.toBeDefined();
      const throws = () => {
        throw new Error('user_1 a@b.c');
      };
      expect(signedIn(await signIn(throws, { silent }))).toBe(true);
      expect(signedIn(await signIn(() => new Promise(() => {}), { silent }))).toBe(true);
      expect(signedIn(await signIn(async () => null, { silent, waitUntil: throws }))).toBe(true);
      // The log line names nobody.
      expect(JSON.stringify(warn.mock.calls)).not.toMatch(/user_1|a@b\.c/);
    },
  );
});

describe('sign-in screens', () => {
  it('asks for the registration page, a fresh sign-in, or the plain sign-in', async () => {
    const promptOf = async (query: string) => {
      const res = await call(routes(), `/api/auth/sign-in?return_to=%2Fx${query}`);
      return new URL(res.headers.get('location') ?? '').searchParams.get('prompt');
    };
    expect(await promptOf('&screen=sign-up')).toBe('create');
    // Use Another Account, from a share link's restricted page: past the session the accounts site holds.
    expect(await promptOf('&screen=switch')).toBe('login');
    expect(await promptOf('')).toBeNull();
  });
});

describe('the route table', () => {
  it('answers not found, not configured and rate limited', async () => {
    const auth = routes();
    expect((await call(auth, '/api/auth')).status).toBe(404);
    expect((await call(auth, '/api/auth/nope')).status).toBe(404);
    expect((await call(auth, '/api/auth/token', { method: 'POST' }, {})).status).toBe(404);
    const limited = { ...ENV, WRITE_RATE_LIMITER: { limit: async () => ({ success: false }) } };
    expect((await call(auth, '/api/auth/sign-in', {}, limited)).status).toBe(429);
    const silent = await call(auth, '/api/auth/silent?return=/x', {}, limited);
    expect(silent.headers.get('Location')).toBe('/x');
  });
});

describe('GET /api/auth/guest renewing a token the page holds (accounts.md "Renewing without the cookie")', () => {
  const state = 'state-12345';
  const token = 'aaa.bbb.ccc';

  it('answers a page posting the token in a form body to the same handoff address, and clears the cookie', async () => {
    const auth = routes();
    const plain = await call(auth, `/api/auth/guest?state=${state}`);
    expect(plain.status).toBe(302);
    const action = plain.headers.get('Location')!;
    expect(new URL(action).searchParams.has('guest_token')).toBe(false);

    const page = await call(auth, `/api/auth/guest?state=${state}`, {
      headers: { Cookie: `${GUEST_RENEWAL_COOKIE}=${token}` },
    });
    expect(page.status).toBe(200);
    expect(page.headers.get('Location')).toBeNull();
    expect(page.headers.get('Cache-Control')).toBe('no-store');
    // Its POST must carry the app's Origin, which no-referrer would send as null.
    expect(page.headers.get('Referrer-Policy')).toBe('strict-origin');
    expect(page.headers.get('X-Frame-Options')).toBe('DENY');
    const csp = page.headers.get('Content-Security-Policy')!;
    const nonce = /'nonce-([^']+)'/.exec(csp)![1];
    expect(csp).toContain("default-src 'none'");
    expect(page.headers.getSetCookie()).toEqual([guestRenewalCookie(null)]);
    const html = await page.text();
    expect(html).toContain(`action="${action.replaceAll('&', '&amp;')}"`);
    expect(html).toContain('method="post"');
    expect(html).toContain(`name="guest_token" value="${token}"`);
    expect(html).toContain(`<script nonce="${nonce}">`);
  });

  it('hands off as before with a cookie that is not a token, or on a guest-only deployment', async () => {
    const auth = routes();
    for (const value of ['nope', '"><script>x</script>', `${'a'.repeat(2001)}.b.c`]) {
      const response = await call(auth, `/api/auth/guest?state=${state}`, {
        headers: { Cookie: `${GUEST_RENEWAL_COOKIE}=${value}` },
      });
      expect(response.status).toBe(302);
    }
    const bare = await call(
      auth,
      `/api/auth/guest?state=${state}`,
      { headers: { Cookie: `${GUEST_RENEWAL_COOKIE}=${token}` } },
      {},
    );
    expect(bare.headers.get('Location')).toMatch(/^\/auth\/guest#error=guest_not_configured/);
  });
});

describe('GET /api/auth/explorer (accounts.md "Opening the Explorer without the cookie")', () => {
  const path = '/api/auth/explorer';

  // Runs the page's own script against what the app keeps, and answers what its form then sends.
  async function sent(page: Response, stored: Record<string, string> | null) {
    const html = await page.text();
    const script = /<script nonce="[^"]+">(.*)<\/script>/.exec(html)![1]!;
    const form = { elements: { guest_token: { value: '' } }, submit: vi.fn() };
    const storage = {
      getItem: (key: string) => {
        if (!stored) throw new Error('blocked');
        return stored[key] ?? null;
      },
    };
    new Function('document', 'localStorage', script)({ getElementById: () => form }, storage);
    expect(form.submit).toHaveBeenCalledTimes(1);
    return form.elements.guest_token.value;
  }

  it("posts the app's own guest token to the accounts site, from storage and never an address", async () => {
    const page = await call(routes(), `${path}?guest_token=planted&return_to=https://evil.example`);
    expect(page.status).toBe(200);
    expect(page.headers.get('Cache-Control')).toBe('no-store');
    expect(page.headers.get('Referrer-Policy')).toBe('strict-origin');
    expect(page.headers.get('X-Frame-Options')).toBe('DENY');
    expect(page.headers.getSetCookie()).toEqual([]);
    const html = await page.clone().text();
    expect(html).not.toMatch(/planted|evil/);
    const action = /action="([^"]+)"/.exec(html)![1]!.replaceAll('&amp;', '&');
    const url = new URL(action);
    expect(url.origin + url.pathname).toBe('https://accounts.example/api/auth/guest/explorer');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      client_id: 'client',
      redirect_uri: `${APP}/auth/guest`,
      resource: 'https://app.example/api',
    });
    expect(await sent(page, { [guestTokenStorageKey('liveplanner')]: 'a.b.c' })).toBe('a.b.c');
  });

  it('goes on with nothing to prove when the app keeps none, or storage is blocked', async () => {
    expect(await sent(await call(routes(), path), {})).toBe('');
    expect(await sent(await call(routes(), path), null)).toBe('');
  });

  it('presents no guest for someone signed in to the app', async () => {
    const page = await call(routes(), path, { headers: { Cookie: 'x_signed_in=1' } });
    expect(await sent(page, { [guestTokenStorageKey('liveplanner')]: 'a.b.c' })).toBe('');
  });

  it('goes to the Explorer on a deployment with no accounts site', async () => {
    expect((await call(routes(), path, {}, {})).headers.get('Location')).toBe('/explorer');
  });
});

describe('the renewal cookie and page', () => {
  it('sets the cookie for a minute on the guest door, Strict, and clears it', () => {
    expect(guestRenewalCookie('t.t.t')).toBe(
      `lw_guest_renewal=t.t.t; Path=/api/auth/guest; Max-Age=${GUEST_RENEWAL_COOKIE_MAX_AGE_SECONDS}; Secure; SameSite=Strict`,
    );
    expect(guestRenewalCookie(null, '/x/auth/guest')).toBe(
      'lw_guest_renewal=; Path=/x/auth/guest; Max-Age=0; Secure; SameSite=Strict',
    );
    expect(renewalToken(null)).toBeNull();
    expect(renewalToken('a.b.')).toBe('a.b.');
  });

  it('escapes what it writes into the page', async () => {
    const html = await guestRenewalPage('https://a.example/?x="<y>&z', 'a.b.c').text();
    expect(html).toContain('action="https://a.example/?x=&quot;&lt;y&gt;&amp;z"');
  });
});

describe('POST /api/auth/token when the accounts site is slow or bound (accounts.md "When the accounts site doesn\'t answer")', () => {
  const post = { method: 'POST', headers: { Cookie: 'x_refresh=r1' } };
  const setCookies = (res: Response) => res.headers.getSetCookie().join('\n');
  // AbortSignal.timeout runs on the runtime's own clock, not vitest's: the test fires it, and checks its budget.
  function stallClock() {
    const controller = new AbortController();
    const timeout = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(controller.signal);
    return {
      fire: () => controller.abort(new DOMException('timed out', 'TimeoutError')),
      budget: () => timeout.mock.calls[0]?.[0],
    };
  }

  it('answers 503 within the budget and keeps every cookie when the refresh stalls', async () => {
    const clock = stallClock();
    // A fetch that never answers on its own, only to its signal (the stall of 2026-11-15).
    fetchMock.mockImplementation(
      (_input, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(init.signal!.reason));
        }),
    );
    const pending = call(routes(), '/api/auth/token', post);
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(clock.budget()).toBe(TOKEN_REQUEST_TIMEOUT_MS);
    expect(TOKEN_REQUEST_TIMEOUT_MS).toBeLessThanOrEqual(8_000);
    clock.fire();
    const res = await pending;
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ error: 'accounts_unreachable' });
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(setCookies(res)).toBe('');
  });

  it('answers 503 with the cookies kept on a 5xx, a network error or a body that is not JSON', async () => {
    fetchMock.mockResolvedValueOnce(new Response('down', { status: 502 }));
    const bad = await call(routes(), '/api/auth/token', post);
    expect(bad.status).toBe(503);
    expect(setCookies(bad)).toBe('');
    fetchMock.mockRejectedValueOnce(new TypeError('network'));
    const offline = await call(routes(), '/api/auth/token', post);
    expect(offline.status).toBe(503);
    expect(setCookies(offline)).toBe('');
    for (const status of [408, 425, 429]) {
      // Turned away unused, it is asked once more (below), and turned away again.
      fetchMock
        .mockResolvedValueOnce(new Response('later', { status }))
        .mockResolvedValueOnce(new Response('later', { status }));
      const later = await call(routes(), '/api/auth/token', post);
      expect(later.status).toBe(503);
      expect(setCookies(later)).toBe('');
    }
    fetchMock.mockRejectedValueOnce('not an error');
    expect((await call(routes(), '/api/auth/token', post)).status).toBe(503);
    fetchMock.mockResolvedValueOnce(new Response('<html>', { status: 200 }));
    expect((await call(routes(), '/api/auth/token', post)).status).toBe(503);
  });

  it('still signs out on a 4xx from the accounts site, or an answer without a token', async () => {
    fetchMock.mockResolvedValueOnce(new Response('{"error":"invalid_grant"}', { status: 400 }));
    const res = await call(routes(), '/api/auth/token', post);
    expect(res.status).toBe(401);
    expect(setCookies(res)).toContain('x_refresh=;');
    expect(setCookies(res)).toContain('x_signed_in=0');
    fetchMock.mockResolvedValueOnce(Response.json({}));
    expect((await call(routes(), '/api/auth/token', post)).status).toBe(401);
  });

  // accounts.md "Two tabs refreshing at once".
  it('asks once more when a refresh lost a race, and keeps the session', async () => {
    const lost = () =>
      Response.json(
        { error: 'invalid_grant', error_description: 'invalid refresh token' },
        { status: 400 },
      );
    fetchMock
      .mockResolvedValueOnce(lost())
      .mockResolvedValueOnce(
        Response.json({ access_token: 'a.b.c', refresh_token: 'r2', expires_in: 900 }),
      );
    const res = await call(routes(), '/api/auth/token', post);
    expect(res.status).toBe(200);
    expect(setCookies(res)).toContain('x_refresh=r2');
    // A session that has ended is refused again, and signs out.
    fetchMock.mockClear();
    fetchMock.mockImplementation(async () => lost());
    const ended = await call(routes(), '/api/auth/token', post);
    expect(ended.status).toBe(401);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  // Work Tracker 1007: a refresh token whose session ended (a global sign-out from another app) is no sign-out of this
  // app alone, so the signed-out mark stays unset and the silent sign-in that follows still asks the accounts site.
  it('leaves the signed-out mark alone on a refused refresh, so the silent sign-in still asks', async () => {
    fetchMock.mockResolvedValueOnce(
      Response.json(
        { error: 'invalid_grant', error_description: 'session not found' },
        { status: 400 },
      ),
    );
    const res = await call(routes(), '/api/auth/token', post);
    expect(res.status).toBe(401);
    expect(setCookies(res)).not.toContain('x_signed_out=');
    expect(setCookies(res)).not.toContain('x_silent=');
    const bounce = await call(routes(), '/api/auth/silent?return=%2Fdocument%2Fd1', {
      headers: { Cookie: 'x_signed_in=0' },
    });
    expect(bounce.status).toBe(302);
    expect(bounce.headers.get('location')).toMatch(
      /^https:\/\/accounts\.example\/api\/auth\/oauth2\/authorize\?.*prompt=none/,
    );
  });

  it('goes through the ACCOUNTS binding when there is one, the public route only when it throws', async () => {
    const id = jwt({ sub: 'u' });
    const bound = vi.fn(async (_input: string, _init?: RequestInit) => tokenResponse(id));
    const res = await call(routes(), '/api/auth/token', post, {
      ...ENV,
      ACCOUNTS: { fetch: bound },
    });
    expect(res.status).toBe(200);
    expect(bound.mock.calls[0]?.[0]).toBe('https://accounts.example/api/auth/oauth2/token');
    expect(fetchMock).not.toHaveBeenCalled();

    fetchMock.mockResolvedValueOnce(tokenResponse(id));
    const broken = vi.fn(async (_input: string, _init?: RequestInit): Promise<Response> => {
      throw new Error('no such service');
    });
    const fallback = await call(routes(), '/api/auth/token', post, {
      ...ENV,
      ACCOUNTS: { fetch: broken },
    });
    expect(fallback.status).toBe(200);
    expect(broken).toHaveBeenCalledOnce();
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it('never falls back to the public route once the request timed out', async () => {
    const clock = stallClock();
    const stalled = vi.fn(
      (_input: string, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(init.signal!.reason));
        }),
    );
    const pending = call(routes(), '/api/auth/token', post, {
      ...ENV,
      ACCOUNTS: { fetch: stalled },
    });
    await vi.waitFor(() => expect(stalled).toHaveBeenCalled());
    clock.fire();
    expect((await pending).status).toBe(503);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('swaps the code and signs out through the binding too', async () => {
    const bound = vi.fn(
      async (_input: string, _init?: RequestInit) => new Response('{}', { status: 500 }),
    );
    const env = { ...ENV, ACCOUNTS: { fetch: bound } };
    const signedOut = await call(
      routes(),
      '/api/auth/sign-out?return=/a',
      { method: 'POST', headers: { Cookie: 'x_refresh=r1' } },
      env,
    );
    expect(signedOut.status).toBe(200);
    expect(bound.mock.calls[0]?.[0]).toBe('https://accounts.example/api/auth/end-session');
    const pkce = encodeUtf8PkceCookie({ state: 's', verifier: 'v', returnTo: '/a' });
    const back = await call(
      routes(),
      '/api/auth/callback?code=c&state=s',
      { headers: { Cookie: `x_pkce=${pkce}` } },
      env,
    );
    expect(back.headers.get('Location')).toBe('/sign-in?error=failed');
    expect(bound.mock.calls[1]?.[0]).toBe('https://accounts.example/api/auth/oauth2/token');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

// accounts.md "When the accounts site doesn't answer": asked once more only when the token was never used (Work Tracker
// 2037).
describe('POST /api/auth/token asks once more only when the accounts site turned it away unused', () => {
  const post = { method: 'POST', headers: { Cookie: 'x_refresh=r1' } };
  const setCookies = (res: Response) => res.headers.getSetCookie().join('\n');
  const notReady = () => Response.json({ error: AUTH_NOT_READY }, { status: 503 });
  const rotated = () =>
    Response.json({ access_token: 'a.b.c', refresh_token: 'r2', expires_in: 900 });
  const sentTokens = () =>
    fetchMock.mock.calls.map(([, init]) =>
      new URLSearchParams(String(init?.body)).get('refresh_token'),
    );

  it.each([
    ['its sign-in not set up yet', notReady],
    ['too many requests', () => new Response('slow down', { status: 429 })],
    ['too early', () => new Response('', { status: 425 })],
    ['asked too slowly', () => new Response('', { status: 408 })],
  ])('refreshes on the second ask after %s, with the same token', async (_, first) => {
    fetchMock.mockResolvedValueOnce(first()).mockResolvedValueOnce(rotated());
    const res = await call(routes(), '/api/auth/token', post);
    expect(res.status).toBe(200);
    expect(setCookies(res)).toContain('x_refresh=r2');
    expect(sentTokens()).toEqual(['r1', 'r1']);
  });

  it('answers 503 and keeps the cookies when the second ask is turned away too', async () => {
    fetchMock.mockImplementation(async () => notReady());
    const res = await call(routes(), '/api/auth/token', post);
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ error: 'accounts_unreachable' });
    expect(setCookies(res)).toBe('');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it.each([
    ['a 5xx', () => new Response('{"error":"internal_error"}', { status: 500 })],
    [
      'a 503 for something else',
      () => Response.json({ error: 'storage_unavailable' }, { status: 503 }),
    ],
    ['a 503 whose body is not JSON', () => new Response('down', { status: 503 })],
    ['a 503 with no body', () => new Response(null, { status: 503 })],
  ])('never asks again after %s, which may have used the token', async (_, first) => {
    fetchMock.mockResolvedValueOnce(first()).mockResolvedValueOnce(rotated());
    const res = await call(routes(), '/api/auth/token', post);
    expect(res.status).toBe(503);
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it('never asks again after a network error', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('network')).mockResolvedValueOnce(rotated());
    expect((await call(routes(), '/api/auth/token', post)).status).toBe(503);
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it('still signs out when the second ask is refused', async () => {
    fetchMock
      .mockResolvedValueOnce(notReady())
      .mockResolvedValueOnce(Response.json({ error: 'invalid_grant' }, { status: 400 }));
    const res = await call(routes(), '/api/auth/token', post);
    expect(res.status).toBe(401);
    expect(setCookies(res)).toContain('x_refresh=;');
  });

  it('swaps a code turned away unused on the second ask', async () => {
    const pkce = encodeUtf8PkceCookie({ state: 's', verifier: 'v', returnTo: '/a' });
    fetchMock.mockResolvedValueOnce(notReady()).mockResolvedValueOnce(rotated());
    const back = await call(routes(), '/api/auth/callback?code=c&state=s', {
      headers: { Cookie: `x_pkce=${pkce}` },
    });
    expect(back.headers.get('Location')).toBe('/a');
    expect(setCookies(back)).toContain('x_refresh=r2');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

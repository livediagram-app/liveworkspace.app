// Signing in on liveworkspace.app, then opening a file in an app from the Explorer (Work Tracker 2003), end to end in
// a stand-in browser: a cookie jar per site with real expiry, each tab's sessionStorage per origin, the page's
// referrer, the app's real boot script (silentSignInBootScript) and its real /api/auth routes (createAppAuth), against
// a stand-in accounts site that answers `prompt=none` (and `max_age`) as Better Auth's provider does. The same shared
// code serves every app (livediagram, liveplanner, livedocuments, livedesign, livehuddle, liveknowledge), so the flow
// is the same in each; liveplanner's names stand for them here.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createAppAuth } from './app-auth';
import { decodePkceCookie, encodePkceCookie } from './pkce-cookie';
import { normalisedReturnPath } from './return-path';
import { silentCookiesForHint, silentSignInBootScript, SILENT_RETRY_GLOBAL } from './silent';

const LW = 'https://www.liveworkspace.app';
const APP = 'https://liveplanner.app';
const PLAN = `${APP}/project/p1`;

// ---------- The accounts site ----------------------------------------------------------------------------------
type Accounts = ReturnType<typeof accountsSite>;
function accountsSite() {
  const sessions = new Map<string, { createdAt: number }>();
  const codes = new Map<string, string>();
  const refresh = new Map<string, string>();
  let next = 0;
  const id = (p: string) => `${p}${(next += 1)}`;
  let reachable = true;
  const b64 = (o: unknown) =>
    btoa(JSON.stringify(o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const tokens = (sid: string) => {
    const rt = id('rt');
    refresh.set(rt, sid);
    const auth_time = Math.floor(sessions.get(sid)!.createdAt / 1000);
    return Response.json({
      access_token: `at-${sid}`,
      refresh_token: rt,
      id_token: `h.${b64({ sub: 'u1', given_name: 'Thomas', auth_time })}.s`,
      expires_in: 900,
    });
  };
  const cookieOf = (req: Request, name: string) =>
    (req.headers.get('cookie') ?? '')
      .split('; ')
      .find((c) => c.startsWith(`${name}=`))
      ?.slice(name.length + 1) ?? null;
  async function handle(req: Request): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname === '/api/auth/oauth2/authorize') {
      const sid = cookieOf(req, 'lw_session');
      const session = sid ? sessions.get(sid) : undefined;
      const maxAge = url.searchParams.get('max_age');
      const fresh =
        maxAge === null ||
        (Number(maxAge) > 0 && Date.now() - session!.createdAt <= Number(maxAge) * 1000);
      const back = new URL(url.searchParams.get('redirect_uri')!);
      back.searchParams.set('state', url.searchParams.get('state')!);
      if (url.searchParams.get('prompt') !== 'none')
        throw new Error('only prompt=none is stood in for');
      if (session && fresh) {
        const code = id('code');
        codes.set(code, sid!);
        back.searchParams.set('code', code);
      } else back.searchParams.set('error', 'login_required');
      return new Response(null, { status: 302, headers: { location: back.toString() } });
    }
    if (url.pathname === '/api/auth/oauth2/token') {
      if (!reachable) return new Response('down', { status: 503 });
      const form = new URLSearchParams(await req.text());
      if (form.get('grant_type') === 'authorization_code') {
        const sid = codes.get(form.get('code')!);
        codes.delete(form.get('code')!);
        return sid ? tokens(sid) : new Response('invalid_grant', { status: 400 });
      }
      const sid = refresh.get(form.get('refresh_token')!);
      return sid && sessions.has(sid)
        ? tokens(sid)
        : new Response('invalid_grant', { status: 400 });
    }
    if (url.pathname === '/api/auth/end-session' && req.method === 'POST') {
      if (!reachable) return new Response('down', { status: 503 });
      const sid = refresh.get(((await req.json()) as { token: string }).token);
      if (sid) sessions.delete(sid);
      return Response.json({ ticket: 'tk' });
    }
    if (url.pathname === '/api/auth/end-session') {
      return new Response(null, {
        status: 302,
        headers: {
          location: url.searchParams.get('post_logout_redirect_uri')!,
          'set-cookie': 'lw_session=; Path=/; Max-Age=0',
          'referrer-policy': 'no-referrer',
        },
      });
    }
    return new Response('not found', { status: 404 });
  }
  return {
    handle,
    signIn: () => {
      const sid = id('s');
      sessions.set(sid, { createdAt: Date.now() });
      return sid;
    },
    sessions,
    setReachable: (on: boolean) => {
      reachable = on;
    },
  };
}

// ---------- The app's Worker ----------------------------------------------------------------------------------
function appWorker(accounts: Accounts) {
  const auth = createAppAuth<Record<string, unknown>>({
    app: 'liveplanner',
    hintCookie: 'lp_signed_in',
    pkceCookie: 'lp_pkce',
    refreshCookie: 'lp_refresh',
    safeReturnPath: (v) => normalisedReturnPath(v, '/explorer/home'),
    encodePkce: encodePkceCookie,
    decodePkce: decodePkceCookie,
    json: (body, init) => Response.json(body, init),
    notFound: () => new Response('nf', { status: 404 }),
    rateLimited: () => new Response('rl', { status: 429 }),
    clientRateKey: () => 'k',
    reportSignIn: async () => undefined,
  });
  const env = {
    ACCOUNTS_URL: LW,
    ACCOUNTS_CLIENT_ID: 'local-liveplanner',
    ACCOUNTS_CLIENT_SECRET: 's',
    API_RESOURCE: `${APP}/api`,
    ACCOUNTS: {
      fetch: (input: RequestInfo, init?: RequestInit) => accounts.handle(new Request(input, init)),
    },
  };
  return (req: Request) =>
    auth.handleAuth(
      req,
      env as never,
      new URL(req.url).pathname.split('/').filter(Boolean),
      () => {},
    );
}

const BOOT = silentSignInBootScript({
  apiBase: '/api',
  cookies: silentCookiesForHint('lp_signed_in'),
  skipPaths: ['/sign-in', '/auth'],
});

// ---------- The browser ---------------------------------------------------------------------------------------
type Cookie = { value: string; expires: number; path: string };
function browser(accounts: Accounts) {
  const app = appWorker(accounts);
  const jar = new Map<string, Map<string, Cookie>>();
  const site = (url: string) => new URL(url).host;
  const store = (url: string) => {
    let s = jar.get(site(url));
    if (!s) jar.set(site(url), (s = new Map()));
    return s;
  };
  const live = (url: string) => {
    const path = new URL(url).pathname;
    return [...store(url)].filter(
      ([, c]) =>
        c.expires > Date.now() &&
        (path === c.path || path.startsWith(`${c.path}/`) || c.path === '/'),
    );
  };
  const header = (url: string) =>
    live(url)
      .map(([k, c]) => `${k}=${c.value}`)
      .join('; ');
  const pageCookies = (url: string) =>
    live(url)
      .filter(([k]) => !['lp_refresh', 'lp_pkce', 'lp_silent_pkce', 'lw_session'].includes(k))
      .map(([k, c]) => `${k}=${c.value}`)
      .join('; ');
  function setCookies(url: string, res: Response) {
    for (const raw of res.headers.getSetCookie()) {
      const [pair, ...attrs] = raw.split('; ');
      const eq = pair!.indexOf('=');
      const maxAge = attrs.find((a) => a.startsWith('Max-Age='));
      const path = attrs.find((a) => a.startsWith('Path='))?.slice(5) ?? '/';
      const expires = maxAge ? Date.now() + Number(maxAge.slice(8)) * 1000 : Infinity;
      store(url).set(pair!.slice(0, eq), { value: pair!.slice(eq + 1), expires, path });
    }
  }
  let appPageLoads = 0;
  let appBounces = 0;

  // A request and every redirect after it, as a top-level navigation; answers the page it lands on and its referrer.
  async function navigate(
    url: string,
    referrer: string,
  ): Promise<{ url: string; referrer: string }> {
    let policy = 'strict-origin-when-cross-origin';
    for (let hops = 0; hops < 20; hops += 1) {
      const req = new Request(url, { headers: { cookie: header(url) } });
      const res = url.startsWith(LW) ? await accounts.handle(req) : await app(req);
      setCookies(url, res);
      policy = res.headers.get('referrer-policy') ?? policy;
      const location = res.headers.get('location');
      if (res.status !== 302 || !location) break;
      url = new URL(location, url).toString();
    }
    // The referrer the page reads: the page that started the navigation, as the last policy on the way allows.
    const from = referrer ? new URL(referrer) : null;
    const to = new URL(url);
    const seen =
      !from || policy === 'no-referrer'
        ? ''
        : from.origin === to.origin
          ? referrer
          : `${from.origin}/`;
    return { url, referrer: seen };
  }

  // A tab: its sessionStorage per origin and the page it shows.
  function tab() {
    const storage = new Map<string, Map<string, string>>();
    let shown = { url: 'about:blank', signedIn: false };
    async function load(url: string, referrer: string): Promise<void> {
      for (let loads = 0; loads < 10; loads += 1) {
        const landed = await navigate(url, referrer);
        url = landed.url;
        if (!url.startsWith(APP) || new URL(url).pathname.startsWith('/api/')) {
          shown = { url, signedIn: false };
          return;
        }
        appPageLoads += 1;
        const went = runBoot(url, landed.referrer);
        if (went) {
          appBounces += 1;
          referrer = url;
          url = new URL(went, url).toString();
          continue;
        }
        // The page's code: no hint, a guest; a hint, its first token answer, and the retry after a refused one.
        if (!/(?:^|; )lp_signed_in=1/.test(pageCookies(url))) {
          shown = { url, signedIn: false };
          return;
        }
        const res = await app(
          new Request(`${APP}/api/auth/token`, {
            method: 'POST',
            headers: { cookie: header(`${APP}/api/auth/token`) },
          }),
        );
        setCookies(`${APP}/api/auth/token`, res);
        if (res.ok) {
          shown = { url, signedIn: true };
          return;
        }
        const again = retry?.();
        if (!again) {
          shown = { url, signedIn: false };
          return;
        }
        appBounces += 1;
        referrer = url;
        url = new URL(again, url).toString();
      }
      throw new Error('the page kept bouncing');
    }
    let retry: (() => string | null) | null = null;
    function runBoot(url: string, referrer: string): string | null {
      const at = new URL(url);
      let s = storage.get(at.origin);
      if (!s) storage.set(at.origin, (s = new Map()));
      const items = s;
      const went: string[] = [];
      const win: Record<string, unknown> = {
        sessionStorage: {
          getItem: (k: string) => items.get(k) ?? null,
          setItem: (k: string, v: string) => void items.set(k, v),
          removeItem: (k: string) => void items.delete(k),
        },
        stop: () => {},
        addEventListener: () => {},
      };
      win.self = win;
      win.top = win;
      const doc = {
        cookie: pageCookies(url),
        referrer,
        visibilityState: 'visible',
        addEventListener: () => {},
        documentElement: { style: {}, setAttribute: () => {} },
      };
      const loc = {
        protocol: at.protocol,
        host: at.host,
        pathname: at.pathname,
        search: at.search,
        hash: at.hash,
        replace: (to: string) => void went.push(to),
        reload: () => {},
      };
      const nav = {
        cookieEnabled: true,
        webdriver: false,
        userAgent: 'Mozilla/5.0 (iPhone) Safari/604.1',
      };
      new Function('window', 'document', 'location', 'navigator', BOOT)(win, doc, loc, nav);
      retry = () => {
        doc.cookie = pageCookies(url);
        const fn = win[SILENT_RETRY_GLOBAL] as (() => unknown) | undefined;
        return fn?.() === true ? (went[0] ?? null) : null;
      };
      return went[0] ?? null;
    }
    return {
      open: (url: string, referrer = '') => load(url, referrer),
      shown: () => shown,
      // The Explorer on liveworkspace.app opening a file (`location.assign`): the same tab, from the Explorer.
      openFromExplorer: () => load(PLAN, `${LW}/explorer/home`),
    };
  }

  return {
    tab,
    // Signing in on liveworkspace.app: its session cookie (Domain liveworkspace.app, SameSite=Lax), as the sign-in
    // pages leave it.
    setCookie: (url: string, name: string, value: string) => {
      store(url).set(name, { value, expires: Infinity, path: '/' });
    },
    signInOnLiveworkspace: () => {
      store(LW).set('lw_session', { value: accounts.signIn(), expires: Infinity, path: '/' });
    },
    // The app's Sign Out: its API, then the hop it answers (or straight to the landing page).
    async signOutHere(open: (url: string) => Promise<void>) {
      const req = new Request(`${APP}/api/auth/sign-out?return=/`, {
        method: 'POST',
        headers: { cookie: header(`${APP}/api/auth/sign-out`) },
      });
      const res = await app(req);
      setCookies(`${APP}/api/auth/sign-out`, res);
      const { next } = (await res.json()) as { next: string | null };
      await open(next ?? `${APP}/`);
    },
    counts: () => ({ appPageLoads, appBounces }),
    cookie: (url: string, name: string) => live(url).find(([k]) => k === name)?.[1].value ?? null,
  };
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(Date.UTC(2026, 11, 23, 9, 0, 0));
});
afterEach(() => vi.useRealTimers());
const wait = (seconds: number) => vi.setSystemTime(Date.now() + seconds * 1000);

describe('signed in on liveworkspace.app, then a file opened from the Explorer', () => {
  it('opens signed in on a first ever visit to the app', async () => {
    const accounts = accountsSite();
    const b = browser(accounts);
    b.signInOnLiveworkspace();
    const t = b.tab();
    await t.openFromExplorer();
    expect(t.shown()).toEqual({ url: PLAN, signedIn: true });
    // One bounce, and the page it lands on asks nothing more.
    expect(b.counts()).toEqual({ appPageLoads: 2, appBounces: 1 });
    // Reloaded, and opened again from the Explorer: signed in, with no bounce.
    await t.open(PLAN, PLAN);
    await t.openFromExplorer();
    expect(t.shown().signedIn).toBe(true);
    expect(b.counts()).toEqual({ appPageLoads: 4, appBounces: 1 });
  });

  it('opens signed in straight after the app sent a signed-out visitor home as a guest (the card)', async () => {
    const accounts = accountsSite();
    const b = browser(accounts);
    const t = b.tab();
    // The app first, signed out: one bounce, back as a guest, and the guard up.
    await t.open(PLAN);
    expect(t.shown()).toEqual({ url: PLAN, signedIn: false });
    expect(b.cookie(APP, 'lp_silent')).toBe('1');
    // Sign in on liveworkspace.app in under a minute, as on a phone, then open the plan from the Explorer: in the
    // same tab, then in a new tab too.
    b.signInOnLiveworkspace();
    wait(40);
    await t.openFromExplorer();
    expect(t.shown()).toEqual({ url: PLAN, signedIn: true });
    const other = b.tab();
    await other.openFromExplorer();
    expect(other.shown()).toEqual({ url: PLAN, signedIn: true });
  });

  it('opens signed in in a new tab straight after a guest bounce in another', async () => {
    const accounts = accountsSite();
    const b = browser(accounts);
    await b.tab().open(PLAN);
    b.signInOnLiveworkspace();
    wait(15);
    const t = b.tab();
    await t.open(PLAN, `${LW}/explorer/home`);
    expect(t.shown()).toEqual({ url: PLAN, signedIn: true });
  });

  it('never bounces the page a bounce lands back on again, however soon', async () => {
    const accounts = accountsSite();
    const b = browser(accounts);
    const t = b.tab();
    await t.open(PLAN);
    // One bounce out and back: the stopped page and the page it lands on.
    expect(b.counts()).toEqual({ appPageLoads: 2, appBounces: 1 });
    // Reloaded at once, and again after the guard: the tab's mark holds while nothing could have changed.
    await t.open(PLAN, PLAN);
    wait(30);
    await t.open(PLAN, PLAN);
    expect(b.counts()).toEqual({ appPageLoads: 4, appBounces: 1 });
    expect(t.shown().signedIn).toBe(false);
  });

  it('after signing out of the app (everywhere), signs in again with the next liveworkspace sign-in', async () => {
    const accounts = accountsSite();
    const b = browser(accounts);
    b.signInOnLiveworkspace();
    const t = b.tab();
    await t.openFromExplorer();
    expect(t.shown().signedIn).toBe(true);
    await b.signOutHere((url) => t.open(url, PLAN));
    // Signed out: the liveworkspace session is gone too, and the landing page doesn't bounce to learn that.
    expect(accounts.sessions.size).toBe(0);
    expect(t.shown()).toEqual({ url: `${APP}/`, signedIn: false });
    // Opened again before signing in anywhere: stays signed out, with no loop.
    wait(20);
    await t.openFromExplorer();
    expect(t.shown().signedIn).toBe(false);
    // Signed in again on liveworkspace.app straight away: the file opens signed in.
    b.signInOnLiveworkspace();
    wait(30);
    await t.openFromExplorer();
    expect(t.shown()).toEqual({ url: PLAN, signedIn: true });
  });

  it('after signing out of the app alone, stays out of the old session but takes a newer one', async () => {
    const accounts = accountsSite();
    const b = browser(accounts);
    b.signInOnLiveworkspace();
    const t = b.tab();
    await t.openFromExplorer();
    expect(t.shown().signedIn).toBe(true);
    // The accounts site doesn't answer the sign-out: only the app signs out, and the liveworkspace session lives on.
    accounts.setReachable(false);
    wait(5);
    await b.signOutHere((url) => t.open(url, PLAN));
    accounts.setReachable(true);
    expect(accounts.sessions.size).toBe(1);
    expect(b.cookie(APP, 'lp_signed_out')).toMatch(/^t\d+$/);
    // Opened from the Explorer, in this tab and a new one, with the old session: still signed out.
    wait(60);
    await t.openFromExplorer();
    expect(t.shown()).toEqual({ url: PLAN, signedIn: false });
    const other = b.tab();
    await other.openFromExplorer();
    expect(other.shown().signedIn).toBe(false);
    // A new sign-in on liveworkspace.app since: it carries over, and the mark goes.
    wait(30);
    b.signInOnLiveworkspace();
    wait(20);
    await t.openFromExplorer();
    expect(t.shown()).toEqual({ url: PLAN, signedIn: true });
    expect(b.cookie(APP, 'lp_signed_out')).toBeNull();
  });

  it('keeps someone signed out who signed out of the app alone before the mark named a time', async () => {
    const accounts = accountsSite();
    const b = browser(accounts);
    // An old mark, `2`, from before 2026-12-23: no bounce at all until the next sign-in to the app.
    b.setCookie(APP, 'lp_signed_out', '2');
    b.signInOnLiveworkspace();
    const t = b.tab();
    await t.openFromExplorer();
    expect(t.shown()).toEqual({ url: PLAN, signedIn: false });
    expect(b.counts()).toEqual({ appPageLoads: 1, appBounces: 0 });
  });
});

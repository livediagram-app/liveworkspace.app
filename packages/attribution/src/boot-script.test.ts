import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import { firstTouchBootScript } from './boot-script';
import { firstTouchFromCookies } from './first-touch';
import { signupChannelFromCookies } from './channels';

type Page = {
  url: string;
  referrer?: string;
  cookies?: string[];
  prefs?: string | null;
  gpc?: boolean;
  dnt?: string;
  framed?: boolean;
  userAgent?: string;
};

// A page just enough for the script: a cookie jar that keeps name=value and the last attributes written, the
// address, history and a click listener.
function load(page: Page, preferencesKey: string | null = 'livediagram:user-preferences:v1') {
  const url = new URL(page.url);
  const jar = new Map<string, string>();
  for (const c of page.cookies ?? []) {
    const [name, value] = c.split('=');
    jar.set(name!, value!);
  }
  const written: string[] = [];
  let clickListener: ((ev: { target: unknown }) => void) | null = null;
  const location = {
    get href() {
      return url.href;
    },
    get search() {
      return url.search;
    },
    get pathname() {
      return url.pathname;
    },
    get hostname() {
      return url.hostname;
    },
    get host() {
      return url.host;
    },
    get protocol() {
      return url.protocol;
    },
    get hash() {
      return url.hash;
    },
  };
  const document = {
    referrer: page.referrer ?? '',
    get cookie() {
      return [...jar].map(([k, v]) => `${k}=${v}`).join('; ');
    },
    set cookie(value: string) {
      written.push(value);
      const [pair] = value.split(';');
      const eq = pair!.indexOf('=');
      jar.set(pair!.slice(0, eq), pair!.slice(eq + 1));
    },
    addEventListener: (type: string, fn: (ev: { target: unknown }) => void) => {
      if (type === 'click') clickListener = fn;
    },
  };
  const window: Record<string, unknown> = {
    localStorage: { getItem: () => page.prefs ?? null },
  };
  window.top = page.framed ? {} : window;
  window.self = window;
  const history = {
    state: null,
    replaceState: (_s: unknown, _t: string, next: string) => {
      const n = new URL(next, url);
      url.search = n.search;
    },
  };
  runInNewContext(firstTouchBootScript({ enabled: true, preferencesKey }), {
    window,
    document,
    location,
    history,
    navigator: {
      userAgent: page.userAgent ?? 'Mozilla/5.0',
      webdriver: false,
      globalPrivacyControl: page.gpc,
      doNotTrack: page.dnt,
    },
    URL,
    URLSearchParams,
    encodeURIComponent,
    decodeURIComponent,
    JSON,
    String,
  });
  const click = (href: string) => {
    const a = { nodeName: 'A', href, parentNode: null };
    clickListener?.({ target: a });
    return a.href;
  };
  return { jar, written, url, cookieHeader: document.cookie, click };
}

describe('firstTouchBootScript', () => {
  it('is empty when the build has telemetry off', () => {
    expect(firstTouchBootScript({ enabled: false, preferencesKey: null })).toBe('');
  });

  it('refuses an unsafe preferences key', () => {
    expect(() => firstTouchBootScript({ enabled: true, preferencesKey: "x');" })).toThrow();
  });

  it('keeps the Made With link on the registrable domain', () => {
    const page = load({
      url: 'https://www.livediagram.app/?utm_source=made-with&utm_medium=badge&utm_campaign=livediagram',
      referrer: 'https://example.com/post',
    });
    expect(page.written).toHaveLength(1);
    expect(page.written[0]).toContain(';domain=livediagram.app');
    expect(page.written[0]).toContain(';secure');
    expect(page.written[0]).toContain(';max-age=7776000');
    expect(firstTouchFromCookies(page.cookieHeader)).toEqual({
      source: 'made-with',
      medium: 'badge',
      campaign: 'livediagram',
      ref: '',
      referrer: 'example.com',
      landing: '',
    });
    expect(signupChannelFromCookies(page.cookieHeader)).toBe('MadeWith');
  });

  it('never overwrites a first touch', () => {
    const page = load({
      url: 'https://www.livediagram.app/?utm_source=producthunt',
      cookies: [`lw_first_touch=${encodeURIComponent('h=www.google.com')}`],
    });
    expect(page.written).toHaveLength(0);
    expect(signupChannelFromCookies(page.cookieHeader)).toBe('Search');
  });

  it('reads the landing: a share link, a comparison page, a direct visit', () => {
    expect(
      signupChannelFromCookies(
        load({ url: 'https://www.livediagram.app/document/shared?s=abc' }).cookieHeader,
      ),
    ).toBe('Share');
    expect(
      signupChannelFromCookies(
        load({
          url: 'https://www.liveplanner.app/alternatives/trello',
          referrer: 'https://www.google.com/',
        }).cookieHeader,
      ),
    ).toBe('Comparison');
    expect(
      signupChannelFromCookies(load({ url: 'https://www.livedesign.app/' }).cookieHeader),
    ).toBe('Direct');
  });

  it("ignores the page's own address as a referrer, and keeps a dev port's cookie to its host", () => {
    const page = load({
      url: 'http://localhost:3100/features',
      referrer: 'http://localhost:3100/',
    });
    expect(page.written[0]).not.toContain('domain=');
    expect(page.written[0]).not.toContain('secure');
    expect(signupChannelFromCookies(page.cookieHeader)).toBe('Direct');
  });

  it.each([
    ['Global Privacy Control', { gpc: true }],
    ['Do Not Track', { dnt: '1' }],
    ['the app opt-out', { prefs: JSON.stringify({ telemetryEnabled: false }) }],
    ['a frame', { framed: true }],
    ['a crawler', { userAgent: 'Googlebot/2.1' }],
  ] as const)('keeps nothing under %s', (_name, extra) => {
    const page = load({ url: 'https://www.livediagram.app/?utm_source=producthunt', ...extra });
    expect(page.written).toHaveLength(0);
    expect(page.click('https://www.liveplanner.app/')).toBe('https://www.liveplanner.app/');
  });

  it('carries the first touch to another of the sites, and only there', () => {
    const page = load({ url: 'https://www.liveworkspace.app/?utm_source=producthunt' }, null);
    const carried = page.click('https://www.livediagram.app/new');
    expect(new URL(carried).searchParams.get('lw_ft')).toBe('s=producthunt');
    expect(page.click('https://example.com/')).toBe('https://example.com/');
    expect(page.click('https://www.liveworkspace.app/pricing')).toBe(
      'https://www.liveworkspace.app/pricing',
    );
    expect(page.click('https://liveplanner.app.evil.com/')).toBe(
      'https://liveplanner.app.evil.com/',
    );
    // A tagged link, such as the Made With badge's, speaks for itself.
    const badge =
      'https://www.livediagram.app/?utm_source=made-with&utm_medium=badge&utm_campaign=livedesign';
    expect(page.click(badge)).toBe(badge);
  });

  it('adopts a carried first touch and takes it out of the address', () => {
    const page = load({
      url: 'https://www.livediagram.app/new?lw_ft=s%3Dproducthunt&x=1',
      referrer: 'https://www.liveworkspace.app/',
    });
    expect(signupChannelFromCookies(page.cookieHeader)).toBe('ProductHunt');
    expect(page.url.search).toBe('?x=1');
  });

  it('keeps its own first touch over a carried one, and still cleans the address', () => {
    const page = load({
      url: 'https://www.livediagram.app/?lw_ft=s%3Dproducthunt',
      cookies: [`lw_first_touch=${encodeURIComponent('k=share')}`],
    });
    expect(page.written).toHaveLength(0);
    expect(signupChannelFromCookies(page.cookieHeader)).toBe('Share');
    expect(page.url.search).toBe('');
  });

  it('counts a landing from another of the sites with nothing carried as CrossApp', () => {
    const page = load({
      url: 'https://www.livediagram.app/',
      referrer: 'https://www.liveworkspace.app/',
    });
    expect(signupChannelFromCookies(page.cookieHeader)).toBe('CrossApp');
  });
});

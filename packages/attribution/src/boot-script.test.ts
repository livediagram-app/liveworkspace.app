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
  // The cookie choice: `1` accepted (the default, so the capture itself is what a test reads), `0` declined, null none.
  consent?: '1' | '0' | null;
};

// A page just enough for the script: a cookie jar that keeps name=value and the last attributes written, the
// address, history and a click listener.
function load(
  page: Page,
  preferencesKey: string | readonly string[] | null = 'livediagram:user-preferences:v1',
  quietPaths?: RegExp,
) {
  const url = new URL(page.url);
  const jar = new Map<string, string>();
  const consent = page.consent === undefined ? '1' : page.consent;
  if (consent !== null) jar.set('lw_consent', consent);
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
  const attributes = new Map<string, string>();
  const document = {
    documentElement: { setAttribute: (k: string, v: string) => void attributes.set(k, v) },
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
  const prefs = new Map<string, string>();
  if (page.prefs != null) {
    const keys =
      typeof preferencesKey === 'string' ? [preferencesKey] : [...(preferencesKey ?? [])];
    for (const key of keys) prefs.set(key, page.prefs);
  }
  const window: Record<string, unknown> = {
    localStorage: { getItem: (k: string) => prefs.get(k) ?? null },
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
  runInNewContext(firstTouchBootScript({ enabled: true, preferencesKey, quietPaths }), {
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
    RegExp,
  });
  const click = (href: string) => {
    const a = { nodeName: 'A', href, parentNode: null };
    clickListener?.({ target: a });
    return a.href;
  };
  const commit = () => (window.__lwFirstTouch as (() => void) | undefined)?.();
  return {
    jar,
    written,
    url,
    prefs,
    get cookieHeader() {
      return document.cookie;
    },
    click,
    commit,
    state: () => attributes.get('data-lw-consent'),
    quiet: () => attributes.has('data-lw-consent-quiet'),
    hasCommit: () => typeof window.__lwFirstTouch === 'function',
  };
}

describe('firstTouchBootScript', () => {
  it('is empty when the build has telemetry off', () => {
    expect(firstTouchBootScript({ enabled: false, preferencesKey: null })).toBe('');
  });

  it('refuses an unsafe preferences key', () => {
    expect(() => firstTouchBootScript({ enabled: true, preferencesKey: "x');" })).toThrow();
  });

  it('keeps a tagged link on the registrable domain', () => {
    const page = load({
      url: 'https://www.livediagram.app/?utm_source=producthunt&utm_medium=launch&utm_campaign=livediagram',
      referrer: 'https://example.com/post',
    });
    expect(page.written).toHaveLength(1);
    expect(page.written[0]).toContain(';domain=livediagram.app');
    expect(page.written[0]).toContain(';secure');
    expect(page.written[0]).toContain(';max-age=7776000');
    expect(firstTouchFromCookies(page.cookieHeader)).toEqual({
      source: 'producthunt',
      medium: 'launch',
      campaign: 'livediagram',
      ref: '',
      referrer: 'example.com',
      landing: '',
    });
    expect(signupChannelFromCookies(page.cookieHeader)).toBe('ProductHunt');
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
    ['our own test browser', { userAgent: 'Mozilla/5.0 Chrome/143.0 LiveworkspaceBot/1.0' }],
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
    // A tagged link speaks for itself.
    const tagged = 'https://www.livediagram.app/?utm_source=newsletter&utm_campaign=december';
    expect(page.click(tagged)).toBe(tagged);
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

  it('takes a list of preference keys and refuses an unsafe one in it', () => {
    expect(() =>
      firstTouchBootScript({ enabled: true, preferencesKey: ['ok:key', "x');"] }),
    ).toThrow();
    const page = load(
      { url: 'https://www.liveworkspace.app/', prefs: '{"telemetryEnabled":false}' },
      ['liveworkspace:telemetry-choice:v1', 'livediagram:user-preferences:v1'],
    );
    expect(page.state()).toBe('off');
    expect(page.written).toHaveLength(0);
  });
});

// The cookie choice (liveworkspace/docs/specs/008-telemetry/telemetry.md "Consent first", Work Tracker 1946).
describe('firstTouchBootScript under the cookie choice', () => {
  const PH = 'https://www.livediagram.app/?utm_source=producthunt';

  it('marks the page and keeps nothing before the choice, then keeps the landing on Accept', () => {
    const page = load({ url: PH, consent: null });
    expect(page.state()).toBe('ask');
    expect(page.written).toHaveLength(0);
    expect(page.cookieHeader).not.toContain('lw_first_touch');
    // Nothing to carry yet.
    expect(page.click('https://www.liveplanner.app/')).toBe('https://www.liveplanner.app/');
    page.commit();
    expect(signupChannelFromCookies(page.cookieHeader)).toBe('ProductHunt');
    expect(page.written).toHaveLength(1);
    expect(new URL(page.click('https://www.liveplanner.app/')).searchParams.get('lw_ft')).toBe(
      's=producthunt',
    );
  });

  it('holds a carried first touch until Accept, and still cleans the address', () => {
    const page = load({
      url: 'https://www.livediagram.app/new?lw_ft=s%3Dproducthunt',
      consent: null,
    });
    expect(page.url.search).toBe('');
    expect(page.written).toHaveLength(0);
    page.commit();
    expect(signupChannelFromCookies(page.cookieHeader)).toBe('ProductHunt');
  });

  it('takes a first touch kept before the choice out of the jar, and puts it back only on Accept', () => {
    const page = load({
      url: PH,
      consent: null,
      cookies: [`lw_first_touch=${encodeURIComponent('h=www.google.com')}`],
    });
    expect(page.cookieHeader).not.toMatch(/lw_first_touch=[^;]/);
    expect(page.written.every((c) => c.includes('max-age=0'))).toBe(true);
    page.commit();
    // The original first touch, not this landing.
    expect(signupChannelFromCookies(page.cookieHeader)).toBe('Search');
  });

  it('keeps nothing after Decline, and deletes a first touch kept before', () => {
    const page = load({
      url: PH,
      consent: '0',
      cookies: [`lw_first_touch=${encodeURIComponent('h=www.google.com')}`],
    });
    expect(page.state()).toBe('denied');
    expect(page.hasCommit()).toBe(false);
    expect(page.cookieHeader).not.toMatch(/lw_first_touch=[^;]/);
    expect(page.written.every((c) => c.includes('max-age=0'))).toBe(true);
    expect(page.click('https://www.liveplanner.app/')).toBe('https://www.liveplanner.app/');
  });

  it('writes at once when accepted before', () => {
    const page = load({ url: PH, consent: '1' });
    expect(page.state()).toBe('granted');
    expect(page.hasCommit()).toBe(false);
    expect(signupChannelFromCookies(page.cookieHeader)).toBe('ProductHunt');
  });

  it.each([
    ['the events opt-out', { prefs: JSON.stringify({ telemetryEnabled: false }) }],
    ['Global Privacy Control', { gpc: true }],
  ] as const)('honours %s over an Accept, and deletes the cookie kept before', (_name, extra) => {
    const page = load({
      url: PH,
      consent: '1',
      cookies: [`lw_first_touch=${encodeURIComponent('h=www.google.com')}`],
      ...extra,
    });
    expect(page.state()).toBe('off');
    expect(page.hasCommit()).toBe(false);
    expect(page.cookieHeader).not.toMatch(/lw_first_touch=[^;]/);
  });

  it('checks the opt-out again when Accept comes', () => {
    const page = load({ url: PH, consent: null });
    page.prefs.set('livediagram:user-preferences:v1', JSON.stringify({ telemetryEnabled: false }));
    page.commit();
    expect(page.state()).toBe('off');
    expect(page.written).toHaveLength(0);
  });

  it('marks an embed opened in its own tab quiet, and still holds its landing for Accept', () => {
    const EMBED = /^\/embed(?:\/|$)/;
    const embed = load(
      { url: 'https://www.livediagram.app/embed/abc', consent: null },
      undefined,
      EMBED,
    );
    expect(embed.quiet()).toBe(true);
    expect(embed.state()).toBe('ask');
    expect(embed.written).toHaveLength(0);
    embed.commit();
    expect(signupChannelFromCookies(embed.cookieHeader)).toBe('Embed');
    const doc = load(
      { url: 'https://www.livediagram.app/document/abc', consent: null },
      undefined,
      EMBED,
    );
    expect(doc.quiet()).toBe(false);
  });
});

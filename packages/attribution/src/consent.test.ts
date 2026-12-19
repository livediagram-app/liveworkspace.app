import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  chooseConsent,
  closeConsent,
  consentOff,
  cookieDomainOf,
  forgetAnalytics,
  hasAnalyticsConsent,
  pageConsentState,
  readConsent,
  reopenConsent,
} from './consent';

// A page just enough for the choice: a cookie jar that honours max-age=0, `<html>`'s attributes, local storage and
// the boot script's commit.
type PageStub = {
  host?: string;
  protocol?: string;
  cookies?: string[];
  stored?: Record<string, string>;
  state?: string | null;
};

function stubPage({
  host = 'www.livediagram.app',
  protocol = 'https:',
  cookies = [],
  stored = {},
  state = null,
}: PageStub = {}) {
  const jar = new Map<string, string>();
  for (const c of cookies) {
    const eq = c.indexOf('=');
    jar.set(c.slice(0, eq), c.slice(eq + 1));
  }
  const written: string[] = [];
  const attrs = new Map<string, string>();
  if (state) attrs.set('data-lw-consent', state);
  const store = new Map(Object.entries(stored));
  const commit = vi.fn();
  vi.stubGlobal('document', {
    get cookie() {
      return [...jar].map(([k, v]) => `${k}=${v}`).join('; ');
    },
    set cookie(value: string) {
      written.push(value);
      const [pair] = value.split(';');
      const eq = pair!.indexOf('=');
      if (/max-age=0(;|$)/.test(value)) jar.delete(pair!.slice(0, eq));
      else jar.set(pair!.slice(0, eq), pair!.slice(eq + 1));
    },
    documentElement: {
      getAttribute: (k: string) => attrs.get(k) ?? null,
      setAttribute: (k: string, v: string) => void attrs.set(k, v),
      removeAttribute: (k: string) => void attrs.delete(k),
    },
  });
  vi.stubGlobal('window', {
    location: { hostname: host, protocol },
    localStorage: {
      get length() {
        return store.size;
      },
      key: (i: number) => [...store.keys()][i] ?? null,
      removeItem: (k: string) => void store.delete(k),
    },
    __lwFirstTouch: commit,
  });
  return { jar, written, attrs, store, commit };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('readConsent', () => {
  it('reads the choice from a Cookie header among others', () => {
    expect(readConsent('a=1; lw_consent=1; b=2')).toBe('granted');
    expect(readConsent('lw_consent=0')).toBe('denied');
    expect(readConsent('lw_consent=yes; x_lw_consent=1')).toBeNull();
    expect(readConsent('')).toBeNull();
  });

  it('is nothing where there is no document', () => {
    expect(readConsent()).toBeNull();
    expect(hasAnalyticsConsent()).toBe(false);
    expect(pageConsentState()).toBeNull();
    // Nothing throws without a page.
    chooseConsent('granted');
    forgetAnalytics();
    consentOff();
    reopenConsent();
    closeConsent();
  });
});

describe('cookieDomainOf', () => {
  it('shares bare and www., and keeps a dev host or an address to itself', () => {
    expect(cookieDomainOf('www.livediagram.app')).toBe(';domain=livediagram.app');
    expect(cookieDomainOf('liveworkspace.app')).toBe(';domain=liveworkspace.app');
    expect(cookieDomainOf('localhost')).toBe('');
    expect(cookieDomainOf('127.0.0.1')).toBe('');
  });
});

describe('hasAnalyticsConsent', () => {
  it('holds after Accept, and not while the person has events off, whatever was accepted before', () => {
    stubPage({ cookies: ['lw_consent=1'], state: 'granted' });
    expect(hasAnalyticsConsent()).toBe(true);
    // The boot script marked the page off (the browser's signal, the app's preferences): the earlier Accept keeps
    // nothing (telemetry.md "Consent first").
    stubPage({ cookies: ['lw_consent=1'], state: 'off' });
    expect(hasAnalyticsConsent()).toBe(false);
    // The signed-in account's setting read after the page loaded turns it off too.
    stubPage({ cookies: ['lw_consent=1'], state: 'granted' });
    consentOff();
    expect(hasAnalyticsConsent()).toBe(false);
  });
});

describe('chooseConsent', () => {
  it('Accept remembers the choice for a year and writes the first touch the boot script holds', () => {
    const page = stubPage({ state: 'ask' });
    chooseConsent('granted');
    expect(page.written[0]).toBe(
      'lw_consent=1;path=/;max-age=31536000;samesite=lax;secure;domain=livediagram.app',
    );
    expect(page.commit).toHaveBeenCalledTimes(1);
    expect(page.attrs.get('data-lw-consent')).toBe('granted');
    expect(hasAnalyticsConsent()).toBe(true);
  });

  it('Decline remembers it and deletes the first touch and every last-active-day stamp', () => {
    const page = stubPage({
      host: 'localhost',
      protocol: 'http:',
      state: 'granted',
      cookies: ['lw_consent=1', 'lw_first_touch=s%3Dph'],
      stored: {
        'livediagram:v2:last-active-day': '2026-12-17',
        'liveplanner:v2:last-active-day': '2026-12-01',
        'livediagram:user-preferences:v1': '{}',
      },
    });
    chooseConsent('denied');
    expect(page.commit).not.toHaveBeenCalled();
    expect(page.jar.get('lw_consent')).toBe('0');
    expect(page.jar.has('lw_first_touch')).toBe(false);
    expect([...page.store.keys()]).toEqual(['livediagram:user-preferences:v1']);
    expect(page.attrs.get('data-lw-consent')).toBe('denied');
    expect(readConsent()).toBe('denied');
  });

  it('closes the notice opened again, and leaves a page that keeps nothing off', () => {
    const page = stubPage({ state: 'off' });
    reopenConsent();
    expect(page.attrs.get('data-lw-consent-open')).toBe('1');
    chooseConsent('granted');
    expect(page.attrs.get('data-lw-consent')).toBe('off');
    expect(page.attrs.has('data-lw-consent-open')).toBe(false);
  });
});

describe('consentOff and closeConsent', () => {
  it('turns the page off and forgets what was kept', () => {
    const page = stubPage({
      state: 'granted',
      cookies: ['lw_first_touch=d%3D1'],
      stored: { 'liveworkspace:v2:last-active-day': '2026-12-17' },
    });
    consentOff();
    expect(page.attrs.get('data-lw-consent')).toBe('off');
    expect(page.jar.has('lw_first_touch')).toBe(false);
    expect(page.store.size).toBe(0);
    expect(pageConsentState()).toBe('off');
  });

  it('closes without changing the choice', () => {
    const page = stubPage({ state: 'granted', cookies: ['lw_consent=1'] });
    reopenConsent();
    closeConsent();
    expect(page.attrs.has('data-lw-consent-open')).toBe(false);
    expect(page.jar.get('lw_consent')).toBe('1');
  });
});

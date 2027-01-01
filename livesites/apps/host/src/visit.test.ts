import { describe, expect, it } from 'vitest';
import type { Address } from './hostname';
import { visitOf } from './visit';

// docs/specs/040-publishing/site-dashboard.md "What is counted". The headers are what Chromium sends between pages served
// with this host's own policy: a sandboxed page's link names nothing and reads as cross-site.
const UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36';
const ENV = { APP_HOST: 'www.livesites.app' };
const FREE: Address = {
  kind: 'free',
  name: 'bakery',
  key: 'bakery.livesites.app',
  prefix: '/live/bakery',
  rest: '/menu',
};
const CUSTOM: Address = { kind: 'custom', host: 'www.bakery.co.uk' };
const page = { status: 200, headers: new Headers({ 'content-type': 'text/html; charset=utf-8' }) };

const ask = (
  address: Address,
  headers: Record<string, string> = {},
  { method = 'GET', answer = page, path = '/menu?ref=newsletter#x' } = {},
) => {
  const url =
    address.kind === 'free'
      ? `https://www.livesites.app/live/bakery${path}`
      : `https://www.bakery.co.uk${path}`;
  return visitOf(
    new Request(url, { method, headers: { 'user-agent': UA, ...headers } }),
    answer,
    address,
    ENV,
  );
};

describe.each([
  ['a free address', FREE],
  ['a custom domain', CUSTOM],
] as const)('a view on %s', (_name, address) => {
  it('is a visit when the person went there directly', () =>
    expect(ask(address, { 'sec-fetch-site': 'none', 'sec-fetch-dest': 'document' })).toEqual({
      page: '/menu',
      visit: true,
      from: null,
    }));

  it('is a visit from another website, kept by its name only', () =>
    expect(
      ask(address, {
        referer: 'https://user:secret@www.Harbour-Market.example:8443/stalls?id=7&email=a@b.c#top',
        'sec-fetch-site': 'cross-site',
      }),
    ).toEqual({ page: '/menu', visit: true, from: 'harbour-market.example' }));

  it('is a visit from a browser that says nothing of where it came from', () =>
    expect(ask(address)).toEqual({ page: '/menu', visit: true, from: null }));

  it('counts a page the browser already had (304)', () =>
    expect(ask(address, {}, { answer: { ...page, status: 304 } })).not.toBeNull());

  it('is not counted for anything but a page opened by a person', () => {
    expect(ask(address, {}, { method: 'HEAD' })).toBeNull();
    expect(ask(address, {}, { answer: { ...page, status: 404 } })).toBeNull();
    expect(
      ask(
        address,
        {},
        { answer: { status: 200, headers: new Headers({ 'content-type': 'text/css' }) } },
      ),
    ).toBeNull();
    expect(ask(address, {}, { answer: { status: 200, headers: new Headers() } })).toBeNull();
    expect(ask(address, { 'sec-fetch-dest': 'iframe' })).toBeNull();
    expect(ask(address, { 'sec-purpose': 'prefetch;prerender' })).toBeNull();
    expect(ask(address, { purpose: 'prefetch' })).toBeNull();
    expect(ask(address, { 'x-moz': 'prefetch' })).toBeNull();
    expect(ask(address, { 'x-purpose': 'preview' })).toBeNull();
    expect(ask(address, { 'user-agent': 'Mozilla/5.0 (compatible; Googlebot/2.1)' })).toBeNull();
  });

  it('caps a very long address', () =>
    expect(ask(address, {}, { path: `/${'a'.repeat(5000)}` })!.page).toHaveLength(200));

  it('reads no name from a hostile or unreadable referrer', () => {
    for (const referer of [
      'https://203.0.113.9/path',
      'http://[2001:db8::1]/',
      'https://2130706433/',
      'https://localhost/x',
      'android-app://com.example.mail/',
      `https://${'a.'.repeat(300)}example/`,
      `https://example.com/${'x'.repeat(10_000)}`,
      'https://under~score.example/',
    ])
      expect(ask(address, { referer })).toEqual({ page: '/menu', visit: true, from: null });
    expect(ask(address, { referer: 'not a url' })).toEqual({
      page: '/menu',
      visit: true,
      from: null,
    });
  });
});

describe("moving between a site's own pages", () => {
  it('is never another visit on a custom domain', () => {
    expect(
      ask(CUSTOM, { referer: 'https://www.bakery.co.uk/', 'sec-fetch-site': 'same-origin' }),
    ).toEqual({ page: '/menu', visit: false, from: null });
    expect(ask(CUSTOM, { 'sec-fetch-site': 'same-origin' })!.visit).toBe(false);
  });

  it('is never another visit on a free address, whose sandboxed pages name nothing', () => {
    expect(ask(FREE, { 'sec-fetch-site': 'cross-site' })).toEqual({
      page: '/menu',
      visit: false,
      from: null,
    });
    // One that does name itself (a browser without the sandbox's rule).
    expect(ask(FREE, { referer: 'https://www.livesites.app/live/bakery/' })!.visit).toBe(false);
    expect(ask(FREE, { referer: 'https://www.livesites.app/live/bakery' })!.visit).toBe(false);
  });

  it('a hidden link from another website is a visit on a custom domain only', () =>
    expect(ask(CUSTOM, { 'sec-fetch-site': 'cross-site' })).toEqual({
      page: '/menu',
      visit: true,
      from: null,
    }));
});

describe('a look from the app', () => {
  it('is not counted, on either address', () => {
    const editor = 'https://www.livesites.app/site/abc';
    expect(ask(FREE, { referer: editor, 'sec-fetch-site': 'same-origin' })).toBeNull();
    expect(ask(FREE, { 'sec-fetch-site': 'same-origin' })).toBeNull();
    expect(ask(CUSTOM, { referer: 'https://www.livesites.app/' })).toBeNull();
    // Another free site whose name starts the same is not this one.
    expect(ask(FREE, { referer: 'https://www.livesites.app/live/bakery-two/' })).toBeNull();
  });
});

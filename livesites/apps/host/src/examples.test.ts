import { EXAMPLE_SITE_NAMES } from '@livesites/api-schema/publish';
import { EXAMPLE_SITE_DOCS } from '@livesites/example-sites';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Env } from './env';
import { handle } from './index';
import { clearLookupCache } from './lookup';
import { ctx, TestHTMLRewriter } from './testing';

// The three example sites the landing page links to (docs/specs/040-publishing/hosting.md "Example sites"), built from
// their documents and asked of the host: an address, page, link, picture or font that stops working fails here.

const ORIGIN = 'https://www.livesites.app';
const touched = () => {
  throw new Error('an example site reads no storage');
};
/** Bindings that fail when used: an example is answered from the deploy alone. */
const env = {
  SITES_KV: { get: touched },
  SITES_BUCKET: { get: touched, head: touched },
  COUNTS: new Proxy({}, { get: touched }),
  SITES_DOMAIN: 'livesites.app',
  APP_HOST: 'www.livesites.app',
} as unknown as Env;
const ask = (path: string, init: RequestInit = {}) =>
  handle(new Request(`${ORIGIN}${path}`, init), env, ctx);

beforeEach(() => {
  clearLookupCache();
  vi.stubGlobal('HTMLRewriter', TestHTMLRewriter);
});
afterEach(() => vi.unstubAllGlobals());

const attributes = (html: string, name: string) =>
  [...html.matchAll(new RegExp(` ${name}="([^"]*)"`, 'g'))].map((m) => m[1]!);

describe.each(EXAMPLE_SITE_NAMES)('the example site %s', (name) => {
  const base = `/live/${name}`;
  const routes = EXAMPLE_SITE_DOCS[name].site.pages.map((p) => p.route);

  it('opens every page, and every link and file on each', async () => {
    const wanted = new Set<string>();
    for (const route of routes) {
      const res = await ask(`${base}${route}`);
      expect(res.status, route).toBe(200);
      expect(res.headers.get('Content-Type'), route).toMatch(/^text\/html/);
      const html = await res.text();
      const urls = [
        ...attributes(html, 'href'),
        ...attributes(html, 'src'),
        ...attributes(html, 'srcset').map((s) => s.split(' ')[0]!),
      ];
      for (const url of urls) {
        if (url.startsWith('#')) expect(html, `${route} ${url}`).toContain(`id="${url.slice(1)}"`);
        else if (url.startsWith('/')) wanted.add(url.split('#')[0]!);
        // The one place outside: livesites itself (and the page's own canonical address).
        else expect(url, route).toMatch(/^https:\/\/www\.livesites\.app\//);
      }
    }
    for (const url of wanted) {
      expect(url).toMatch(new RegExp(`^${base}/`));
      const res = await ask(url);
      expect(res.status, url).toBe(200);
      for (const [, file] of (res.headers.get('Content-Type') ?? '').startsWith('text/css')
        ? (await res.text()).matchAll(/url\((\/[^)]+)\)/g)
        : [])
        expect((await ask(file!)).status, file).toBe(200);
    }
  });

  it('is kept out of search engines, asks for nothing and takes nothing', async () => {
    for (const route of routes) {
      const res = await ask(`${base}${route}`);
      expect(res.headers.get('X-Robots-Tag')).toBe('noindex');
      const html = await res.text();
      expect(html).toContain('<meta name="robots" content="noindex">');
      expect(html).not.toMatch(/<(form|input|textarea|select|button|script src)\b/);
      expect(html).not.toMatch(/mailto:|tel:|well-known\/report/);
    }
    expect((await ask(`${base}/sitemap.xml`)).status).toBe(404);
    const post = await ask(`${base}/_contact/s1`, { method: 'POST', body: 'a=b' });
    expect(post.status).toBe(405);
    expect(post.headers.get('Allow')).toBe('GET, HEAD');
  });

  it('answers the address without its slash, an old form of a page and a page it has not got', async () => {
    const bare = await ask(base);
    expect([bare.status, bare.headers.get('Location')]).toEqual([301, `${base}/`]);
    const slash = await ask(`${base}${routes[1]}/?a=1`);
    expect([slash.status, slash.headers.get('Location')]).toEqual([301, `${base}${routes[1]}?a=1`]);
    const gone = await ask(`${base}/nothing-here`);
    expect(gone.status).toBe(404);
    expect(await gone.text()).toContain(`href="${base}/"`);
    expect((await ask(`${base}/a%2fb`)).status).toBe(400);
  });

  it('is revalidated by its content, in the sandbox every free address is in', async () => {
    const first = await ask(`${base}/`);
    expect(first.headers.get('Content-Security-Policy')).toMatch(/^sandbox /);
    const again = await ask(`${base}/`, {
      headers: { 'If-None-Match': first.headers.get('ETag')! },
    });
    expect(again.status).toBe(304);
    const head = await ask(`${base}/`, { method: 'HEAD' });
    expect([head.status, await head.text()]).toEqual([200, '']);
  });

  it('serves its font across the sandbox, kept for good', async () => {
    const html = await (await ask(`${base}/`)).text();
    const font = /href="([^"]+\.woff2)"/.exec(html)![1]!;
    const res = await ask(font);
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe('*');
    expect(res.headers.get('Cache-Control')).toContain('immutable');
    expect(new TextDecoder().decode((await res.arrayBuffer()).slice(0, 4))).toBe('wOF2');
  });
});

it('leaves every other name to the lookup', async () => {
  const get = vi.fn(async () => null);
  const other = { ...env, SITES_KV: { get } } as unknown as Env;
  for (const name of ['harbour', 'northwind-2', 'constructor'])
    expect((await handle(new Request(`${ORIGIN}/live/${name}/`), other, ctx)).status).toBe(404);
  expect(get).toHaveBeenCalledTimes(3);
});

// A free address's answers under `/live/<name>` (docs/specs/040-publishing/hosting.md "Serving under `/live/<name>`").
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { prefixCss, prefixPath, prefixSrcset, underPrefix } from './rewrite';
import { TestHTMLRewriter } from './testing';

const P = '/live/bakery';

beforeEach(() => vi.stubGlobal('HTMLRewriter', TestHTMLRewriter));
afterEach(() => vi.unstubAllGlobals());

describe('the paths it prefixes', () => {
  it('prefixes a root path only', () => {
    expect(prefixPath('/', P)).toBe('/live/bakery/');
    expect(prefixPath('/menu?a=1#b', P)).toBe('/live/bakery/menu?a=1#b');
    for (const v of [
      '//cdn.test/a',
      'https://x.test/',
      'menu',
      '#top',
      'mailto:a@b.test',
      'data:x',
      '',
    ])
      expect(prefixPath(v, P)).toBe(v);
  });

  it('prefixes every srcset candidate, keeping its descriptor and spacing', () => {
    expect(prefixSrcset('/a 480w,/b 768w,  https://x.test/c 2x', P)).toBe(
      '/live/bakery/a 480w,/live/bakery/b 768w,  https://x.test/c 2x',
    );
  });

  it('prefixes CSS url()s, quoted or not, and leaves the rest', () => {
    expect(prefixCss(`a{b:url(/x)}c{d:url( '/y' )}e{f:url("//z")}g{h:url(data:i)}`, P)).toBe(
      `a{b:url(/live/bakery/x)}c{d:url('/live/bakery/y')}e{f:url("//z")}g{h:url(data:i)}`,
    );
  });
});

describe('underPrefix', () => {
  it('prefixes a root-path Location and leaves an absolute one', async () => {
    const rel = await underPrefix(
      new Response(null, { status: 301, headers: { Location: '/menu?a=1' } }),
      P,
      'GET',
    );
    expect(rel.headers.get('Location')).toBe('/live/bakery/menu?a=1');
    const abs = await underPrefix(Response.redirect('https://www.example.com/menu', 301), P, 'GET');
    expect(abs.headers.get('Location')).toBe('https://www.example.com/menu');
  });

  it('rewrites HTML and drops its length, and leaves a HEAD, a 304 and other types', async () => {
    const html = () =>
      new Response('<a href="/menu">M</a>', {
        headers: { 'Content-Type': 'text/html; charset=utf-8', 'Content-Length': '21' },
      });
    const page = await underPrefix(html(), P, 'GET');
    expect(page.headers.has('Content-Length')).toBe(false);
    expect(await page.text()).toBe('<a href="/live/bakery/menu">M</a>');
    const head = await underPrefix(html(), P, 'HEAD');
    expect(head.headers.get('Content-Length')).toBe('21');
    const notModified = await underPrefix(
      new Response(null, { status: 304, headers: { 'Content-Type': 'text/html' } }),
      P,
      'GET',
    );
    expect(notModified.status).toBe(304);
    const json = await underPrefix(
      new Response('{"u":"/menu"}', { headers: { 'Content-Type': 'application/json' } }),
      P,
      'GET',
    );
    expect(await json.text()).toBe('{"u":"/menu"}');
  });
});

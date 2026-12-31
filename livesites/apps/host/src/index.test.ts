import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { handle } from './index';
import { clearLookupCache } from './lookup';
import { resolvePath } from './paths';
import { ctx, testEnv, TestHTMLRewriter, type Stored } from './testing';

const SHA = 'a'.repeat(64);
const CODE = 'AbCdEfGhIjKlMnOpQrStUv';
const KV = {
  'host:bakery.livesites.app': { siteId: 's1' },
  'host:old-bakery.livesites.app': { redirect: 'bakery.livesites.app' },
  'host:www.bakery.co.uk': { siteId: 's1' },
  'site:s1': { state: 'live', buildId: 'b2', primary: 'bakery.livesites.app' },
  'host:gone.livesites.app': { siteId: 's2' },
  'site:s2': { state: 'unpublished', buildId: 'b1', primary: 'gone.livesites.app' },
  'host:bad.livesites.app': { siteId: 's3' },
  'site:s3': { state: 'taken-down', buildId: 'b1', primary: 'bad.livesites.app' },
  'host:held.livesites.app': { siteId: 's4' },
  'site:s4': { state: 'suspended', buildId: 'b1', primary: 'held.livesites.app' },
  'host:moved.livesites.app': { siteId: 's5' },
  'host:www.moved.com': { siteId: 's5' },
  'site:s5': { state: 'live', buildId: 'b1', primary: 'www.moved.com' },
};
const FILES: Record<string, Stored> = {
  'sites/s1/b2/index.html': {
    body: '<!doctype html><title>Home</title>',
    contentType: 'text/html; charset=utf-8',
    meta: { hash: 'h-home' },
  },
  'sites/s1/b2/menu/index.html': {
    body: '<p>Menu</p>',
    contentType: 'text/html; charset=utf-8',
    meta: { hash: 'h-menu' },
  },
  'sites/s1/b2/404.html': {
    body: '<p>Page not found</p>',
    contentType: 'text/html; charset=utf-8',
    meta: { hash: 'h-404' },
  },
  'sites/s1/b2/_assets/site.0123456789.css': {
    body: 'body{}',
    contentType: 'text/css; charset=utf-8',
  },
  'sites/s1/b2/robots.txt': { body: 'User-agent: *', contentType: 'text/plain; charset=utf-8' },
  [`sites/s1/media/${SHA}`]: { body: 'jpeg', contentType: 'image/jpeg', meta: { width: '2400' } },
  [`fonts/${SHA}.woff2`]: { body: 'woff2', contentType: 'font/woff2' },
  'sites/s5/b1/index.html': { body: 'moved', contentType: 'text/html; charset=utf-8' },
};

const get = (url: string, init: RequestInit = {}, env = testEnv(KV, FILES)) =>
  handle(new Request(url, init), env, ctx);

// A free address is a path on the app's host (hosting.md "Addresses"); a custom domain is its own host's root.
const BAKERY = 'https://www.livesites.app/live/bakery';

beforeEach(() => {
  clearLookupCache();
  vi.stubGlobal('HTMLRewriter', TestHTMLRewriter);
});
afterEach(() => vi.unstubAllGlobals());

describe('paths', () => {
  it('maps a path to a file, a picture, a font or a redirect', () => {
    expect(resolvePath('/')).toEqual({ kind: 'file', path: 'index.html' });
    expect(resolvePath('/menu')).toEqual({ kind: 'file', path: 'menu/index.html' });
    expect(resolvePath('/menu/')).toEqual({ kind: 'redirect', to: '/menu' });
    expect(resolvePath('/menu/index.html')).toEqual({ kind: 'redirect', to: '/menu' });
    expect(resolvePath('/index.html')).toEqual({ kind: 'redirect', to: '/' });
    expect(resolvePath('/sitemap.xml')).toEqual({ kind: 'file', path: 'sitemap.xml' });
    expect(resolvePath(`/_media/${SHA}/768`)).toEqual({ kind: 'media', sha: SHA, width: 768 });
    expect(resolvePath(`/_fonts/${SHA}.woff2`)).toEqual({ kind: 'font', sha: SHA });
    expect(resolvePath('/.well-known/report')).toEqual({ kind: 'report' });
  });

  it('refuses paths that climb out of a build', () => {
    expect(resolvePath('/../other/index.html')).toEqual({ kind: 'bad' });
    expect(resolvePath('/a/%2e%2e/b')).toEqual({ kind: 'bad' });
    expect(resolvePath('/a%2fb')).toEqual({ kind: 'bad' });
    expect(resolvePath('/%E0%A4%A')).toEqual({ kind: 'bad' });
  });
});

describe('the host', () => {
  it('serves a page with revalidating cache, an ETag and the security headers', async () => {
    const res = await get(`${BAKERY}/`);
    expect(res.status).toBe(200);
    expect(await res.text()).toContain('<title>Home</title>');
    expect(res.headers.get('content-type')).toBe('text/html; charset=utf-8');
    expect(res.headers.get('cache-control')).toBe('public, max-age=0, must-revalidate');
    expect(res.headers.get('etag')).toBe('"h-home"');
    const csp = res.headers.get('content-security-policy')!;
    expect(csp).toContain("default-src 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).not.toContain('unsafe-inline');
    // A free address's host is the app's: a site's path never sets its HSTS.
    expect(res.headers.has('strict-transport-security')).toBe(false);
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    expect(res.headers.get('referrer-policy')).toBe('strict-origin-when-cross-origin');
    // interest-cohort is a retired feature: Chrome logs a console warning on every page that names it.
    expect(res.headers.get('permissions-policy')).toBe('camera=(), microphone=(), geolocation=()');
  });

  it("sandboxes a free address, which shares the editor's origin, and never a custom domain", async () => {
    const free = (await get(`${BAKERY}/`)).headers.get('content-security-policy')!;
    expect(free.startsWith('sandbox allow-scripts allow-forms ')).toBe(true);
    expect(free).not.toContain('allow-same-origin');
    const custom = (await get('https://www.bakery.co.uk/')).headers.get('content-security-policy')!;
    expect(custom).not.toContain('sandbox');
    // A picture opened on its own, and the host's own pages, are sandboxed too.
    const picture = await get(`${BAKERY}/_media/${SHA}`);
    expect(picture.headers.get('content-security-policy')).toContain('sandbox');
    const none = await get('https://www.livesites.app/live/nobody/');
    expect(none.headers.get('content-security-policy')).toContain('sandbox');
  });

  it("lets a free address's sandboxed page read its own JSON, and nothing else across origins", async () => {
    const env = testEnv(KV, {
      ...FILES,
      'sites/s1/b2/docs/search.json': {
        body: '[]',
        contentType: 'application/json; charset=utf-8',
      },
    });
    const json = await get(`${BAKERY}/docs/search.json`, {}, env);
    expect(json.headers.get('access-control-allow-origin')).toBe('*');
    expect((await get(`${BAKERY}/`)).headers.has('access-control-allow-origin')).toBe(false);
    const custom = await get('https://www.bakery.co.uk/docs/search.json', {}, env);
    expect(custom.headers.has('access-control-allow-origin')).toBe(false);
  });

  it('never redirects to another host through a doubled slash', async () => {
    for (const path of ['//evil.example/', '//evil.example/index.html', '/\\evil.example/']) {
      const free = await get(`${BAKERY}${path}`);
      expect(free.status).toBe(301);
      expect(free.headers.get('location')).toBe('/live/bakery/evil.example');
      const custom = await get(`https://www.bakery.co.uk${path}`);
      expect(custom.headers.get('location')).toBe('/evil.example');
    }
  });

  it('answers 304 for a matching ETag and a body-less HEAD', async () => {
    const res = await get(`${BAKERY}/menu`, {
      headers: { 'If-None-Match': '"h-menu"' },
    });
    expect(res.status).toBe(304);
    const head = await get(`${BAKERY}/menu`, { method: 'HEAD' });
    expect(head.status).toBe(200);
    expect(await head.text()).toBe('');
  });

  it('caches hashed assets for a year', async () => {
    const res = await get(`${BAKERY}/_assets/site.0123456789.css`);
    expect(res.headers.get('cache-control')).toBe('public, max-age=31536000, immutable');
    expect(res.headers.get('content-type')).toBe('text/css; charset=utf-8');
  });

  it('drops a trailing slash and index.html with a 301, query kept', async () => {
    const res = await get(`${BAKERY}/menu/?a=1`);
    expect(res.status).toBe(301);
    expect(res.headers.get('location')).toBe('/live/bakery/menu?a=1');
    const custom = await get('https://www.bakery.co.uk/menu/?a=1');
    expect(custom.headers.get('location')).toBe('/menu?a=1');
  });

  it("serves the site's 404 page for a page it doesn't have", async () => {
    const res = await get(`${BAKERY}/nowhere`);
    expect(res.status).toBe(404);
    expect(await res.text()).toContain('Page not found');
    expect(res.headers.get('cache-control')).toBe('no-store');
  });

  it("answers an unknown address with the host's own page", async () => {
    const res = await get('https://www.livesites.app/live/nobody/');
    expect(res.status).toBe(404);
    expect(await res.text()).toContain("There's no site at this address.");
  });

  it('answers by state: unpublished 410, taken down 451, suspended 503', async () => {
    const gone = await get('https://www.livesites.app/live/gone/');
    expect(gone.status).toBe(410);
    expect(await gone.text()).toContain("This site isn't published at the moment.");
    const bad = await get('https://www.livesites.app/live/bad/menu');
    expect(bad.status).toBe(451);
    const text = await bad.text();
    expect(text).toContain("This site isn't available.");
    // The neutral page says nothing of why.
    expect(text).not.toMatch(/report|abuse|phishing/i);
    const held = await get('https://www.livesites.app/live/held/');
    expect(held.status).toBe(503);
    expect(held.headers.get('retry-after')).toBe('86400');
  });

  it('redirects a moved name to the new one, path kept', async () => {
    const res = await get('https://www.livesites.app/live/old-bakery/menu?x=1');
    expect(res.status).toBe(301);
    expect(res.headers.get('location')).toBe(`${BAKERY}/menu?x=1`);
  });

  it('sends the free address of a site with a live custom domain there', async () => {
    const res = await get('https://www.livesites.app/live/moved/menu');
    expect(res.status).toBe(301);
    expect(res.headers.get('location')).toBe('https://www.moved.com/menu');
    const custom = await get('https://www.moved.com/');
    expect(custom.status).toBe(200);
    expect(custom.headers.get('strict-transport-security')).toBe('max-age=31536000');
  });

  it('serves pictures at the widths a build names, and fonts to anyone', async () => {
    const pic = await get(`${BAKERY}/_media/${SHA}/768`);
    expect(pic.status).toBe(200);
    expect(pic.headers.get('cache-control')).toBe('public, max-age=31536000, immutable');
    expect(pic.headers.get('vary')).toBe('Accept');
    expect((await get(`${BAKERY}/_media/${SHA}/777`)).status).toBe(404);
    const font = await get(`${BAKERY}/_fonts/${SHA}.woff2`);
    expect(font.headers.get('content-type')).toBe('font/woff2');
    expect(font.headers.get('access-control-allow-origin')).toBe('*');
  });

  it('resizes through the Images binding when bound', async () => {
    const transform = vi.fn(() => ({
      output: async () => ({
        response: () => new Response('avif'),
        contentType: () => 'image/avif',
      }),
    }));
    const env = testEnv(KV, FILES, { IMAGES: { input: () => ({ transform }) } });
    const res = await get(
      `${BAKERY}/_media/${SHA}/1080`,
      { headers: { Accept: 'image/avif,image/webp' } },
      env,
    );
    expect(res.headers.get('content-type')).toBe('image/avif');
    expect(await res.text()).toBe('avif');
    expect(transform).toHaveBeenCalledWith({ width: 1080, fit: 'scale-down' });
  });

  it('cuts a favicon square and a shared picture to its card, whatever the browser accepts', async () => {
    const transform = vi.fn(() => ({
      output: async ({ format }: { format: string }) => ({
        response: () => new Response(format),
        contentType: () => format,
      }),
    }));
    const env = testEnv(KV, FILES, { IMAGES: { input: () => ({ transform }) } });
    const ask = { headers: { Accept: 'image/avif,image/webp' } };
    const icon = await get(`${BAKERY}/_media/${SHA}/icon`, ask, env);
    expect(icon.headers.get('content-type')).toBe('image/png');
    expect(icon.headers.get('cache-control')).toBe('public, max-age=31536000, immutable');
    expect(transform).toHaveBeenLastCalledWith({ width: 180, height: 180, fit: 'cover' });
    const card = await get(`${BAKERY}/_media/${SHA}/card`, ask, env);
    expect(card.headers.get('content-type')).toBe('image/jpeg');
    expect(transform).toHaveBeenLastCalledWith({
      width: 1200,
      height: 630,
      fit: 'cover',
      background: '#ffffff',
    });
    // With no Images binding the original stands in, and no other word is a shape.
    expect((await get(`${BAKERY}/_media/${SHA}/icon`)).status).toBe(200);
    expect((await get(`${BAKERY}/_media/${SHA}/poster`)).status).toBe(404);
  });

  it('serves the original, uncached and tagged so, when Images refuses a resize', async () => {
    const put = vi.fn(async () => undefined);
    vi.stubGlobal('caches', { default: { match: async () => undefined, put } });
    try {
      const transform = vi.fn(() => ({
        output: async () => {
          throw new Error('9422: transformation limit reached');
        },
      }));
      const env = testEnv(KV, FILES, { IMAGES: { input: () => ({ transform }) } });
      const res = await get(
        `${BAKERY}/_media/${SHA}/1080`,
        { headers: { Accept: 'image/avif,image/webp' } },
        env,
      );
      expect(res.status).toBe(200);
      expect(res.headers.get('content-type')).not.toBe('image/avif');
      expect(res.headers.get('etag')).toContain('-original');
      expect(put).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('refuses everything but GET and HEAD, except the report form', async () => {
    expect((await get(`${BAKERY}/`, { method: 'POST' })).status).toBe(405);
  });

  it('answers the report form on every address, even a taken-down one, and forwards a report', async () => {
    const form = await get('https://www.livesites.app/live/bad/.well-known/report');
    expect(form.status).toBe(200);
    expect(await form.text()).toContain('Report this site');
    const api = vi.fn(async (_r: Request) => new Response(null, { status: 202 }));
    const env = testEnv(KV, FILES, { API: { fetch: api } as unknown as Fetcher });
    const body = new URLSearchParams({
      reason: 'phishing',
      note: 'Asks for bank logins',
      email: '',
    });
    const res = await get(
      `${BAKERY}/.well-known/report`,
      {
        method: 'POST',
        body,
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'CF-Connecting-IP': '203.0.113.9',
        },
      },
      env,
    );
    expect(res.status).toBe(303);
    expect(res.headers.get('location')).toBe('/live/bakery/.well-known/report?sent=1');
    const sent = api.mock.calls[0]![0];
    expect(new URL(sent.url).pathname).toBe('/api/site-reports');
    expect(sent.headers.get('cf-connecting-ip')).toBe('203.0.113.9');
    expect(await sent.json()).toEqual({
      host: 'bakery.livesites.app',
      reason: 'phishing',
      note: 'Asks for bank logins',
      email: '',
    });
    const bad = await get(
      `${BAKERY}/.well-known/report`,
      { method: 'POST', body: new URLSearchParams({ reason: 'nope' }) },
      env,
    );
    expect(bad.status).toBe(400);
  });

  it('serves its own stylesheet for its own pages', async () => {
    const res = await get('https://www.livesites.app/live/anything/_host/host.css');
    expect(res.headers.get('content-type')).toBe('text/css; charset=utf-8');
  });

  // The address the status page checks (liveworkspace/docs/specs/009-status/status.md "Where the checks go").
  it('answers its stylesheet with no site of that name and nothing in storage', async () => {
    const url = 'https://www.livesites.app/live/status/_host/host.css';
    const res = await get(url, { method: 'HEAD' }, testEnv({}, {}));
    expect(res.status).toBe(200);
    expect(res.headers.get('cross-origin-resource-policy')).toBeNull();
  });

  it('redirects a bare /live/<name> to its slash, so relative paths resolve', async () => {
    const res = await get(`${BAKERY}?x=1`);
    expect(res.status).toBe(301);
    expect(res.headers.get('location')).toBe('/live/bakery/?x=1');
  });

  it('serves a custom domain at its root, and a free address only on the app host', async () => {
    const custom = await get('https://www.bakery.co.uk/menu');
    expect(await custom.text()).toBe('<p>Menu</p>');
    expect(custom.headers.get('strict-transport-security')).toBe('max-age=31536000');
    // /live/<name> on another host is that host's own path: no site has a page there.
    const elsewhere = await get('https://www.bakery.co.uk/live/bakery/menu');
    expect(elsewhere.status).toBe(404);
    // The app host's other paths are no free address.
    expect((await get('https://www.livesites.app/menu')).status).toBe(404);
  });

  it("puts a free address's root paths under its prefix, and leaves a custom domain's", async () => {
    const page =
      '<!doctype html><link rel="stylesheet" href="/_assets/site.css"><a href="/menu">Menu</a>' +
      '<a href="https://example.com/x">Out</a><a href="//cdn.test/y">Cdn</a><a href="#top">Top</a>' +
      '<img src="/_media/a/768" srcset="/_media/a/480 480w, /_media/a/768 768w">' +
      '<link rel="preload" as="image" href="/_media/a/768" imagesrcset="/_media/a/480 480w">' +
      '<form action="/_form/abc"></form><div data-docs-search="/docs/search.json" data-docs-root="/"></div>' +
      '<div style="background:url(/_media/b)"></div><style>.x{background:url("/_media/c")}</style>' +
      '<link rel="canonical" href="https://www.livesites.app/live/bakery/menu">';
    const files = {
      ...FILES,
      'sites/s1/b2/index.html': { body: page, contentType: 'text/html; charset=utf-8' },
      'sites/s1/b2/_assets/site.css': {
        body: "@font-face{src:url(/_fonts/f.woff2)}.h{background:url('/_media/d') ,url(data:x)}",
        contentType: 'text/css; charset=utf-8',
      },
    };
    const env = testEnv(KV, files);
    const html = await (await get(`${BAKERY}/`, {}, env)).text();
    expect(html).toContain('href="/live/bakery/_assets/site.css"');
    expect(html).toContain('href="/live/bakery/menu"');
    expect(html).toContain('href="https://example.com/x"');
    expect(html).toContain('href="//cdn.test/y"');
    expect(html).toContain('href="#top"');
    expect(html).toContain('src="/live/bakery/_media/a/768"');
    expect(html).toContain(
      'srcset="/live/bakery/_media/a/480 480w, /live/bakery/_media/a/768 768w"',
    );
    expect(html).toContain('imagesrcset="/live/bakery/_media/a/480 480w"');
    expect(html).toContain('action="/live/bakery/_form/abc"');
    expect(html).toContain('data-docs-search="/live/bakery/docs/search.json"');
    expect(html).toContain('data-docs-root="/live/bakery/"');
    expect(html).toContain('style="background:url(/live/bakery/_media/b)"');
    expect(html).toContain('url("/live/bakery/_media/c")');
    // Absolute URLs are the build's origin already.
    expect(html).toContain('href="https://www.livesites.app/live/bakery/menu"');
    const css = await get(`${BAKERY}/_assets/site.css`, {}, env);
    expect(css.headers.has('content-length')).toBe(false);
    expect(await css.text()).toBe(
      "@font-face{src:url(/live/bakery/_fonts/f.woff2)}.h{background:url('/live/bakery/_media/d') ,url(data:x)}",
    );
    // The same build at a custom domain's root keeps its paths.
    const custom = await (await get('https://www.bakery.co.uk/', {}, env)).text();
    expect(custom).toBe(page);
  });

  it("rewrites the host's own pages too, and names the free address by its URL", async () => {
    const none = await (await get('https://www.livesites.app/live/nobody/')).text();
    expect(none).toContain('href="/live/nobody/_host/host.css"');
    const report = await (await get(`${BAKERY}/.well-known/report`)).text();
    expect(report).toContain('<strong>livesites.app/live/bakery</strong>');
    expect(report).toContain('action="/live/bakery/.well-known/report"');
    expect(report).not.toContain('<strong>bakery.livesites.app</strong>');
    const thanks = await (await get(`${BAKERY}/.well-known/report?sent=1`)).text();
    expect(thanks).toContain('href="/live/bakery/"');
  });

  it("lets a custom domain's forms go on to the app's check page, and names Cloudflare on no page", async () => {
    const custom = await get('https://www.bakery.co.uk/menu');
    expect(custom.headers.get('Content-Security-Policy')).toContain(
      "form-action 'self' https://www.livesites.app;",
    );
    const free = (await get(`${BAKERY}/menu`)).headers.get('Content-Security-Policy')!;
    expect(free).toContain("form-action 'self';");
    for (const csp of [free, custom.headers.get('Content-Security-Policy')!])
      expect(csp).not.toContain('challenges.cloudflare.com');
  });

  it("takes the prefix off a same-host Referer, drops another site's, and never passes cookies on", async () => {
    const planner = vi.fn(async (_r: Request) => Response.json({ ok: true }));
    const env = testEnv(
      KV,
      {
        ...FILES,
        'sites/s1/b2/_host/forms.json': {
          body: JSON.stringify({ forms: { [CODE]: { multi: [], numbers: [], ticks: [] } } }),
          contentType: 'application/json',
        },
      },
      {
        PLANNER_API: { fetch: planner } as unknown as Fetcher,
        API: { fetch: async () => Response.json({ ok: true }) } as unknown as Fetcher,
      },
    );
    const post = (referer: string) =>
      get(
        `${BAKERY}/_form/${CODE}`,
        {
          method: 'POST',
          body: new URLSearchParams({ _section: 's1', 'cf-turnstile-response': 'tok' }),
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            Referer: referer,
            Cookie: 'lsite_signed_in=1',
          },
        },
        env,
      );
    const back = await post(`${BAKERY}/menu?a=1`);
    expect(back.status).toBe(303);
    expect(back.headers.get('location')).toBe('/live/bakery/menu?a=1#form-sent-s1');
    const other = await post('https://www.livesites.app/live/someone-else/page');
    expect(other.headers.get('location')).toBe('/live/bakery/#form-sent-s1');
    // A page at a doubled slash never sends the visitor to another host.
    const doubled = await post(`${BAKERY}//evil.example/x`);
    expect(doubled.headers.get('location')).toBe('/live/bakery/#form-sent-s1');
    expect(back.headers.get('access-control-allow-origin')).toBe(null);
    for (const [req] of planner.mock.calls) expect(req.headers.has('cookie')).toBe(false);
  });

  it("serves any host's /live/<name> locally, with no HSTS and no custom-domain redirect", async () => {
    const local = testEnv(KV, FILES, { LOCAL_HOSTS: 'true' });
    const page = await get('http://localhost:3820/live/bakery/menu', {}, local);
    expect(await page.text()).toBe('<p>Menu</p>');
    expect(page.headers.has('strict-transport-security')).toBe(false);
    const moved = await get('http://livesites.app/live/moved/', {}, local);
    expect(moved.status).toBe(200);
    const renamed = await get('http://localhost:3820/live/old-bakery/menu', {}, local);
    expect(renamed.headers.get('location')).toBe('http://localhost:3820/live/bakery/menu');
  });
});

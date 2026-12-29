import { beforeEach, describe, expect, it, vi } from 'vitest';
import worker, { handle } from './index';
import { clearLookupCache } from './lookup';
import { resolvePath } from './paths';
import { ctx, testEnv, type Stored } from './testing';

const SHA = 'a'.repeat(64);
const KV = {
  'host:bakery.livesites.app': { siteId: 's1' },
  'host:old-bakery.livesites.app': { redirect: 'bakery.livesites.app' },
  'host:www.bakery.co.uk': { siteId: 's1' },
  'site:s1': { state: 'live', buildId: 'b2', primary: 'bakery.livesites.app', hsts: 'free' },
  'host:gone.livesites.app': { siteId: 's2' },
  'site:s2': { state: 'unpublished', buildId: 'b1', primary: 'gone.livesites.app', hsts: 'free' },
  'host:bad.livesites.app': { siteId: 's3' },
  'site:s3': { state: 'taken-down', buildId: 'b1', primary: 'bad.livesites.app', hsts: 'free' },
  'host:held.livesites.app': { siteId: 's4' },
  'site:s4': { state: 'suspended', buildId: 'b1', primary: 'held.livesites.app', hsts: 'free' },
  'host:moved.livesites.app': { siteId: 's5' },
  'host:www.moved.com': { siteId: 's5' },
  'site:s5': { state: 'live', buildId: 'b1', primary: 'www.moved.com', hsts: 'custom' },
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

beforeEach(() => clearLookupCache());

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
    const res = await get('https://bakery.livesites.app/');
    expect(res.status).toBe(200);
    expect(await res.text()).toContain('<title>Home</title>');
    expect(res.headers.get('content-type')).toBe('text/html; charset=utf-8');
    expect(res.headers.get('cache-control')).toBe('public, max-age=0, must-revalidate');
    expect(res.headers.get('etag')).toBe('"h-home"');
    const csp = res.headers.get('content-security-policy')!;
    expect(csp).toContain("default-src 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).not.toContain('unsafe-inline');
    expect(res.headers.get('strict-transport-security')).toBe(
      'max-age=63072000; includeSubDomains; preload',
    );
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    expect(res.headers.get('referrer-policy')).toBe('strict-origin-when-cross-origin');
    // interest-cohort is a retired feature: Chrome logs a console warning on every page that names it.
    expect(res.headers.get('permissions-policy')).toBe('camera=(), microphone=(), geolocation=()');
  });

  it('answers 304 for a matching ETag and a body-less HEAD', async () => {
    const res = await get('https://bakery.livesites.app/menu', {
      headers: { 'If-None-Match': '"h-menu"' },
    });
    expect(res.status).toBe(304);
    const head = await get('https://bakery.livesites.app/menu', { method: 'HEAD' });
    expect(head.status).toBe(200);
    expect(await head.text()).toBe('');
  });

  it('caches hashed assets for a year', async () => {
    const res = await get('https://bakery.livesites.app/_assets/site.0123456789.css');
    expect(res.headers.get('cache-control')).toBe('public, max-age=31536000, immutable');
    expect(res.headers.get('content-type')).toBe('text/css; charset=utf-8');
  });

  it('drops a trailing slash and index.html with a 301, query kept', async () => {
    const res = await get('https://bakery.livesites.app/menu/?a=1');
    expect(res.status).toBe(301);
    expect(res.headers.get('location')).toBe('/menu?a=1');
  });

  it("serves the site's 404 page for a page it doesn't have", async () => {
    const res = await get('https://bakery.livesites.app/nowhere');
    expect(res.status).toBe(404);
    expect(await res.text()).toContain('Page not found');
    expect(res.headers.get('cache-control')).toBe('no-store');
  });

  it("answers an unknown address with the host's own page", async () => {
    const res = await get('https://nobody.livesites.app/');
    expect(res.status).toBe(404);
    expect(await res.text()).toContain("There's no site at this address.");
  });

  it('answers by state: unpublished 410, taken down 451, suspended 503', async () => {
    const gone = await get('https://gone.livesites.app/');
    expect(gone.status).toBe(410);
    expect(await gone.text()).toContain("This site isn't published at the moment.");
    const bad = await get('https://bad.livesites.app/menu');
    expect(bad.status).toBe(451);
    const text = await bad.text();
    expect(text).toContain("This site isn't available.");
    // The neutral page says nothing of why.
    expect(text).not.toMatch(/report|abuse|phishing/i);
    const held = await get('https://held.livesites.app/');
    expect(held.status).toBe(503);
    expect(held.headers.get('retry-after')).toBe('86400');
  });

  it('redirects a moved name to the new one, path kept', async () => {
    const res = await get('https://old-bakery.livesites.app/menu?x=1');
    expect(res.status).toBe(301);
    expect(res.headers.get('location')).toBe('https://bakery.livesites.app/menu?x=1');
  });

  it('sends the free address of a site with a live custom domain there', async () => {
    const res = await get('https://moved.livesites.app/menu');
    expect(res.status).toBe(301);
    expect(res.headers.get('location')).toBe('https://www.moved.com/menu');
    const custom = await get('https://www.moved.com/');
    expect(custom.status).toBe(200);
    expect(custom.headers.get('strict-transport-security')).toBe('max-age=31536000');
  });

  it('serves pictures at the widths a build names, and fonts to anyone', async () => {
    const pic = await get(`https://bakery.livesites.app/_media/${SHA}/768`);
    expect(pic.status).toBe(200);
    expect(pic.headers.get('cache-control')).toBe('public, max-age=31536000, immutable');
    expect(pic.headers.get('vary')).toBe('Accept');
    expect((await get(`https://bakery.livesites.app/_media/${SHA}/777`)).status).toBe(404);
    const font = await get(`https://bakery.livesites.app/_fonts/${SHA}.woff2`);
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
      `https://bakery.livesites.app/_media/${SHA}/1080`,
      { headers: { Accept: 'image/avif,image/webp' } },
      env,
    );
    expect(res.headers.get('content-type')).toBe('image/avif');
    expect(await res.text()).toBe('avif');
    expect(transform).toHaveBeenCalledWith({ width: 1080, fit: 'scale-down' });
  });

  it('refuses everything but GET and HEAD, except the report form', async () => {
    expect((await get('https://bakery.livesites.app/', { method: 'POST' })).status).toBe(405);
  });

  it('answers the report form on every address, even a taken-down one, and forwards a report', async () => {
    const form = await get('https://bad.livesites.app/.well-known/report');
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
      'https://bakery.livesites.app/.well-known/report',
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
    expect(res.headers.get('location')).toBe(
      'https://bakery.livesites.app/.well-known/report?sent=1',
    );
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
      'https://bakery.livesites.app/.well-known/report',
      { method: 'POST', body: new URLSearchParams({ reason: 'nope' }) },
      env,
    );
    expect(bad.status).toBe(400);
  });

  it('serves its own stylesheet for its own pages', async () => {
    const res = await get('https://anything.livesites.app/_host/host.css');
    expect(res.headers.get('content-type')).toBe('text/css; charset=utf-8');
  });

  it('picks a site by <name>.localhost or ?site= only when local hosts are on', async () => {
    const local = { LOCAL_HOSTS: 'true' };
    const byHost = await get('http://bakery.localhost:3820/', {}, testEnv(KV, FILES, local));
    expect(byHost.status).toBe(200);
    // No HSTS over plain http.
    expect(byHost.headers.has('strict-transport-security')).toBe(false);
    const byParam = await get(
      'http://localhost:3820/menu?site=bakery',
      {},
      testEnv(KV, FILES, local),
    );
    expect(await byParam.text()).toBe('<p>Menu</p>');
    const off = await get('http://localhost:3820/?site=bakery');
    expect(off.status).toBe(404);
    expect(off.headers.has('set-cookie')).toBe(false);
  });

  it('remembers a ?site= pick in a cookie, locally only, for the pages its links lead to', async () => {
    const local = { LOCAL_HOSTS: 'true' };
    const picked = await worker.fetch(
      new Request('http://localhost:3820/?site=bakery'),
      testEnv(KV, FILES, local),
      ctx as unknown as ExecutionContext,
    );
    const cookie = picked.headers.get('set-cookie') ?? '';
    expect(cookie).toMatch(/^livesites_dev_site=bakery; Path=\/; SameSite=Lax; HttpOnly$/);
    const next = await get(
      'http://localhost:3820/menu',
      { headers: { cookie: 'livesites_dev_site=bakery' } },
      testEnv(KV, FILES, local),
    );
    expect(await next.text()).toBe('<p>Menu</p>');
    // A deployed Worker never reads it.
    const prod = await get('https://localhost/menu', {
      headers: { cookie: 'livesites_dev_site=bakery' },
    });
    expect(prod.status).toBe(404);
  });
});

// One of our own files on a page, through the host (docs/specs/040-publishing/hosting.md "Our own files' names and
// pictures"): asked of the api for this very site, on the site's own address, with nothing kept and no failure "gone".
import { beforeEach, expect, it, vi } from 'vitest';
import { handle } from './index';
import { clearLookupCache } from './lookup';
import { ctx, testEnv, TestHTMLRewriter } from './testing';

const KV = {
  'host:bakery.livesites.app': { siteId: 's1' },
  'host:bakery.example': { siteId: 's1' },
  'host:shut.example': { siteId: 's2' },
  'site:s1': { state: 'live', buildId: 'b1', primary: 'bakery.livesites.app' },
  'site:s2': { state: 'unpublished', buildId: null, primary: 'shut.example' },
};
const FREE = 'https://www.livesites.app/live/bakery';
const OWN = 'https://bakery.example';
const PAGE = '<div data-ask="/_file/CODE?tab=t1"><img alt="" src="/_file/CODE/still?tab=t1"></div>';

let api: ReturnType<typeof vi.fn<(req: Request) => Promise<Response>>>;
beforeEach(() => {
  clearLookupCache();
  vi.stubGlobal('HTMLRewriter', TestHTMLRewriter);
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  api = vi.fn(async () => Response.json({ name: 'Launch Plan', owner: 'user_a' }));
});
const get = (url: string, method = 'GET') =>
  handle(
    new Request(url, { method, headers: { 'CF-Connecting-IP': '203.0.113.9' } }),
    testEnv(
      KV,
      { 'sites/s1/b1/index.html': { body: PAGE, contentType: 'text/html' } },
      { API: { fetch: api } as unknown as Fetcher },
    ),
    ctx,
  );

it('passes on a name for this site alone, and nothing else that came', async () => {
  const res = await get(`${OWN}/_file/CODE?tab=t1`);
  expect(await res.json()).toEqual({ name: 'Launch Plan' });
  expect(res.headers.get('Cache-Control')).toBe('no-store');
  const [sent] = api.mock.calls[0]!;
  const to = new URL(sent.url);
  expect(to.pathname + to.search).toBe('/api/site-file/s1/CODE?tab=t1');
  expect(sent.headers.get('CF-Connecting-IP')).toBe('203.0.113.9');
});

it('lets a free address’s sandboxed page read it, at its own path', async () => {
  const res = await get(`${FREE}/_file/CODE`);
  expect(res.headers.get('Access-Control-Allow-Origin')).toBe('*');
  const page = await (await get(`${FREE}/`)).text();
  expect(page).toContain('data-ask="/live/bakery/_file/CODE?tab=t1"');
  expect(page).toContain('src="/live/bakery/_file/CODE/still?tab=t1"');
  // The policy names no other origin for it.
  expect((await get(`${OWN}/`)).headers.get('Content-Security-Policy')).toMatch(
    /img-src 'self' data:;.*connect-src 'self';/,
  );
});

it('sends a picture that can run nothing, and only a picture', async () => {
  api.mockResolvedValue(new Response('<svg/>', { headers: { 'Content-Type': 'image/svg+xml' } }));
  const res = await get(`${OWN}/_file/CODE/still`);
  expect(await res.text()).toBe('<svg/>');
  expect(res.headers.get('Cache-Control')).toBe('public, max-age=30');
  expect(res.headers.get('Content-Security-Policy')).toMatch(/default-src 'none';.*sandbox$/);
  expect(new URL(api.mock.calls[0]![0].url).pathname).toBe('/api/site-file/s1/CODE/still');
  api.mockResolvedValue(new Response('<p>', { headers: { 'Content-Type': 'text/html' } }));
  expect((await get(`${OWN}/_file/CODE/still`)).status).toBe(404);
});

it('tells gone from not known', async () => {
  api.mockResolvedValue(Response.json({ gone: true }));
  expect(await (await get(`${OWN}/_file/CODE`)).json()).toEqual({ gone: true });
  api.mockResolvedValue(new Response(null, { status: 404 }));
  const gone = await get(`${OWN}/_file/CODE/still`);
  expect([gone.status, gone.headers.get('Cache-Control')]).toEqual([404, 'no-store']);
  // An empty picture, so no browser draws a broken one.
  expect(await gone.text()).toMatch(/^<svg [^>]*\/>$/);
  const failures: (() => Promise<Response>)[] = [
    async () => new Response('x', { status: 503 }),
    async () => new Response(null, { status: 429 }),
    async () => {
      throw new Error('down');
    },
  ];
  for (const failing of failures) {
    api.mockImplementation(failing);
    for (const path of ['CODE', 'CODE/still']) {
      const res = await get(`${OWN}/_file/${path}`);
      expect([res.status, res.headers.get('Cache-Control')]).toEqual([503, 'no-store']);
      expect(await res.text()).not.toContain('gone');
    }
  }
  api.mockImplementation(async () => new Response('<html>'));
  expect((await get(`${OWN}/_file/CODE`)).status).toBe(503);
});

it('answers a HEAD without a body, and nothing on a site that isn’t live', async () => {
  const head = await get(`${OWN}/_file/CODE`, 'HEAD');
  expect([head.status, await head.text()]).toEqual([200, '']);
  api.mockClear();
  expect((await get('https://shut.example/_file/CODE')).status).toBe(410);
  expect((await get(`${OWN}/_file/CODE`, 'POST')).status).toBe(405);
  expect(api).not.toHaveBeenCalled();
});

it('asks the api’s address when there is no binding', async () => {
  const fetched = vi.fn(async () => Response.json({ name: 'Plan' }));
  vi.stubGlobal('fetch', fetched);
  const { serveSiteFile } = await import('./site-file');
  const ask = (env: { API_ORIGIN?: string }) =>
    serveSiteFile(
      new Request(`${OWN}/_file/C`),
      env,
      's1',
      { code: 'C', still: false },
      null,
      new Headers(),
    );
  expect((await ask({ API_ORIGIN: 'http://localhost:9387/' })).status).toBe(200);
  expect(fetched).toHaveBeenCalledWith(
    'http://localhost:9387/api/site-file/s1/C',
    expect.anything(),
  );
  expect((await ask({})).status).toBe(503);
});

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { VisitBatch } from '@livesites/api-schema/site-visits';
import { clearCounts, FLUSH_MS } from './count';
import { handle } from './index';
import { clearLookupCache } from './lookup';
import { testEnv, TestHTMLRewriter, type Stored } from './testing';
import type { Env } from './env';

// docs/specs/040-publishing/site-dashboard.md "How it stays out of the way", through the whole handler.
const UA = {
  'user-agent': 'Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0',
};
const html = (body: string): Stored => ({ body, contentType: 'text/html; charset=utf-8' });
const KV = {
  'host:bakery.livesites.app': { siteId: 's1' },
  'host:www.bakery.co.uk': { siteId: 's1' },
  'site:s1': { state: 'live', buildId: 'b1', primary: 'bakery.livesites.app' },
  'host:gone.livesites.app': { siteId: 's2' },
  'site:s2': { state: 'unpublished', buildId: 'b1', primary: 'gone.livesites.app' },
};
const FILES = {
  'sites/s1/b1/index.html': html('Home'),
  'sites/s1/b1/menu/index.html': html('Menu'),
  'sites/s1/b1/404.html': html('Not here'),
  'sites/s1/b1/robots.txt': { body: 'User-agent: *', contentType: 'text/plain' },
};
const BAKERY = 'https://www.livesites.app/live/bakery';

let waits: Promise<unknown>[];
const ctx = { waitUntil: (p: Promise<unknown>) => void waits.push(p) };
const withCounts = (record: (b: VisitBatch[]) => Promise<void>, extra: Partial<Env> = {}) =>
  testEnv(KV, FILES, { COUNTS: { record }, ...extra });
const open = (env: Env, url: string, headers: Record<string, string> = {}, method = 'GET') =>
  handle(new Request(url, { method, headers: { ...UA, ...headers } }), env, ctx);

beforeEach(() => {
  vi.useFakeTimers({ now: Date.UTC(2026, 11, 31, 23, 59, 55) });
  vi.stubGlobal('HTMLRewriter', TestHTMLRewriter);
  clearLookupCache();
  clearCounts();
  waits = [];
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('counting', () => {
  it('sends a busy spell as one set of totals, by day and page', async () => {
    const record = vi.fn(async (_b: VisitBatch[]) => {});
    const env = withCounts(record);
    await open(env, `${BAKERY}/`, { referer: 'https://www.google.com/' });
    for (let i = 0; i < 99; i++)
      await open(env, `${BAKERY}/menu`, { 'sec-fetch-site': 'cross-site' });
    await open(env, 'https://www.bakery.co.uk/menu', { referer: 'https://news.example/a?b=c' });
    expect(record).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(6_000);
    // Past midnight: a day of its own in the same batch.
    await open(env, `${BAKERY}/`);
    await vi.advanceTimersByTimeAsync(FLUSH_MS);
    expect(record.mock.calls).toEqual([
      [
        [
          {
            siteId: 's1',
            pages: [
              { day: '2026-12-31', page: '/', views: 1, visits: 1, from: { 'google.com': 1 } },
              {
                day: '2026-12-31',
                page: '/menu',
                views: 100,
                visits: 1,
                from: { 'news.example': 1 },
              },
              { day: '2027-01-01', page: '/', views: 1, visits: 1, from: {} },
            ],
          },
        ],
      ],
    ]);
    // The next view starts another batch.
    await open(env, `${BAKERY}/`);
    await vi.advanceTimersByTimeAsync(FLUSH_MS);
    expect(record).toHaveBeenCalledTimes(2);
  });

  it('sends nothing that could name a visitor', async () => {
    const record = vi.fn(async (_b: VisitBatch[]) => {});
    await open(withCounts(record), `${BAKERY}/menu?email=ana@example.com`, {
      referer: 'https://mail.example/inbox/ana?token=secret',
      cookie: 'session=abc',
      'cf-connecting-ip': '203.0.113.9',
      'cf-ipcountry': 'PT',
      'accept-language': 'pt-PT',
    });
    await vi.advanceTimersByTimeAsync(FLUSH_MS);
    const sent = JSON.stringify(record.mock.calls);
    expect(sent).toContain('mail.example');
    for (const secret of ['ana', 'secret', 'abc', '203.0', 'PT', 'inbox', 'Firefox'])
      expect(sent).not.toContain(secret);
  });

  it('leaves out files, error pages, HEAD and a site that is not live', async () => {
    const record = vi.fn(async () => {});
    const env = withCounts(record);
    await open(env, `${BAKERY}/robots.txt`);
    await open(env, `${BAKERY}/nowhere`);
    await open(env, `${BAKERY}/`, {}, 'HEAD');
    await open(env, 'https://www.livesites.app/live/gone/');
    await vi.advanceTimersByTimeAsync(FLUSH_MS * 2);
    expect(record).not.toHaveBeenCalled();
    expect(waits).toEqual([]);
  });

  it('caps the websites gathered for a page', async () => {
    const record = vi.fn(async (_b: VisitBatch[]) => {});
    const env = withCounts(record);
    for (let i = 0; i < 130; i++)
      await open(env, `${BAKERY}/`, { referer: `https://s${i}.example/` });
    await vi.advanceTimersByTimeAsync(FLUSH_MS);
    const { from } = record.mock.calls[0]![0][0]!.pages[0]!;
    expect(Object.keys(from)).toHaveLength(101);
    expect(from['']).toBe(30);
  });
});

describe('a count that goes wrong', () => {
  const same = async (env: Env) => {
    const res = await open(env, `${BAKERY}/menu`);
    return { status: res.status, headers: [...res.headers], body: await res.text() };
  };

  it('never changes the page, failing, hanging or throwing at once', async () => {
    const plain = await same(testEnv(KV, FILES));
    expect(plain.body).toBe('Menu');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const failing = withCounts(() => Promise.reject(new Error('down')));
    expect(await same(failing)).toEqual(plain);
    await vi.advanceTimersByTimeAsync(FLUSH_MS);
    await Promise.all(waits);
    expect(warn).toHaveBeenCalledWith('[host] counts not sent', expect.anything());
    expect(JSON.stringify(warn.mock.calls)).not.toContain('s1');
    // One that never answers: the page is already sent, and the next batch still goes.
    const hanging = vi.fn(() => new Promise<void>(() => {}));
    expect(await same(withCounts(hanging))).toEqual(plain);
    await vi.advanceTimersByTimeAsync(FLUSH_MS);
    expect(await same(withCounts(hanging))).toEqual(plain);
    await vi.advanceTimersByTimeAsync(FLUSH_MS);
    expect(hanging).toHaveBeenCalledTimes(2);
    clearCounts();
    const thrown = handle(
      new Request(`${BAKERY}/menu`, { headers: UA }),
      withCounts(async () => {}),
      {
        waitUntil: () => {
          throw new Error('no context');
        },
      },
    );
    expect(await (await thrown).text()).toBe('Menu');
  });

  it('starts again when a send was cut short with its request', async () => {
    const record = vi.fn(async (_b: VisitBatch[]) => {});
    const env = withCounts(record);
    await open(env, `${BAKERY}/`);
    vi.clearAllTimers();
    vi.setSystemTime(Date.now() + FLUSH_MS * 3);
    await open(env, `${BAKERY}/`);
    await vi.advanceTimersByTimeAsync(FLUSH_MS);
    expect(record.mock.calls[0]![0][0]!.pages.reduce((n, p) => n + p.views, 0)).toBe(2);
  });
});

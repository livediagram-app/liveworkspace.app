import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { lookUrl } from '@livesites/api-schema/site-visits';
import { clearCounts, FLUSH_MS } from './count';
import { handle } from './index';
import { clearLookupCache } from './lookup';
import { markPath } from './look';
import { testEnv, TestHTMLRewriter, type Stored } from './testing';

// docs/specs/040-publishing/site-dashboard.md "What is counted": the editor's look at its own site, and every page
// pressed on to from it, counts nothing.
const UA = 'Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0';
const html = (body: string): Stored => ({ body, contentType: 'text/html; charset=utf-8' });
const LINKS =
  '<a href="/">Home</a><a href="/menu?tab=2#cakes">Menu</a><a href="https://else.example/x">Out</a><a href="//else.example/y">Out</a><a href="#top">Top</a>';
const KV = {
  'host:bakery.livesites.app': { siteId: 's1' },
  'host:www.bakery.co.uk': { siteId: 's1' },
  'site:s1': { state: 'live', buildId: 'b1', primary: 'bakery.livesites.app' },
};
const FILES = { 'sites/s1/b1/index.html': html(LINKS), 'sites/s1/b1/menu/index.html': html(LINKS) };
const DAY = '2026-12-31';

let waits: Promise<unknown>[];
const ctx = { waitUntil: (p: Promise<unknown>) => void waits.push(p) };
const record = vi.fn(async () => {});
const open = (url: string, headers: Record<string, string> = {}) =>
  handle(
    new Request(url, { headers: { 'user-agent': UA, ...headers } }),
    testEnv(KV, FILES, { COUNTS: { record } }),
    ctx,
  );
const hrefs = async (res: Response) =>
  [...(await res.text()).matchAll(/href="([^"]*)"/g)].map((m) => m[1]);

beforeEach(() => {
  vi.useFakeTimers({ now: Date.UTC(2026, 11, 31, 12) });
  vi.stubGlobal('HTMLRewriter', TestHTMLRewriter);
  clearLookupCache();
  clearCounts();
  record.mockClear();
  waits = [];
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe.each([
  ['a free address', 'https://www.livesites.app/live/bakery', '/live/bakery'],
  ['a custom domain', 'https://www.bakery.co.uk', ''],
])('a look on %s', (_name, base, prefix) => {
  it('counts nothing, and marks the links pressed on from it', async () => {
    const first = await open(lookUrl(`${base}/`), { referer: 'https://www.livesites.app/site/s' });
    expect(first.headers.get('Cache-Control')).toBe('no-store');
    expect(first.headers.get('ETag')).toBeNull();
    expect(await hrefs(first)).toEqual([
      `${prefix}/?ls-look=${DAY}`,
      `${prefix}/menu?tab=2&ls-look=${DAY}#cakes`,
      'https://else.example/x',
      '//else.example/y',
      '#top',
    ]);
    // The press: a sandboxed page names nothing and reads as another site's.
    await open(`${base}/menu?ls-look=${DAY}`, { 'sec-fetch-site': 'cross-site' });
    await vi.advanceTimersByTimeAsync(FLUSH_MS);
    expect(record).not.toHaveBeenCalled();
  });

  it('leaves a visitor’s page as it is', async () => {
    const res = await open(`${base}/`, { 'sec-fetch-site': 'none' });
    expect(res.headers.get('ETag')).not.toBeNull();
    expect((await res.text()).includes('ls-look')).toBe(false);
    await vi.advanceTimersByTimeAsync(FLUSH_MS);
    expect(record).toHaveBeenCalledTimes(1);
  });
});

it('a mark from days ago counts again', async () => {
  await open('https://www.livesites.app/live/bakery/?ls-look=2026-12-29');
  await vi.advanceTimersByTimeAsync(FLUSH_MS);
  expect(record).toHaveBeenCalledTimes(1);
});

it('replaces a mark already there', () =>
  expect(markPath('/a?ls-look=2026-01-01', DAY)).toBe(`/a?ls-look=${DAY}`));

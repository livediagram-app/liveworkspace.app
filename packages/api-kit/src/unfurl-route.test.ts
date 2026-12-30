import { beforeEach, describe, expect, it, vi } from 'vitest';

// The fetch, its address checks and its redirects are unfurl-fetch.test.ts's.
const { unfurl } = vi.hoisted(() => ({ unfurl: vi.fn() }));
vi.mock('./unfurl-fetch', () => ({ unfurl }));

import { createUnfurlRoute } from './unfurl-route';

const answer = (status: number) => (reason?: unknown) =>
  Response.json({ reason: reason ?? null }, { status });
const handleUnfurl = createUnfurlRoute({
  userAgent: 'livetest-unfurl/1.0 (+https://livetest.example)',
  json: (body) => Response.json(body),
  badRequest: answer(400),
  notFound: answer(404),
  rateLimited: answer(429),
});

const ask = (path: string, opts: { method?: string; allow?: boolean } = {}) => {
  const url = new URL(path, 'https://api.test');
  const limit = vi.fn(async (_: { key: string }) => ({ success: opts.allow ?? true }));
  return {
    limit,
    res: handleUnfurl({
      request: new Request(url, {
        method: opts.method ?? 'GET',
        headers: { 'CF-Connecting-IP': '203.0.113.9' },
      }),
      env: opts.allow === undefined ? {} : { UNFURL_RATE_LIMITER: { limit } },
      url,
      segments: url.pathname.split('/').filter(Boolean),
    }),
  };
};

beforeEach(() => unfurl.mockReset());

describe('GET /api/unfurl', () => {
  it('answers the page read, naming the product to it', async () => {
    unfurl.mockResolvedValue({ result: { url: 'https://example.com/', title: 'Hello' } });
    const { res, limit } = ask('/api/unfurl?url=https%3A%2F%2Fexample.com%2F', { allow: true });
    expect((await res).status).toBe(200);
    expect(await (await res).json()).toEqual({ url: 'https://example.com/', title: 'Hello' });
    expect(limit).toHaveBeenCalledExactlyOnceWith({ key: '203.0.113.9' });
    expect(unfurl).toHaveBeenCalledExactlyOnceWith(
      new URL('https://example.com/'),
      'livetest-unfurl/1.0 (+https://livetest.example)',
    );
  });

  it('refuses before any fetch: another method or path, past the limit, no url, a private address', async () => {
    const page = '/api/unfurl?url=https%3A%2F%2Fexample.com';
    expect((await ask(page, { method: 'POST' }).res).status).toBe(404);
    expect((await ask('/api/unfurl/x').res).status).toBe(404);
    expect((await ask(page, { allow: false }).res).status).toBe(429);
    expect((await ask('/api/unfurl').res).status).toBe(400);
    expect((await ask('/api/unfurl?url=http%3A%2F%2F127.0.0.1%2F').res).status).toBe(400);
    expect(unfurl).not.toHaveBeenCalled();
  });

  it('refuses a page the fetch found on a private address', async () => {
    unfurl.mockResolvedValue({ disallowed: true });
    expect((await ask('/api/unfurl?url=https%3A%2F%2Fexample.com').res).status).toBe(400);
  });
});

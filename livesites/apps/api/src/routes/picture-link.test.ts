import { describe, expect, it, vi } from 'vitest';
import { makeTestRouteContext } from './test-route-context';
import { handlePictureLink } from './picture-link';
import type { Env } from '../types';

// GET /api/picture-link (docs/specs/009-elements/images.md "Remove Background"): a picture on another site, read for
// the editor's Remove Background, signed in, throttled, through the SSRF-safe fetch, judged by its own bytes.

const PNG = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 1, 2, 3, 4,
]);
const publicResolve = async () => ['93.184.216.34'];
const answering = (body: BodyInit, init: ResponseInit = {}) =>
  vi.fn(async () => new Response(body, { status: 200, ...init }));

const ctxFor = (url: string, opts: { owner?: string | null; env?: Env } = {}) =>
  makeTestRouteContext('GET', `/api/picture-link?url=${encodeURIComponent(url)}`, {
    owner: opts.owner === undefined ? 'user_1' : opts.owner,
    env: opts.env,
  });

describe('GET /api/picture-link', () => {
  it("answers a public picture's bytes as the type they are, never cached", async () => {
    const fetch = answering(PNG, { headers: { 'Content-Type': 'text/html' } });
    const res = await handlePictureLink(ctxFor('https://example.com/logo.png'), {
      resolve: publicResolve,
      fetch,
    });
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe('image/png');
    expect(res.headers.get('Cache-Control')).toBe('private, no-store');
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(PNG);
  });

  it('needs a signed-in or guest person', async () => {
    const res = await handlePictureLink(ctxFor('https://example.com/a.png', { owner: null }));
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ error: 'auth_required' });
  });

  it('refuses a private address without fetching it', async () => {
    const fetch = answering(PNG);
    const res = await handlePictureLink(ctxFor('https://127.0.0.1/a.png'), {
      resolve: publicResolve,
      fetch,
    });
    expect(res.status).toBe(422);
    expect(await res.json()).toMatchObject({ reason: 'private_address' });
    expect(fetch).not.toHaveBeenCalled();
  });

  it('refuses http and anything that is not a picture', async () => {
    const http = await handlePictureLink(ctxFor('http://example.com/a.png'), {
      resolve: publicResolve,
      fetch: answering(PNG),
    });
    expect(await http.json()).toMatchObject({ reason: 'not_https' });
    const svg = await handlePictureLink(ctxFor('https://example.com/a.svg'), {
      resolve: publicResolve,
      fetch: answering('<svg xmlns="http://www.w3.org/2000/svg"></svg>'),
    });
    expect(svg.status).toBe(422);
    expect(await svg.json()).toMatchObject({ reason: 'not_a_picture' });
  });

  it('asks for a url, and answers 429 past the throttle', async () => {
    const bare = makeTestRouteContext('GET', '/api/picture-link', { owner: 'user_1' });
    expect((await handlePictureLink(bare)).status).toBe(400);
    const limit = vi.fn(async () => ({ success: false }));
    const env = { UNFURL_RATE_LIMITER: { limit } } as unknown as Env;
    const res = await handlePictureLink(ctxFor('https://example.com/a.png', { env }));
    expect(res.status).toBe(429);
    expect(limit).toHaveBeenCalledWith({ key: 'picture-link:user_1' });
  });
});

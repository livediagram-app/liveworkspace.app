// GET /api/site-media (docs/specs/030-site/video-and-embeds.md "In the editor"): for a person or a guest, limited, and
// nothing asked of anyone for a link that is none.
import { describe, expect, it, vi } from 'vitest';
import { handleSiteMedia } from './site-media';
import type { Env } from '../types';
import { makeTestRouteContext } from './test-route-context';

const ask = (
  query: string,
  over: Parameters<typeof makeTestRouteContext>[2] = {},
  method = 'GET',
) => {
  const fetch = vi.fn(async () =>
    Response.json({ title: 'The Tour', thumbnail_url: 'https://i.ytimg.com/vi/x/hq.jpg' }),
  );
  const ctx = makeTestRouteContext(method, `/api/site-media${query}`, {
    owner: 'user_a',
    ...over,
  });
  return {
    fetch,
    res: handleSiteMedia(ctx, { fetch, resolve: async () => ['93.184.216.34'] }),
  };
};
const link = `?url=${encodeURIComponent('https://youtu.be/dQw4w9WgXcQ')}`;

describe('GET /api/site-media', () => {
  it('says what a video is', async () => {
    const { res } = ask(link);
    const out = await res;
    expect(out.status).toBe(200);
    expect(out.headers.get('cache-control')).toBe('no-store');
    expect(await out.json()).toMatchObject({
      found: {
        kind: 'video',
        video: { url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', title: 'The Tour' },
      },
    });
  });

  it('refuses nobody, no link and another method, asking nothing', async () => {
    for (const [got, status] of [
      [ask(link, { owner: null }), 400],
      [ask(''), 400],
      [ask(link, {}, 'POST'), 404],
    ] as const) {
      expect((await got.res).status).toBe(status);
      expect(got.fetch).not.toHaveBeenCalled();
    }
  });

  it('stops at the limit', async () => {
    const { res, fetch } = ask(link, {
      env: { UNFURL_RATE_LIMITER: { limit: async () => ({ success: false }) } } as unknown as Env,
    });
    expect((await res).status).toBe(429);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('refuses in words what it may not embed', async () => {
    const { res } = ask(`?url=${encodeURIComponent('http://127.0.0.1/')}`);
    const out = await res;
    expect(out.status).toBeGreaterThanOrEqual(400);
    expect((await out.json<{ message: string }>()).message.length).toBeGreaterThan(10);
  });
});

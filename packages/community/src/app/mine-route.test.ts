import { describe, expect, it, vi } from 'vitest';
import type { CommunityAppClient, CommunityAppEnv } from './client';
import { createCommunityMineRoute } from './mine-route';

const call = vi.fn(async () => Response.json({ posts: [] }));
const removeOwnPost = vi.fn(async () => new Response(null, { status: 204 }));
const route = createCommunityMineRoute({
  service: { call, removeOwnPost } as unknown as CommunityAppClient,
  responses: {
    json: (body, init) => Response.json(body, init),
    noContent: () => new Response(null, { status: 204 }),
    notFound: () => new Response(null, { status: 404 }),
    signInRequired: () => new Response(null, { status: 401 }),
  },
});

const on = { COMMUNITY_KEY: 'k' } as CommunityAppEnv;
const ctx = (over: {
  env?: CommunityAppEnv;
  segments?: string[];
  method?: string;
  user?: string | null;
}) => ({
  request: new Request('https://app.test/api/community/mine', { method: over.method ?? 'GET' }),
  env: over.env ?? on,
  segments: over.segments ?? ['api', 'community', 'mine'],
  accountUserId: over.user === undefined ? 'user_a' : over.user,
});

describe('createCommunityMineRoute', () => {
  it('answers 404 with the Community off, off its path, or for another method', async () => {
    expect((await route(ctx({ env: {} as CommunityAppEnv }))).status).toBe(404);
    expect((await route(ctx({ segments: ['api', 'community', 'other'] }))).status).toBe(404);
    expect((await route(ctx({ method: 'POST' }))).status).toBe(404);
    expect(call).not.toHaveBeenCalled();
  });

  it('asks for a signed-in author, then answers their posts from the service', async () => {
    expect((await route(ctx({ user: null }))).status).toBe(401);
    const res = await route(ctx({}));
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('private, no-store');
    expect(call).toHaveBeenCalledWith(
      on,
      expect.stringContaining('owner=user_a'),
      expect.anything(),
    );
  });

  it('removes one of the person’s own posts, saying the service’s refusal as it is', async () => {
    const remove = (user: string | null = 'user_a') =>
      route(ctx({ segments: ['api', 'community', 'mine', 'post1'], method: 'DELETE', user }));
    expect((await remove(null)).status).toBe(401);
    expect(removeOwnPost).not.toHaveBeenCalled();
    expect((await remove()).status).toBe(204);
    expect(removeOwnPost).toHaveBeenCalledWith(on, 'post1', 'user_a');
    removeOwnPost.mockResolvedValueOnce(Response.json({ error: 'post_hidden' }, { status: 409 }));
    const refused = await remove();
    expect([refused.status, await refused.json()]).toEqual([409, { error: 'post_hidden' }]);
    removeOwnPost.mockResolvedValueOnce(new Response('down', { status: 503 }));
    expect((await remove()).status).toBe(502);
    // Only the post's own address, and nothing else on it.
    expect((await route(ctx({ segments: ['api', 'community', 'mine', 'post1'] }))).status).toBe(
      404,
    );
  });
});

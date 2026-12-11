import { afterEach, describe, expect, it, vi } from 'vitest';
import { COMMUNITY_API_URL, COMMUNITY_APP_HEADER } from '../service';
import { communityAppClient } from './client';

// The Community Worker over the COMMUNITY service binding (Work Tracker 1718): an api request the one MCP makes (a
// plan shared to the Community, a post read) starts on liveworkspace.app's zone, where the public route is never
// routed to the Community Worker, so the binding carries every call at COMMUNITY_URL's path, and the public route is
// only the fallback.

const client = communityAppClient('liveplanner.app');
const POST = { post: { code: 'abc' } };

const binding = (respond: () => Response) => {
  const fetch = vi.fn(async (_input: string | Request, _init?: RequestInit) => respond());
  return { COMMUNITY: { fetch }, fetch };
};

afterEach(() => vi.unstubAllGlobals());

describe('communityAppClient over the COMMUNITY binding', () => {
  it('calls through the binding at the public path, with the key and the app, never the public route', async () => {
    const pub = vi.fn(async () => Response.json(POST));
    vi.stubGlobal('fetch', pub);
    const { COMMUNITY, fetch } = binding(() => Response.json(POST));
    expect(await client.getPost({ COMMUNITY_KEY: 'k', COMMUNITY }, 'doc-1', 'user_ada')).toEqual(
      POST.post,
    );
    const [url, init] = fetch.mock.calls[0]!;
    expect(url).toBe(`${COMMUNITY_API_URL}/app/documents/doc-1?owner=user_ada`);
    const headers = new Headers(init?.headers);
    expect(headers.get('Authorization')).toBe('Bearer k');
    expect(headers.get(COMMUNITY_APP_HEADER)).toBe('liveplanner.app');
    expect(pub).not.toHaveBeenCalled();
  });

  it('keeps COMMUNITY_URL’s address on the binding, and sends a write’s body', async () => {
    const { COMMUNITY, fetch } = binding(() => new Response(null, { status: 204 }));
    const url = 'https://staging.liveworkspace.app/api/community';
    await client.removePost(
      { COMMUNITY_KEY: 'k', COMMUNITY_URL: url, COMMUNITY },
      'doc-1',
      'user_ada',
    );
    expect(fetch.mock.calls[0]![0]).toBe(`${url}/app/documents/doc-1?owner=user_ada`);
    await client.sync({ COMMUNITY_KEY: 'k', COMMUNITY_URL: url, COMMUNITY }, {
      documents: [],
    } as never);
    expect(fetch.mock.calls[1]![1]).toMatchObject({ method: 'POST', body: '{"documents":[]}' });
  });

  it('falls back to the public route with no binding, or when local dev’s Worker is not running', async () => {
    const pub = vi.fn(async (_input: string, _init?: RequestInit) => Response.json(POST));
    vi.stubGlobal('fetch', pub);
    await client.getPost({ COMMUNITY_KEY: 'k' }, 'doc-1', 'user_ada');
    const { COMMUNITY } = binding(
      () =>
        new Response(
          'Worker "liveworkspace-community" not found. Make sure it is running locally.',
          { status: 503 },
        ),
    );
    expect(await client.getPost({ COMMUNITY_KEY: 'k', COMMUNITY }, 'doc-1', 'user_ada')).toEqual(
      POST.post,
    );
    expect(pub).toHaveBeenCalledTimes(2);
    expect(pub.mock.calls[1]![0]).toBe(`${COMMUNITY_API_URL}/app/documents/doc-1?owner=user_ada`);
  });

  it('keeps the Community Worker’s own 503 (JSON) as its answer', async () => {
    const pub = vi.fn();
    vi.stubGlobal('fetch', pub);
    const { COMMUNITY } = binding(() => Response.json({ error: 'unavailable' }, { status: 503 }));
    const res = await client.call({ COMMUNITY_KEY: 'k', COMMUNITY }, '/documents/doc-1');
    expect(res.status).toBe(503);
    expect(pub).not.toHaveBeenCalled();
  });
});

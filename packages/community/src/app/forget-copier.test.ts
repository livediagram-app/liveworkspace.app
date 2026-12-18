import { afterEach, describe, expect, it, vi } from 'vitest';
import { COMMUNITY_API_URL } from '../service';
import { communityAppClient, copierHash } from './client';

// Forgetting a closed account (Work Tracker 1949): its posts and everything it wrote in the Forum go through one
// call, which is not best effort. A failure throws, so the app's answer to the index's closed-account notice fails and
// the index asks again; the next try that lands removes them.

const client = communityAppClient('livedocuments.app');

const binding = (...answers: (Response | Error)[]) => {
  const fetch = vi.fn(async (_input: string | Request, _init?: RequestInit) => {
    const next = answers.shift();
    if (next instanceof Error) throw next;
    return next ?? new Response(null, { status: 204 });
  });
  return { env: { COMMUNITY_KEY: 'k', COMMUNITY: { fetch } }, fetch };
};

afterEach(() => vi.unstubAllGlobals());

describe('forgetCopier', () => {
  it('throws on a failed first call, and a later call that lands removes them', async () => {
    // A binding that throws falls back to the public route, which can't be reached either.
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('network');
      }),
    );
    const { env, fetch } = binding(
      new Response('down', { status: 500 }),
      new TypeError('network'),
      new Response(null, { status: 204 }),
    );
    await expect(client.forgetCopier(env, 'user_ada')).rejects.toThrow('answered 500');
    await expect(client.forgetCopier(env, 'user_ada')).rejects.toThrow('network');
    await expect(client.forgetCopier(env, 'user_ada')).resolves.toBeUndefined();
    expect(fetch).toHaveBeenCalledTimes(3);
    const [url, init] = fetch.mock.calls[2]!;
    expect(url).toBe(`${COMMUNITY_API_URL}/app/copiers/forget`);
    expect(init).toMatchObject({ method: 'POST' });
    expect(JSON.parse(String(init?.body))).toEqual({
      copier: await copierHash('user_ada'),
      owner: 'user_ada',
    });
  });

  it('does nothing, and never throws, without the service', async () => {
    const fetch = vi.fn();
    await expect(
      client.forgetCopier({ COMMUNITY: { fetch } } as never, 'user_ada'),
    ).resolves.toBeUndefined();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('leaves counting and merging copiers best effort: a failure is logged, never thrown', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('network');
      }),
    );
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { env } = binding(new TypeError('network'), new TypeError('network'));
    await expect(
      client.countCopy(env, 'doc-1', 'user_ada', '203.0.113.9'),
    ).resolves.toBeUndefined();
    await expect(client.mergeCopier(env, 'guest_a', 'user_ada')).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalledWith('[community] copy count failed', expect.anything());
    expect(warn).toHaveBeenCalledWith('[community] merge copier failed', expect.anything());
    warn.mockRestore();
  });
});

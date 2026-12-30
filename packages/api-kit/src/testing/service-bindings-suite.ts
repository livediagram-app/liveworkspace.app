// The liveworkspace.app services an api Worker calls over its bindings: the suite every product's api runs.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { MediaClient } from '@liveworkspace/media';
import { afterEach, describe, expect, it, vi } from 'vitest';

export function describeServiceBindings(f: {
  /** `media`'s client, or null without a key. */
  mediaClient: (env: {
    MEDIA_KEY?: string;
    MEDIA_URL?: string;
    MEDIA?: Fetcher;
  }) => Pick<MediaClient, 'get'> | null;
  /** The api's wrangler.toml. */
  wranglerToml: string;
}): void {
  // The media service over the MEDIA service binding (liveworkspace/docs/specs/006-media/media.md "Over the binding",
  // liveplanner Work Tracker 1718): a request that reaches this api through the one MCP fetches from liveworkspace.app's
  // zone, where the public route is never routed to the media Worker, so the binding carries every call, at MEDIA_URL's
  // path, and the public route is only the fallback.

  const ANSWER = { image: { id: 'img-1' }, owner: 'user_ada' };

  const binding = (respond: () => Response | Promise<Response>) => {
    const fetch = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => respond());
    return { MEDIA: { fetch } as unknown as Fetcher, fetch };
  };

  afterEach(() => vi.restoreAllMocks());

  describe('mediaClient', () => {
    it('reaches the service through the binding at the public path, never the public route', async () => {
      const pub = vi.spyOn(globalThis, 'fetch');
      const { MEDIA, fetch } = binding(() => Response.json(ANSWER));
      const client = f.mediaClient({ MEDIA_KEY: 'key', MEDIA_URL: undefined, MEDIA })!;
      expect(await client.get('img-1')).toEqual(ANSWER);
      expect(new Request(fetch.mock.calls[0]![0]).url).toBe(
        'https://www.liveworkspace.app/api/media/app/images/img-1',
      );
      expect(pub).not.toHaveBeenCalled();
    });

    it('keeps MEDIA_URL’s address on the binding (staging, local)', async () => {
      const { MEDIA, fetch } = binding(() => Response.json(ANSWER));
      const client = f.mediaClient({
        MEDIA_KEY: 'key',
        MEDIA_URL: 'https://staging.example/api/media',
        MEDIA,
      })!;
      await client.get('img-1');
      expect(new Request(fetch.mock.calls[0]![0]).url).toBe(
        'https://staging.example/api/media/app/images/img-1',
      );
    });

    it('falls back to the public route when local dev’s media Worker is not running', async () => {
      const pub = vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json(ANSWER));
      const { MEDIA } = binding(
        () =>
          new Response('Worker "liveworkspace-media" not found. Make sure it is running locally.', {
            status: 503,
          }),
      );
      const client = f.mediaClient({
        MEDIA_KEY: 'key',
        MEDIA_URL: 'http://localhost:8792/api/media',
        MEDIA,
      })!;
      expect(await client.get('img-1')).toEqual(ANSWER);
      expect(new Request(pub.mock.calls[0]![0]).url).toBe(
        'http://localhost:8792/api/media/app/images/img-1',
      );
    });

    it('uses the public route with no binding, and nothing without a key', async () => {
      const pub = vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json(ANSWER));
      expect(await f.mediaClient({ MEDIA_KEY: 'key', MEDIA_URL: undefined })!.get('img-1')).toEqual(
        ANSWER,
      );
      expect(pub).toHaveBeenCalledTimes(1);
      expect(f.mediaClient({ MEDIA_KEY: undefined, MEDIA_URL: undefined })).toBeNull();
    });
  });

  // Every liveworkspace.app service this api calls by URL is also bound (Work Tracker 1718), in production and in
  // staging, to a Worker that exists in both: the media, Community and telemetry services.
  describe('wrangler.toml', () => {
    const toml = readFileSync(fileURLToPath(f.wranglerToml), 'utf8');
    const bound = (table: string) =>
      [
        ...toml.matchAll(
          new RegExp(`^\\[\\[${table}\\]\\]\\nbinding = "(\\w+)"\\nservice = "([\\w-]+)"`, 'gm'),
        ),
      ].map((m) => `${m[1]} ${m[2]}`);

    it('binds media, the Community and telemetry, in production and staging', () => {
      expect(bound('services')).toEqual(
        expect.arrayContaining([
          'MEDIA liveworkspace-media',
          'COMMUNITY liveworkspace-community',
          'TELEMETRY liveworkspace-telemetry',
        ]),
      );
      expect(bound('env\\.staging\\.services')).toEqual(
        expect.arrayContaining([
          'MEDIA liveworkspace-media-staging',
          'COMMUNITY liveworkspace-community-staging',
          'TELEMETRY liveworkspace-telemetry-staging',
        ]),
      );
    });
  });
}

import { afterEach, describe, expect, it, vi } from 'vitest';
import { postServerEvents } from './server';
import { TELEMETRY_EVENTS_PATH, TELEMETRY_KEY_HEADER, TELEMETRY_URL } from './wire';

// The telemetry Worker over the TELEMETRY service binding (Work Tracker 1718): an api request the one MCP makes
// starts on liveworkspace.app's zone, where the public route is never routed to the telemetry Worker, so the binding
// carries the batch at TELEMETRY_URL's path, and the public route is only the fallback.

const ON = { TELEMETRY_ENABLED: 'true', TELEMETRY_KEY: 'worker-key' };
const EVENT = [{ category: 'Account', action: 'Created' }];

const binding = (respond: () => Response) => {
  const fetch = vi.fn(async (_input: string | Request, _init?: RequestInit) => respond());
  return { TELEMETRY: { fetch }, fetch };
};

afterEach(() => vi.unstubAllGlobals());

describe('postServerEvents over the TELEMETRY binding', () => {
  it('posts through the binding at the public path, with the key, never the public route', async () => {
    const pub = vi.fn(async () => new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', pub);
    const { TELEMETRY, fetch } = binding(() => new Response(null, { status: 204 }));
    await postServerEvents({ ...ON, TELEMETRY }, 'liveplanner.app', EVENT);
    expect(fetch).toHaveBeenCalledTimes(1);
    const [url, init] = fetch.mock.calls[0]!;
    expect(url).toBe(`${TELEMETRY_URL}${TELEMETRY_EVENTS_PATH}`);
    expect(new Headers(init?.headers).get(TELEMETRY_KEY_HEADER)).toBe('worker-key');
    expect(JSON.parse(String(init?.body))).toEqual({ app: 'liveplanner.app', events: EVENT });
    expect(pub).not.toHaveBeenCalled();
  });

  it('keeps TELEMETRY_URL’s address on the binding (staging, local)', async () => {
    const { TELEMETRY, fetch } = binding(() => new Response(null, { status: 204 }));
    const url = 'https://staging.liveworkspace.app/api/telemetry';
    await postServerEvents({ ...ON, TELEMETRY_URL: url, TELEMETRY }, 'liveplanner.app', EVENT);
    expect(fetch.mock.calls[0]![0]).toBe(`${url}${TELEMETRY_EVENTS_PATH}`);
  });

  it('falls back to the public route with no binding, or when local dev’s Worker is not running', async () => {
    const pub = vi.fn(
      async (_input: string, _init?: RequestInit) => new Response(null, { status: 204 }),
    );
    vi.stubGlobal('fetch', pub);
    await postServerEvents(ON, 'liveplanner.app', EVENT);
    const { TELEMETRY } = binding(
      () =>
        new Response(
          'Worker "liveworkspace-telemetry" not found. Make sure it is running locally.',
          { status: 503 },
        ),
    );
    await postServerEvents({ ...ON, TELEMETRY }, 'liveplanner.app', EVENT);
    expect(pub.mock.calls.map((c) => c[0])).toEqual([
      `${TELEMETRY_URL}${TELEMETRY_EVENTS_PATH}`,
      `${TELEMETRY_URL}${TELEMETRY_EVENTS_PATH}`,
    ]);
  });

  it('swallows a binding that throws: the request is never the one that fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('down');
      }),
    );
    const TELEMETRY = {
      fetch: vi.fn(async () => {
        throw new Error('binding down');
      }),
    };
    await expect(
      postServerEvents({ ...ON, TELEMETRY }, 'liveplanner.app', EVENT),
    ).resolves.toBeUndefined();
  });
});

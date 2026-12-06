import { IndexError } from '@liveworkspace/index-client';
import { describe, expect, it, vi } from 'vitest';
import { RpcError } from '../shared/rpc';
import { createApi, fromIndex } from './api';
import type { Auth } from './auth';

function fakeAuth(tokens = ['t1', 't2']) {
  return {
    require: vi.fn(async () => tokens.shift() ?? 'tN'),
    forget: vi.fn(async () => undefined),
  } as unknown as Auth & { require: ReturnType<typeof vi.fn>; forget: ReturnType<typeof vi.fn> };
}

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

describe('createApi', () => {
  it('calls an app’s API with the bearer token and no cookies, JSON in and out', async () => {
    const fetch = vi.fn(async () => json({ ok: 1 }));
    const api = createApi(fakeAuth(), fetch as unknown as typeof globalThis.fetch);
    await expect(api.app('liveplanner', '/projects', { method: 'POST', body: { a: 1 } })).resolves.toEqual({ ok: 1 });
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toMatch(/\/api\/projects$/);
    expect(init.method).toBe('POST');
    expect(init.credentials).toBe('omit');
    expect(init.body).toBe('{"a":1}');
    const headers = new Headers(init.headers);
    expect(headers.get('authorization')).toBe('Bearer t1');
    expect(headers.get('content-type')).toBe('application/json');
  });

  it('sends a raw body as is, and reads a 204 as nothing', async () => {
    const fetch = vi.fn(async () => new Response(null, { status: 204 }));
    const api = createApi(fakeAuth(), fetch as unknown as typeof globalThis.fetch);
    await expect(api.app('livedesign', '/images', { method: 'PUT', raw: 'bytes', headers: { 'Content-Type': 'image/png' } })).resolves.toBeUndefined();
    const init = (fetch.mock.calls[0] as unknown as [string, RequestInit])[1];
    expect(init.body).toBe('bytes');
    expect(new Headers(init.headers).get('content-type')).toBe('image/png');
  });

  it('renews the token once on a 401', async () => {
    const auth = fakeAuth();
    const fetch = vi.fn().mockResolvedValueOnce(json({}, 401)).mockResolvedValueOnce(json({ ok: 2 }));
    const api = createApi(auth, fetch as unknown as typeof globalThis.fetch);
    await expect(api.app('livediagram', '/x')).resolves.toEqual({ ok: 2 });
    expect(auth.forget).toHaveBeenCalledTimes(1);
    expect(auth.require).toHaveBeenLastCalledWith(true);
    expect(new Headers((fetch.mock.calls[1] as [string, RequestInit])[1].headers).get('authorization')).toBe('Bearer t2');
  });

  it('maps an app’s refusals', async () => {
    const cases: [number, unknown, string, string][] = [
      [401, { error: 'expired' }, 'signed_out', 'expired'],
      [403, { message: 'Not yours' }, 'refused', 'Not yours'],
      [404, null, 'not_found', 'HTTP 404'],
      [500, 'oops', 'failed', 'HTTP 500'],
    ];
    for (const [status, body, code, message] of cases) {
      const fetch = vi.fn(async () => new Response(body === null ? 'not json' : JSON.stringify(body), { status }));
      const api = createApi(fakeAuth(['a', 'b']), fetch as unknown as typeof globalThis.fetch);
      await expect(api.app('livediagram', '/x')).rejects.toMatchObject({ code, message, status });
    }
  });

  it('reaches the index and raw URLs by the same token', async () => {
    const fetch = vi.fn(async () => json({ pins: [] }));
    const api = createApi(fakeAuth(), fetch as unknown as typeof globalThis.fetch);
    await api.index.listPins();
    expect(String((fetch.mock.calls[0] as unknown as [string])[0])).toMatch(/\/api\/index\/pins/);
    await api.raw('https://example.test/svg');
    expect(new Headers((fetch.mock.calls[1] as unknown as [string, RequestInit])[1].headers).get('authorization')).toMatch(/^Bearer /);
    expect(api.itemsSegment('liveplanner')).toMatch(/s$/);
    expect(api.workspace()).toMatch(/^https:\/\/www\.liveworkspace\.app$/);
  });
});

describe('fromIndex', () => {
  it('maps the index’s statuses and rethrows anything else', () => {
    const at = (status: number) => {
      try {
        fromIndex(new IndexError(status, 'no'));
      } catch (e) {
        return (e as RpcError).code;
      }
    };
    expect(at(401)).toBe('signed_out');
    expect(at(403)).toBe('refused');
    expect(at(404)).toBe('not_found');
    expect(at(500)).toBe('failed');
    const other = new Error('x');
    expect(() => fromIndex(other)).toThrow(other);
  });
});

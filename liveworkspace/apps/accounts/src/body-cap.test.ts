// The body cap on every accounts route (liveworkspace/docs/specs/003-accounts/accounts.md "How big a request may be").
import { unavailableD1 } from '@liveworkspace/platform-kit/testing/unavailable-d1';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { settleAuth } from './auth.ts';
import { ACCOUNTS_BODY_MAX_BYTES, withinBodyCap } from './body-cap.ts';
import type { Env } from './env.ts';
import worker from './index.ts';

const BASE = 'https://liveworkspace.app';
const env = {
  BASE_URL: BASE,
  BETTER_AUTH_SECRET: 's'.repeat(40),
  ENVIRONMENT: 'production',
  AUTH_DB: unavailableD1(),
} as unknown as Env;
const ctx = {
  waitUntil: () => {},
  passThroughOnException: () => {},
} as unknown as ExecutionContext;

// A body sent in 64 KB pieces, which declares no length, counting how much of it was asked for.
function streamed(bytes: number) {
  const sent = { bytes: 0 };
  const piece = new Uint8Array(64 * 1024).fill(0x20);
  const body = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (sent.bytes >= bytes) return controller.close();
      sent.bytes += piece.byteLength;
      controller.enqueue(piece);
    },
  });
  return { body, sent };
}
const post = (path: string, body: BodyInit, headers: Record<string, string> = {}) =>
  worker.fetch(
    new Request(`${BASE}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: BASE, ...headers },
      body,
      duplex: 'half',
    } as RequestInit),
    env,
    ctx,
  );

// The isolate's Better Auth is settled before the first request, as an isolate past its first request has it: the
// setup's own D1 reads (here, to a database that is down) would otherwise turn the building request's answer into 503.
beforeAll(async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  await settleAuth(env);
  vi.restoreAllMocks();
});

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

describe('a request body over the cap', () => {
  it.each([
    '/api/auth/sign-in/social',
    '/api/auth/oauth2/token',
    '/api/auth/end-session',
    '/api/account/teams',
    '/api/account/internal/profiles',
  ])('is refused at %s for someone signed out, and the rest of it never read', async (path) => {
    const { body, sent } = streamed(64 * 1024 * 1024);
    const res = await post(path, body);
    expect(res.status).toBe(413);
    expect(await res.json()).toEqual({ error: 'payload_too_large' });
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(sent.bytes).toBeLessThan(ACCOUNTS_BODY_MAX_BYTES + 256 * 1024);
  });

  it('is refused by its declared length before a byte is read', async () => {
    const { body, sent } = streamed(1024);
    const res = await post('/api/account/teams', body, {
      'Content-Length': String(ACCOUNTS_BODY_MAX_BYTES + 1),
    });
    expect(res.status).toBe(413);
    expect(sent.bytes).toBeLessThanOrEqual(64 * 1024);
  });
});

describe('a request body under the cap', () => {
  it('reaches its route as it was sent', async () => {
    // Signing out everywhere reads its token from the body first: without one it is refused, with one it goes on.
    const app = { Authorization: `Basic ${btoa('app-client:secret')}` };
    const without = await post('/api/auth/end-session', '{}', app);
    expect(without.status).toBe(400);
    expect(await without.json()).toEqual({ error: 'invalid_request' });
    const named = await post('/api/auth/end-session', JSON.stringify({ token: 'a-token' }), app);
    expect(await named.json()).not.toEqual({ error: 'invalid_request' });
  });

  it('is handed on whole at exactly the cap, with its headers', async () => {
    const sent = new Request(`${BASE}/api/account/teams`, {
      method: 'POST',
      headers: { 'X-Kept': 'yes' },
      body: new Uint8Array(ACCOUNTS_BODY_MAX_BYTES),
    });
    const kept = await withinBodyCap(sent);
    expect((await kept!.arrayBuffer()).byteLength).toBe(ACCOUNTS_BODY_MAX_BYTES);
    expect(kept!.headers.get('X-Kept')).toBe('yes');
    expect(kept!.method).toBe('POST');
  });

  it('leaves a request without a body as it is', async () => {
    const get = new Request(`${BASE}/api/auth/get-session`);
    expect(await withinBodyCap(get)).toBe(get);
  });
});

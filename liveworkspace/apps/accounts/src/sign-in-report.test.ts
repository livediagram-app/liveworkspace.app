// How people sign in, counted through the whole Worker as production runs it (liveworkspace/docs/specs/003-accounts/
// sign-in.md "Counting how people sign in"): a real code sign-in on liveworkspace.app, and the batch that leaves after
// each response. The methods, the apps and what counts nothing are sign-in-method.test.ts's.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Env } from './env.ts';
import worker from './index.ts';
import { flushServerEvents } from './telemetry.ts';
import { testD1 } from './test-d1.ts';

const BASE = 'https://www.liveworkspace.app';
let env: Env;
let code: string;
let batches: unknown[];

beforeEach(() => {
  code = '';
  batches = [];
  vi.stubGlobal('fetch', async () => Response.json({ success: true }));
  const limiter = { limit: async () => ({ success: true }) };
  env = {
    ENVIRONMENT: 'production',
    BASE_URL: BASE,
    BETTER_AUTH_SECRET: 'test-secret-that-is-at-least-32-characters',
    AUTH_DB: testD1().db,
    EMAIL_FROM: 'sign-in@liveworkspace.app',
    EMAIL: {
      send: async ({ subject }: { subject: string }) => {
        code ||= /\d{6}/.exec(subject)?.[0] ?? '';
      },
    },
    TURNSTILE_SECRET_KEY: 'turnstile',
    CODE_IP_LIMITER: limiter,
    CODE_EMAIL_LIMITER: limiter,
    TELEMETRY_URL: `${BASE}/api/telemetry`,
    TELEMETRY_KEY_LIVEDIAGRAM: 'ld-key',
    TELEMETRY: {
      fetch: async (request: Request) => {
        batches.push(await request.json());
        return new Response(null, { status: 204 });
      },
    },
  } as unknown as Env;
});
afterEach(async () => {
  await flushServerEvents({});
  vi.unstubAllGlobals();
});

async function post(path: string, body: unknown) {
  const after: Promise<unknown>[] = [];
  const ctx = { waitUntil: (p: Promise<unknown>) => void after.push(p) };
  const response = await worker.fetch(
    new Request(`${BASE}/api/auth${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: BASE, 'x-captcha-response': 'ok' },
      body: JSON.stringify(body),
    }),
    env,
    ctx as unknown as ExecutionContext,
  );
  expect(response.status).toBe(200);
  await Promise.all(after);
}

const counted = () =>
  (batches as { app: string; events: { category: string; action: string; type?: string }[] }[])
    .flatMap(({ app, events }) => events.map((e) => [app, e.category, e.action, e.type]))
    .filter(([, category]) => category === 'Session');

it('counts a new account once, then each sign-in once, after the response', async () => {
  const email = 'ada@example.com';
  for (let visit = 0; visit < 2; visit++) {
    code = '';
    await post('/email-otp/send-verification-otp', { email, type: 'sign-in' });
    await post('/sign-in/email-otp', { email, otp: code });
  }
  expect(counted()).toEqual([
    ['liveworkspace.app', 'Session', 'AccountCreated', 'Email'],
    ['liveworkspace.app', 'Session', 'AccountSignedIn', 'Email'],
  ]);
  expect(JSON.stringify(batches)).not.toContain(email);
});

// POST /api/community/feedback (feedback.md "Sending"): every answer, the screenshot through the media service, and
// the signed forward to the board's webhook.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Env } from '../env';
import { feedbackConfig, planOfWebhook } from './config';
import { handleFeedback, senderApp } from './route';

const HOOK = 'https://www.liveplanner.app/api/hooks/automations/plan-1/rule-1';
// A 1 x 1 PNG.
const PNG =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

type Limiter = NonNullable<Env['FEEDBACK_RATE_LIMITER']>;

function envOf(over: Partial<Env> = {}): Env {
  return {
    ENVIRONMENT: 'production',
    COMMUNITY_DB: {} as D1Database,
    FEEDBACK_WEBHOOK_URL: HOOK,
    FEEDBACK_WEBHOOK_SECRET: 'lwh_secret',
    FEEDBACK_MEDIA_KEY: 'media-key',
    FEEDBACK_MEDIA_OWNER: 'team:t1',
    ...over,
  };
}

const ORIGIN = 'https://www.liveplanner.app';

function post(body: unknown, init: { origin?: string | null; raw?: string } = {}): Request {
  const headers = new Headers({ 'Content-Type': 'application/json' });
  const origin = init.origin === undefined ? ORIGIN : init.origin;
  if (origin) headers.set('Origin', origin);
  return new Request('https://www.liveworkspace.app/api/community/feedback', {
    method: 'POST',
    headers,
    body: init.raw ?? JSON.stringify(body),
  });
}

const GOOD = {
  app: 'livediagram',
  feeling: 'Love It',
  text: 'The new board is lovely\nand fast.',
  url: 'https://www.liveplanner.app/plan/abc',
};

let webhookCalls: Request[] = [];
let webhookStatus = 202;

beforeEach(() => {
  webhookCalls = [];
  webhookStatus = 202;
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      webhookCalls.push(new Request(input, init));
      return new Response(JSON.stringify({ queued: 1 }), { status: webhookStatus });
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function hmacHex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const mac = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(message));
  return [...new Uint8Array(mac)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

describe('config', () => {
  it('reads the plan from the webhook address, and refuses anything else', () => {
    expect(planOfWebhook(HOOK)).toBe('plan-1');
    expect(planOfWebhook('https://x.test/api/hooks/automations/plan-1')).toBeNull();
    expect(planOfWebhook('https://x.test/api/hooks/automations/p/r/extra')).toBeNull();
    expect(planOfWebhook('https://x.test/elsewhere/p/r')).toBeNull();
    expect(planOfWebhook('ftp://x.test/api/hooks/automations/p/r')).toBeNull();
    expect(planOfWebhook('not a url')).toBeNull();
  });

  it("treats wrangler.toml's empty vars as not set: 503 until the rule's address and the owner are filled", () => {
    // The address and owner ship as "" (plain vars, filled by PR); the secrets are set apart.
    const shipped = { FEEDBACK_WEBHOOK_URL: '', FEEDBACK_MEDIA_OWNER: '' };
    expect(
      feedbackConfig({ ...shipped, FEEDBACK_WEBHOOK_SECRET: 's', FEEDBACK_MEDIA_KEY: 'k' }),
    ).toBeNull();
    expect(
      feedbackConfig({
        ...shipped,
        FEEDBACK_WEBHOOK_URL: ` ${HOOK} `,
        FEEDBACK_WEBHOOK_SECRET: 's',
        FEEDBACK_MEDIA_KEY: 'k',
      }),
    ).toMatchObject({ webhookUrl: HOOK, planId: 'plan-1', media: null });
  });

  it('needs the address and the secret; the media pair is optional', () => {
    expect(feedbackConfig({})).toBeNull();
    expect(feedbackConfig({ FEEDBACK_WEBHOOK_URL: HOOK })).toBeNull();
    expect(
      feedbackConfig({ FEEDBACK_WEBHOOK_URL: HOOK, FEEDBACK_WEBHOOK_SECRET: 's' })?.media,
    ).toBeNull();
    expect(feedbackConfig(envOf())).toEqual({
      webhookUrl: HOOK,
      secret: 'lwh_secret',
      planId: 'plan-1',
      media: { key: 'media-key', owner: 'team:t1' },
    });
  });
});

describe('senderApp', () => {
  it('names the app by its origin, liveworkspace.app included, localhost only in development', () => {
    const prod = { ENVIRONMENT: 'production' };
    expect(senderApp('https://www.livediagram.app', prod)).toBe('livediagram');
    expect(senderApp('https://staging.liveworkspace.app', prod)).toBe('liveworkspace');
    expect(senderApp('https://evil.test', prod)).toBeNull();
    expect(senderApp(null, prod)).toBeNull();
    expect(senderApp('http://localhost:3200', prod)).toBeNull();
    expect(senderApp('http://localhost:3200', { ENVIRONMENT: 'development' })).toBe('any');
  });
});

describe('handleFeedback', () => {
  it('forwards a signed call with the app from the origin, and answers 201 with CORS', async () => {
    const res = await handleFeedback(post(GOOD), envOf());
    expect(res.status).toBe(201);
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe(ORIGIN);
    expect(webhookCalls).toHaveLength(1);
    const call = webhookCalls[0]!;
    expect(call.url).toBe(HOOK);
    const body = await call.text();
    expect(JSON.parse(body)).toEqual({
      title: 'The new board is lovely',
      description: 'The new board is lovely\nand fast.',
      feeling: 'Love It',
      screenshot: '',
      email: '',
      // The origin's app, not the body's.
      app: 'liveplanner',
      page: GOOD.url,
    });
    const ts = call.headers.get('X-Liveworkspace-Timestamp')!;
    expect(call.headers.get('X-Liveplanner-Signature')).toBe(
      `sha256=${await hmacHex('lwh_secret', `${ts}.${body}`)}`,
    );
  });

  it('answers a preflight from an app page, and none to another site', async () => {
    const pre = (origin: string) =>
      handleFeedback(
        new Request('https://www.liveworkspace.app/api/community/feedback', {
          method: 'OPTIONS',
          headers: { Origin: origin },
        }),
        envOf(),
      );
    const ok = await pre(ORIGIN);
    expect(ok.status).toBe(204);
    expect(ok.headers.get('Access-Control-Allow-Origin')).toBe(ORIGIN);
    expect(ok.headers.get('Access-Control-Allow-Headers')).toContain('Authorization');
    expect((await pre('https://evil.test')).headers.get('Access-Control-Allow-Origin')).toBeNull();
  });

  it('refuses another method, a missing configuration and another site', async () => {
    const get = new Request('https://www.liveworkspace.app/api/community/feedback', {
      headers: { Origin: ORIGIN },
    });
    expect((await handleFeedback(get, envOf())).status).toBe(405);
    expect((await handleFeedback(post(GOOD), envOf({ FEEDBACK_WEBHOOK_SECRET: '' }))).status).toBe(
      503,
    );
    expect(
      (await handleFeedback(post(GOOD, { origin: 'https://evil.test' }), envOf())).status,
    ).toBe(403);
    expect((await handleFeedback(post(GOOD, { origin: null }), envOf())).status).toBe(403);
    expect(webhookCalls).toHaveLength(0);
  });

  it('refuses a bad body, naming the part, and an empty one', async () => {
    const bad = await handleFeedback(post({ ...GOOD, feeling: 'Meh' }), envOf());
    expect(bad.status).toBe(400);
    expect(await bad.json()).toEqual({ error: 'invalid_feedback', field: 'feeling' });
    expect((await handleFeedback(post(null, { raw: '{' }), envOf())).status).toBe(400);
    expect(
      (await handleFeedback(post({ app: 'livediagram', url: GOOD.url }), envOf())).status,
    ).toBe(400);
  });

  it('takes the body from a local page in development', async () => {
    const res = await handleFeedback(
      post(GOOD, { origin: 'http://localhost:3100' }),
      envOf({ ENVIRONMENT: 'development' }),
    );
    expect(res.status).toBe(201);
    expect(JSON.parse(await webhookCalls[0]!.text()).app).toBe('livediagram');
  });

  it('holds the network and the person to their budgets', async () => {
    const limit = vi.fn(async ({ key }: { key: string }) => ({ success: !key.startsWith('net:') }));
    const res = await handleFeedback(
      post(GOOD),
      envOf({ FEEDBACK_RATE_LIMITER: { limit } as Limiter }),
    );
    expect(res.status).toBe(429);
    expect(limit).toHaveBeenCalledWith({ key: expect.stringMatching(/^net:/) });
  });

  it('caps the body', async () => {
    const huge = 'x'.repeat(2_300_000);
    expect((await handleFeedback(post(null, { raw: huge }), envOf())).status).toBe(413);
  });

  it('stores a screenshot through the media service, for the plan and its owner, and forwards its id', async () => {
    const media = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const req = new Request(input, init);
      expect(req.url).toContain('/images?owner=team%3At1');
      expect(req.headers.get('X-Media-App')).toBe('liveplanner.app');
      expect(req.headers.get('Authorization')).toBe('Bearer media-key');
      expect(req.headers.get('X-Media-Document')).toBe('plan-1');
      return Response.json({ image: { id: 'img-9' }, deduped: false }, { status: 201 });
    });
    const res = await handleFeedback(
      post({ ...GOOD, screenshot: { type: 'image/png', data: PNG }, email: 'Sam@Example.com' }),
      envOf({ MEDIA: { fetch: media } }),
    );
    expect(res.status).toBe(201);
    expect(media).toHaveBeenCalledOnce();
    const body = JSON.parse(await webhookCalls[0]!.text());
    expect(body.screenshot).toBe('img-9');
    expect(body.email).toBe('sam@example.com');
  });

  it('answers 503 for a screenshot with no media configuration, 400 for bytes that lie, 502 when it is not stored', async () => {
    const shot = { ...GOOD, screenshot: { type: 'image/png', data: PNG } };
    expect((await handleFeedback(post(shot), envOf({ FEEDBACK_MEDIA_OWNER: '' }))).status).toBe(
      503,
    );
    const lying = { ...GOOD, screenshot: { type: 'image/webp', data: PNG } };
    const media = vi.fn(async () => Response.json({ error: 'nope' }, { status: 500 }));
    expect((await handleFeedback(post(lying), envOf({ MEDIA: { fetch: media } }))).status).toBe(
      400,
    );
    expect((await handleFeedback(post(shot), envOf({ MEDIA: { fetch: media } }))).status).toBe(502);
    expect(webhookCalls).toHaveLength(0);
  });

  it('passes on the webhook being busy, and anything else as not sent', async () => {
    webhookStatus = 429;
    expect((await handleFeedback(post(GOOD), envOf())).status).toBe(429);
    webhookStatus = 401;
    const res = await handleFeedback(post(GOOD), envOf());
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: 'feedback_not_sent' });
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('down');
      }),
    );
    expect((await handleFeedback(post(GOOD), envOf())).status).toBe(502);
  });
});

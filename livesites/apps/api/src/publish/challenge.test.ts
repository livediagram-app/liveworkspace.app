// The person check (docs/specs/040-publishing/hosting.md "The person check"): a Turnstile token checked with
// Siteverify, bound to the form's action, the site's id and the app's own host, failing closed with no secret.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Env } from '../types';

const site = vi.fn();
vi.mock('./site-registry', () => ({ siteRegistry: () => ({ site }) }));

const { handleSiteChallenge, checkHostnames, verifyChallenge, SITEVERIFY } =
  await import('./challenge');

const ENV = {
  TURNSTILE_SECRET_KEY: 'secret',
  APP_BASE_URL: 'https://www.livesites.app',
  SITES_DOMAIN: 'livesites.app',
} as unknown as Env;
const HOSTS = new Set(['www.livesites.app']);
const verdict = (v: object) => vi.fn(async () => Response.json(v));
const bound = { success: true, action: 'form', cdata: 's1', hostname: 'www.livesites.app' };
const check = (token: unknown = 'tok') => ({
  token,
  ip: '203.0.113.9',
  action: 'form' as const,
  siteId: 's1',
  hostnames: HOSTS,
});

afterEach(() => vi.unstubAllGlobals());

describe('verifyChallenge', () => {
  it('posts the secret, the token and the address to Siteverify, and passes a bound token', async () => {
    const f = verdict(bound);
    expect(await verifyChallenge(ENV, check(), f)).toBe('ok');
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(SITEVERIFY);
    const sent = new URLSearchParams(init.body as URLSearchParams);
    expect(Object.fromEntries(sent)).toEqual({
      secret: 'secret',
      response: 'tok',
      remoteip: '203.0.113.9',
    });
  });

  it("refuses a token for another action, site or hostname, or one Siteverify doesn't pass", async () => {
    for (const v of [
      { ...bound, action: 'contact' },
      { ...bound, cdata: 's2' },
      { ...bound, hostname: 'evil.example' },
      { ...bound, success: false },
    ])
      expect(await verifyChallenge(ENV, check(), verdict(v))).toBe('refused');
  });

  it('refuses no token before asking anyone, and fails closed with no secret or no Siteverify', async () => {
    const f = verdict(bound);
    expect(await verifyChallenge(ENV, check(''), f)).toBe('refused');
    expect(await verifyChallenge(ENV, check(7), f)).toBe('refused');
    expect(await verifyChallenge(ENV, check('x'.repeat(3000)), f)).toBe('refused');
    expect(f).not.toHaveBeenCalled();
    const none = { ...ENV, TURNSTILE_SECRET_KEY: undefined } as unknown as Env;
    expect(await verifyChallenge(none, check(), f)).toBe('unavailable');
    const down = vi.fn(async () => new Response('no', { status: 500 }));
    expect(await verifyChallenge(ENV, check(), down)).toBe('unavailable');
    const thrown = vi.fn(async () => Promise.reject(new Error('offline')));
    expect(await verifyChallenge(ENV, check(), thrown)).toBe('unavailable');
  });

  it("reads only success with Cloudflare's testing keys", async () => {
    const testing = {
      success: true,
      hostname: 'example.com',
      metadata: { result_with_testing_key: true },
    };
    expect(await verifyChallenge(ENV, check(), verdict(testing))).toBe('ok');
  });
});

describe('checkHostnames', () => {
  it("is the app's own host alone, never a site's custom domain", () => {
    expect([...checkHostnames(ENV)]).toEqual(['www.livesites.app']);
    expect([
      ...checkHostnames({ ...ENV, APP_BASE_URL: 'https://staging.livesites.app' } as Env),
    ]).toEqual(['staging.livesites.app']);
    expect([...checkHostnames({ ...ENV, APP_BASE_URL: 'not a url' } as Env)]).toEqual([]);
  });
});

describe('POST /api/site-challenge', () => {
  let limited = false;
  const env = () =>
    ({
      ...ENV,
      CONTACT_RATE_LIMITER: { limit: async () => ({ success: !limited }) },
    }) as unknown as Env;
  const post = (body: object, method = 'POST') =>
    handleSiteChallenge(
      new Request('https://api.internal/api/site-challenge', {
        method,
        ...(method === 'POST' ? { body: JSON.stringify(body) } : {}),
      }),
      env(),
    );
  beforeEach(() => {
    limited = false;
    site
      .mockReset()
      .mockResolvedValue({ state: 'live', buildId: 'b1', primary: 'bakery.livesites.app' });
    vi.stubGlobal('fetch', verdict(bound));
  });

  it('answers 200 for a bound token, 403 for any other', async () => {
    expect((await post({ siteId: 's1', token: 'tok', action: 'form' })).status).toBe(200);
    vi.stubGlobal('fetch', verdict({ ...bound, cdata: 's9' }));
    expect((await post({ siteId: 's1', token: 'tok', action: 'form' })).status).toBe(403);
  });

  it("refuses a token made on the site's own custom domain: the check is only ever the app's", async () => {
    site.mockResolvedValue({ state: 'live', buildId: 'b1', primary: 'www.bakery.com' });
    vi.stubGlobal('fetch', verdict({ ...bound, hostname: 'www.bakery.com' }));
    expect((await post({ siteId: 's1', token: 'tok', action: 'form' })).status).toBe(403);
    vi.stubGlobal('fetch', verdict(bound));
    expect((await post({ siteId: 's1', token: 'tok', action: 'form' })).status).toBe(200);
  });

  it('refuses a malformed body, a site not live, a busy network, and any other method', async () => {
    expect((await post({ siteId: 's1', token: 'tok', action: 'x' })).status).toBe(400);
    expect((await post({ token: 'tok', action: 'form' })).status).toBe(400);
    site.mockResolvedValueOnce({ state: 'unpublished', buildId: 'b1', primary: 'b.livesites.app' });
    expect((await post({ siteId: 's1', token: 'tok', action: 'form' })).status).toBe(404);
    limited = true;
    expect((await post({ siteId: 's1', token: 'tok', action: 'form' })).status).toBe(429);
    expect((await post({}, 'GET')).status).toBe(405);
  });
});

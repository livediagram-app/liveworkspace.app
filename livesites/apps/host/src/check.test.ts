// The person check's flow (docs/specs/040-publishing/hosting.md "The person check"): a post with no token is kept in
// KV and sent to the check page on the app's host, whose post takes it once, checks the way back is the site's own
// address, delivers, and sends the visitor back at the form's sent or failed message.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { handle } from './index';
import { clearLookupCache } from './lookup';
import { appOrigin, backIsTheSites, CHECK_TTL_S, networkOf, type KeptCheck } from './check';
import { ctx, testEnv, TestHTMLRewriter, type Stored } from './testing';
import type { Env } from './env';

const CODE = 'AbCdEfGhIjKlMnOpQrStUv';
const BASE_KV = {
  'host:bakery.livesites.app': { siteId: 's1' },
  'host:www.bakery.co.uk': { siteId: 's1' },
  'site:s1': { state: 'live', buildId: 'b1', primary: 'www.bakery.co.uk' },
  'host:other.livesites.app': { siteId: 's2' },
  'host:www.other.com': { siteId: 's2' },
  'site:s2': { state: 'live', buildId: 'b1', primary: 'www.other.com' },
};
const FILES: Record<string, Stored> = {
  'sites/s1/b1/_host/contact.json': {
    body: JSON.stringify({ contacts: { sec_1: { fields: [], sendTo: { kind: 'email' } } } }),
    contentType: 'application/json',
  },
  'sites/s1/b1/_host/forms.json': {
    body: JSON.stringify({ forms: { [CODE]: { multi: [], numbers: [], ticks: [] } } }),
    contentType: 'application/json',
  },
  'sites/s1/b1/_host/challenge.json': {
    body: JSON.stringify({ siteKey: '1x00000000000000000000AA' }),
    contentType: 'application/json',
  },
  'sites/s1/b1/404.html': { body: '<p>Page not found</p>', contentType: 'text/html' },
};

let kv: Record<string, unknown>;
let puts: { key: string; options?: KVNamespacePutOptions }[];
let api: ReturnType<typeof vi.fn<(req: Request) => Promise<Response>>>;
let planner: ReturnType<typeof vi.fn<(req: Request) => Promise<Response>>>;
let allowed: boolean;
let env: Env;
beforeEach(async () => {
  clearLookupCache();
  vi.stubGlobal('HTMLRewriter', TestHTMLRewriter);
  kv = { ...BASE_KV };
  puts = [];
  allowed = true;
  api = vi.fn(async () => Response.json({ ok: true }));
  planner = vi.fn(async () => new Response(null, { status: 201 }));
  env = testEnv({}, FILES, {
    API: { fetch: api } as unknown as Fetcher,
    PLANNER_API: { fetch: planner } as unknown as Fetcher,
    CHECK_RATE_LIMITER: { limit: async () => ({ success: allowed }) },
  });
  const { memoryKv } = await import('./testing');
  env.SITES_KV = memoryKv(kv, puts);
});

const ANSWERS = {
  _section: 'sec_1',
  _ts: String(Date.now() - 10_000),
  website: '',
  f_name: 'Ada',
  f_msg: 'Two loaves please',
  _back: '/contact',
};

function send(url: string, fields: Record<string, string>, headers: Record<string, string> = {}) {
  return handle(
    new Request(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'CF-Connecting-IP': '203.0.113.9',
        ...headers,
      },
      body: new URLSearchParams(fields),
    }),
    env,
    ctx,
  );
}

/** A contact post on the custom domain: the check page's address. */
async function keep(): Promise<{ url: URL; id: string }> {
  const res = await send('https://www.bakery.co.uk/_contact/sec_1', ANSWERS);
  expect(res.status).toBe(303);
  const url = new URL(res.headers.get('Location')!);
  return { url, id: url.pathname.split('/').pop()! };
}

const page = (url: string, init: RequestInit = {}) => handle(new Request(url, init), env, ctx);
const sendToken = (id: string, token = 'tok') =>
  send(`https://www.livesites.app/live/_check/${id}`, { 'cf-turnstile-response': token });

describe('keeping a check', () => {
  it('keeps the answers in KV for 10 minutes and sends the visitor to the app host, nothing in the address', async () => {
    const { url, id } = await keep();
    expect(url.origin).toBe('https://www.livesites.app');
    expect(url.pathname).toBe(`/live/_check/${id}`);
    expect(id).toMatch(/^[A-Za-z0-9_-]{22}$/);
    // Only the key the check page swaps for a cookie.
    expect(url.search).toMatch(/^\?k=[A-Za-z0-9_-]{22}$/);
    expect(puts).toEqual([{ key: `check:${id}`, options: { expirationTtl: CHECK_TTL_S } }]);
    expect(CHECK_TTL_S).toBe(600);
    const kept = JSON.parse(kv[`check:${id}`] as string) as KeptCheck;
    expect(kept).toMatchObject({
      kind: 'contact',
      siteId: 's1',
      buildId: 'b1',
      back: 'https://www.bakery.co.uk/contact',
      label: 'www.bakery.co.uk',
    });
    expect(kept.until).toBeGreaterThan(Date.now());
    expect(api).not.toHaveBeenCalled();
    // A second post gets a different id.
    expect((await keep()).id).not.toBe(id);
  });

  it("keeps a free address's post with its address as the visitor knows it", async () => {
    kv['site:s1'] = { state: 'live', buildId: 'b1', primary: 'bakery.livesites.app' };
    const res = await send(`https://www.livesites.app/live/bakery/_form/${CODE}`, {
      ...ANSWERS,
      _back: '/menu?x=1',
    });
    const url = new URL(res.headers.get('Location')!);
    expect(url.origin).toBe('https://www.livesites.app');
    const kept = JSON.parse(kv[`check:${url.pathname.split('/').pop()}`] as string) as KeptCheck;
    expect(kept).toMatchObject({
      kind: 'form',
      target: CODE,
      section: 'sec_1',
      back: 'https://www.livesites.app/live/bakery/menu?x=1',
      label: 'livesites.app/live/bakery',
    });
  });

  it('keeps at most what the network may, then gives the answers back with nothing kept', async () => {
    allowed = false;
    const res = await send('https://www.bakery.co.uk/_contact/sec_1', ANSWERS);
    expect(res.status).toBe(429);
    expect(await res.text()).toContain('Two loaves please');
    expect(puts).toEqual([]);
  });

  it('limits an IPv6 network by its first four groups', () => {
    expect(networkOf('2001:db8:1:2:3:4:5:6')).toBe('2001:db8:1:2');
    expect(networkOf('203.0.113.9')).toBe('203.0.113.9');
    expect(networkOf(null)).toBe('unknown');
  });

  it('names the app origin: APP_ORIGIN, the router locally, else https on APP_HOST', () => {
    expect(appOrigin({ APP_HOST: 'staging.livesites.app' })).toBe('https://staging.livesites.app');
    expect(appOrigin({ LOCAL_HOSTS: 'true' })).toBe('http://localhost:3700');
    expect(appOrigin({ APP_ORIGIN: 'http://localhost:3840/', LOCAL_HOSTS: 'true' })).toBe(
      'http://localhost:3840',
    );
  });
});

describe('the check page', () => {
  it("names the site and carries the widget, none of the answers, under the page's own policy", async () => {
    const { id } = await keep();
    const res = await page(`https://www.livesites.app/live/_check/${id}`);
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    const csp = res.headers.get('Content-Security-Policy')!;
    expect(csp).not.toContain('sandbox');
    expect(csp).toContain("script-src 'self' https://challenges.cloudflare.com");
    expect(csp).toContain('frame-src https://challenges.cloudflare.com');
    expect(csp).toContain("form-action 'self' https://www.bakery.co.uk;");
    expect(res.headers.get('Strict-Transport-Security')).toBeNull();
    const html = await res.text();
    expect(html).toContain('<h1>One More Step</h1>');
    expect(html).toContain('send your message to www.bakery.co.uk.');
    expect(html).toContain(`action="/live/_check/${id}"`);
    expect(html).toContain('data-challenge="1x00000000000000000000AA"');
    expect(html).toContain('data-action="contact" data-site="s1"');
    expect(html).toContain('href="/live/_check/host.css"');
    expect(html).toContain('src="/live/_check/check.js"');
    expect(html).toContain('<meta name="robots" content="noindex">');
    expect(html).not.toContain('Ada');
    expect(html).not.toContain('loaves');
  });

  it('escapes the address it names', async () => {
    kv['check:AAAAAAAAAAAAAAAAAAAAAA'] = JSON.stringify({
      v: 1,
      kind: 'form',
      siteId: 's1',
      buildId: 'b1',
      target: CODE,
      section: 's',
      body: '',
      back: 'https://www.bakery.co.uk/',
      label: '<b>x</b>',
      until: Date.now() + 60_000,
    });
    const html = await (
      await page('https://www.livesites.app/live/_check/AAAAAAAAAAAAAAAAAAAAAA')
    ).text();
    expect(html).toContain('your answers to &lt;b&gt;x&lt;/b&gt;.');
  });

  it('serves its own stylesheet and script on the app host', async () => {
    const css = await page('https://www.livesites.app/live/_check/host.css');
    expect(css.headers.get('Content-Type')).toContain('text/css');
    const js = await page('https://www.livesites.app/live/_check/check.js');
    expect(js.headers.get('Content-Type')).toContain('javascript');
    expect(await js.text()).toContain('turnstile.render');
  });

  it("is only ever on the app host: on a custom domain the path is the site's own", async () => {
    const { id } = await keep();
    const res = await page(`https://www.bakery.co.uk/live/_check/${id}`);
    expect(res.status).toBe(404);
    expect(await res.text()).toContain('Page not found');
  });

  it('answers an unknown, malformed or out-of-time id with the expired page', async () => {
    expect(
      (await page('https://www.livesites.app/live/_check/AAAAAAAAAAAAAAAAAAAAAA')).status,
    ).toBe(410);
    const bad = await page('https://www.livesites.app/live/_check/nope');
    expect(bad.status).toBe(404);
    expect(await bad.text()).toContain('This Step Has Expired');
    const { id } = await keep();
    const kept = JSON.parse(kv[`check:${id}`] as string) as KeptCheck;
    kv[`check:${id}`] = JSON.stringify({ ...kept, until: Date.now() - 1 });
    expect((await page(`https://www.livesites.app/live/_check/${id}`)).status).toBe(410);
    expect((await sendToken(id)).status).toBe(410);
    expect(api).not.toHaveBeenCalled();
    expect(
      (await page(`https://www.livesites.app/live/_check/${id}`, { method: 'PUT' })).status,
    ).toBe(405);
  });
});

describe('sending from the check page', () => {
  it('delivers once, then sends the visitor back to their page at the sent message', async () => {
    const { id } = await keep();
    const res = await sendToken(id);
    expect(res.status).toBe(303);
    expect(res.headers.get('Location')).toBe('https://www.bakery.co.uk/contact#form-sent-sec_1');
    const asked = api.mock.calls[0]![0];
    expect(new URL(asked.url).pathname).toBe('/api/site-contact');
    expect(asked.headers.get('CF-Connecting-IP')).toBe('203.0.113.9');
    expect(await asked.json()).toEqual({
      siteId: 's1',
      sectionId: 'sec_1',
      answers: { f_name: 'Ada', f_msg: 'Two loaves please' },
      challenge: 'tok',
      sendId: expect.stringMatching(/^[A-Za-z0-9_-]{22}$/),
    });
    // The answers are gone, and a second press or a refresh is told it was sent.
    expect(kv[`check:${id}`]).not.toContain('loaves');
    for (const again of [
      await sendToken(id, 'tok2'),
      await page(`https://www.livesites.app/live/_check/${id}`),
    ])
      expect(again.headers.get('Location')).toBe(
        'https://www.bakery.co.uk/contact#form-sent-sec_1',
      );
    expect(api).toHaveBeenCalledTimes(1);
  });

  it('offers Try Again for a Send with no token, the answers still kept', async () => {
    const { id } = await keep();
    const res = await send(`https://www.livesites.app/live/_check/${id}`, {});
    expect(res.status).toBe(403);
    expect(await res.text()).toContain("The check that you're a person didn't finish.");
    expect(kv[`check:${id}`]).toBeDefined();
    expect(api).not.toHaveBeenCalled();
  });

  it('keeps the answers and offers Try Again when the token is refused', async () => {
    api.mockResolvedValueOnce(new Response(null, { status: 403 }));
    const { id } = await keep();
    const res = await sendToken(id);
    expect(res.status).toBe(403);
    expect(await res.text()).toContain('Try Again</button>');
    expect(kv[`check:${id}`]).toContain('loaves');
  });

  it("checks a Form section's token with the api, then passes the answers to liveplanner", async () => {
    const res = await send(`https://www.bakery.co.uk/_form/${CODE}`, {
      ...ANSWERS,
      'q.q_1': 'Yes',
    });
    const id = new URL(res.headers.get('Location')!).pathname.split('/').pop()!;
    const done = await sendToken(id);
    expect(done.headers.get('Location')).toBe('https://www.bakery.co.uk/contact#form-sent-sec_1');
    const checked = api.mock.calls[0]![0];
    expect(new URL(checked.url).pathname).toBe('/api/site-challenge');
    expect(await checked.json()).toEqual({ siteId: 's1', token: 'tok', action: 'form' });
    expect(await planner.mock.calls[0]![0].json()).toEqual({
      answers: { q_1: 'Yes' },
      sendId: expect.stringMatching(/^[A-Za-z0-9_-]{22}$/),
    });
  });

  it('sends nothing on for a site no longer live', async () => {
    const { id } = await keep();
    kv['site:s1'] = { state: 'unpublished', buildId: 'b1', primary: 'www.bakery.co.uk' };
    clearLookupCache();
    const res = await sendToken(id);
    expect(res.status).toBe(410);
    expect(res.headers.get('Location')).toBeNull();
    expect(api).not.toHaveBeenCalled();
  });

  it("never redirects anywhere but the site's own address", async () => {
    const tamper = (back: string) => {
      kv['check:AAAAAAAAAAAAAAAAAAAAAA'] = JSON.stringify({
        v: 1,
        kind: 'contact',
        siteId: 's1',
        buildId: 'b1',
        target: 'sec_1',
        section: 'sec_1',
        body: 'f_name=Ada',
        back,
        label: 'x',
        until: Date.now() + 60_000,
      });
      return sendToken('AAAAAAAAAAAAAAAAAAAAAA');
    };
    for (const back of [
      'https://evil.example/',
      'https://www.other.com/',
      'https://www.livesites.app/live/other/',
      'https://www.livesites.app/elsewhere',
      'http://www.bakery.co.uk/',
      'https://user@www.bakery.co.uk/',
      'javascript:alert(1)',
      'not an address',
    ]) {
      const res = await tamper(back);
      expect(res.status, back).toBe(410);
      expect(res.headers.get('Location'), back).toBeNull();
    }
    expect(api).not.toHaveBeenCalled();
    const ok = await tamper('https://www.livesites.app/live/bakery/contact');
    expect(ok.headers.get('Location')).toBe(
      'https://www.livesites.app/live/bakery/contact#form-sent-sec_1',
    );
  });

  it('takes plain http only locally', async () => {
    const kept = { siteId: 's1', back: 'http://www.bakery.co.uk/' } as KeptCheck;
    expect(await backIsTheSites(env, kept)).toBe(false);
    expect(await backIsTheSites({ ...env, LOCAL_HOSTS: 'true' }, kept)).toBe(true);
  });
});

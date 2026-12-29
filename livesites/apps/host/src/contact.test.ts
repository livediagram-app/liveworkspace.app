// Contact answers through the host (docs/specs/040-publishing/hosting.md "Contact answers"): only a form the live
// build names, the honeypot and the time trap, the answers by field passed on to the api, with and without the script.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { handle } from './index';
import { clearLookupCache } from './lookup';
import { contactAnswers } from './contact';
import { resolvePath } from './paths';
import { ctx, testEnv, TestHTMLRewriter, type Stored } from './testing';

const KV = {
  'host:bakery.livesites.app': { siteId: 's1' },
  'site:s1': { state: 'live', buildId: 'b1', primary: 'bakery.livesites.app' },
};
const FILES: Record<string, Stored> = {
  'sites/s1/b1/_host/contact.json': {
    body: JSON.stringify({
      siteName: 'Bakery',
      contacts: { sec_1: { fields: [], sendTo: { kind: 'email' } } },
    }),
    contentType: 'application/json',
  },
  'sites/s1/b1/404.html': { body: '<p>Page not found</p>', contentType: 'text/html' },
};

let api: ReturnType<typeof vi.fn<(req: Request) => Promise<Response>>>;
beforeEach(() => {
  clearLookupCache();
  vi.stubGlobal('HTMLRewriter', TestHTMLRewriter);
  api = vi.fn(async () => new Response(null, { status: 201 }));
});

function post(fields: Record<string, string>, opts: { json?: boolean; section?: string } = {}) {
  return handle(
    new Request(`https://www.livesites.app/live/bakery/_contact/${opts.section ?? 'sec_1'}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Referer: 'https://www.livesites.app/live/bakery/contact',
        'CF-Connecting-IP': '203.0.113.9',
        ...(opts.json ? { Accept: 'application/json' } : {}),
      },
      body: new URLSearchParams(fields),
    }),
    testEnv(KV, FILES, { API: { fetch: api } as unknown as Fetcher }),
    ctx,
  );
}

const filled = {
  _section: 'sec_1',
  _ts: String(Date.now() - 10_000),
  website: '',
  f_name: 'Ada',
  f_email: 'ada@example.com',
  f_msg: '  Two loaves please  ',
  'cf-turnstile-response': 'tok',
};

describe('POST /_contact/<section id>', () => {
  it('resolves the path', () => {
    expect(resolvePath('/_contact/sec_1')).toEqual({ kind: 'contact', sectionId: 'sec_1' });
  });

  it('passes the answers on to the api with the visitor network and sends the visitor back to the page', async () => {
    const res = await post(filled);
    expect(res.status).toBe(303);
    expect(res.headers.get('Location')).toBe('/live/bakery/contact#form-sent-sec_1');
    const sent = api.mock.calls[0]![0];
    expect(new URL(sent.url).pathname).toBe('/api/site-contact');
    expect(sent.headers.get('CF-Connecting-IP')).toBe('203.0.113.9');
    expect(await sent.json()).toEqual({
      siteId: 's1',
      sectionId: 'sec_1',
      answers: { f_name: 'Ada', f_email: 'ada@example.com', f_msg: 'Two loaves please' },
      challenge: 'tok',
    });
  });

  it("answers a post with no person check with the host's own check page, carrying the answers back", async () => {
    const withKey = {
      ...FILES,
      'sites/s1/b1/_host/challenge.json': {
        body: JSON.stringify({ siteKey: '1x00000000000000000000AA' }),
        contentType: 'application/json',
      },
    };
    const { 'cf-turnstile-response': _token, ...untoken } = filled;
    const res = await handle(
      new Request('https://www.livesites.app/live/bakery/_contact/sec_1', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ ...untoken, f_msg: '<b>hi</b>', _back: '/contact' }),
      }),
      testEnv(KV, withKey, { API: { fetch: api } as unknown as Fetcher }),
      ctx,
    );
    expect(res.status).toBe(200);
    const csp = res.headers.get('Content-Security-Policy')!;
    expect(csp).not.toContain('sandbox');
    expect(csp).toContain("script-src 'self' https://challenges.cloudflare.com");
    expect(csp).toContain('frame-src https://challenges.cloudflare.com');
    expect(res.headers.get('Strict-Transport-Security')).toBeNull();
    const html = await res.text();
    expect(html).toContain('action="/live/bakery/_contact/sec_1"');
    expect(html).toContain('data-challenge="1x00000000000000000000AA"');
    expect(html).toContain('data-action="contact" data-site="s1"');
    expect(html).toContain('<input type="hidden" name="f_msg" value="&lt;b&gt;hi&lt;/b&gt;">');
    expect(html).toContain('name="_back" value="/contact"');
    expect(html).toContain('src="/live/bakery/_host/challenge.js"');
    expect(api).not.toHaveBeenCalled();
    // A script's post with no token is refused in words; so is a build with no site key.
    const json = await post(untoken, { json: true });
    expect(json.status).toBe(403);
    expect(await json.json()).toMatchObject({
      ok: false,
      message: expect.stringMatching(/by a person/),
    });
    expect((await post(untoken)).headers.get('Location')).toBe(
      '/live/bakery/contact#form-error-sec_1',
    );
  });

  it('serves the check page script', async () => {
    const res = await handle(
      new Request('https://www.livesites.app/live/bakery/_host/challenge.js'),
      testEnv(KV, FILES),
      ctx,
    );
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toContain('javascript');
    expect(await res.text()).toContain('turnstile.render');
  });

  it('sends a plain post back to the page the form script named', async () => {
    const res = await post({ ...filled, _back: '/menu?x=1' });
    expect(res.headers.get('Location')).toBe('/live/bakery/menu?x=1#form-sent-sec_1');
    const evil = await post({ ...filled, _back: '//evil.example/' });
    expect(evil.headers.get('Location')).toBe('/live/bakery/contact#form-sent-sec_1');
  });

  it('answers the script in JSON', async () => {
    const res = await post(filled, { json: true });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
  });

  it('thanks a filled honeypot without passing anything on', async () => {
    const res = await post({ ...filled, website: 'spam.example' }, { json: true });
    expect(await res.json()).toEqual({ ok: true });
    expect(api).not.toHaveBeenCalled();
  });

  it('refuses a post made too soon after the page loaded', async () => {
    const res = await post({ ...filled, _ts: String(Date.now()) }, { json: true });
    expect(res.status).toBe(429);
    expect(api).not.toHaveBeenCalled();
  });

  it('refuses a section the live build does not name, and an empty form', async () => {
    expect((await post(filled, { json: true, section: 'sec_x' })).status).toBe(404);
    expect((await post({ _ts: filled._ts }, { json: true })).status).toBe(400);
    expect(api).not.toHaveBeenCalled();
  });

  it("says the api's refusal in words, back at the form's error", async () => {
    api.mockResolvedValueOnce(new Response(null, { status: 429 }));
    const res = await post(filled, { json: true });
    expect(res.status).toBe(429);
    expect((await res.json<{ message: string }>()).message).toMatch(/Too many messages/);
    api.mockResolvedValueOnce(new Response(null, { status: 502 }));
    expect((await post(filled)).headers.get('Location')).toBe(
      '/live/bakery/contact#form-error-sec_1',
    );
  });
});

describe('contactAnswers', () => {
  it("keeps the fields' first values, trimmed, and leaves out the form's own parts", () => {
    const form = new URLSearchParams('_ts=1&website=&a=%20x%20&a=y&b=&bad%20name=z');
    expect(contactAnswers(form)).toEqual({ a: 'x' });
  });
});

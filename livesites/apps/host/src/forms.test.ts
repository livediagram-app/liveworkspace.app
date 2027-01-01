// Form answers through the host (docs/specs/040-publishing/hosting.md "Form answers"): only a form the live build
// names, the honeypot and the time trap, liveplanner's answer in the visitor's words, with and without the script.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { handle } from './index';
import { clearLookupCache } from './lookup';
import { MIN_FILL_MS } from './form-post';
import { answersOf } from './forms';
import { resolvePath } from './paths';
import { ctx, testEnv, TestHTMLRewriter, type Stored } from './testing';

const CODE = 'AbCdEfGhIjKlMnOpQrStUv';
const KV = {
  'host:bakery.livesites.app': { siteId: 's1' },
  'site:s1': { state: 'live', buildId: 'b1', primary: 'bakery.livesites.app' },
};
const FILES: Record<string, Stored> = {
  'sites/s1/b1/_host/forms.json': {
    body: JSON.stringify({
      forms: { [CODE]: { multi: ['q_days'], numbers: ['q_n'], ticks: ['q_ok'] } },
    }),
    contentType: 'application/json',
  },
  'sites/s1/b1/404.html': { body: '<p>Page not found</p>', contentType: 'text/html' },
};

let planner: ReturnType<typeof vi.fn<(req: Request) => Promise<Response>>>;
let checker: ReturnType<typeof vi.fn<(req: Request) => Promise<Response>>>;
beforeEach(() => {
  checker = vi.fn(async () => Response.json({ ok: true }));
  clearLookupCache();
  vi.stubGlobal('HTMLRewriter', TestHTMLRewriter);
  planner = vi.fn(async () => new Response(JSON.stringify({ number: 7 }), { status: 201 }));
});

const env = () =>
  testEnv(KV, FILES, {
    PLANNER_API: { fetch: planner } as unknown as Fetcher,
    API: { fetch: checker } as unknown as Fetcher,
  });

function post(
  fields: Record<string, string | string[]>,
  opts: { json?: boolean; code?: string } = {},
) {
  const body = new URLSearchParams();
  for (const [k, v] of Object.entries(fields)) for (const x of [v].flat()) body.append(k, x);
  return handle(
    new Request(`https://www.livesites.app/live/bakery/_form/${opts.code ?? CODE}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Referer: 'https://www.livesites.app/live/bakery/classes',
        'CF-Connecting-IP': '203.0.113.9',
        ...(opts.json ? { Accept: 'application/json' } : {}),
      },
      body,
    }),
    env(),
    ctx,
  );
}

const filled = {
  _section: 'sf',
  _ts: String(Date.now() - 10_000),
  website: '',
  'q.q_name': 'Ada',
  'q.q_days': ['Saturday', 'Sunday'],
  'q.q_n': '4',
  'q.q_ok': 'true',
  'cf-turnstile-response': 'tok',
};

describe('POST /_form/<code>', () => {
  it('passes the answers on in liveplanner shape, with the visitor network, and sends them back to the page', async () => {
    const res = await post(filled);
    expect(res.status).toBe(303);
    expect(res.headers.get('Location')).toBe('/live/bakery/classes#form-sent-sf');
    const sent = planner.mock.calls[0]![0];
    expect(new URL(sent.url).pathname).toBe(`/api/forms/${CODE}/responses`);
    expect(sent.headers.get('CF-Connecting-IP')).toBe('203.0.113.9');
    expect(await sent.json()).toEqual({
      answers: { q_name: 'Ada', q_days: ['Saturday', 'Sunday'], q_n: 4, q_ok: true },
    });
  });

  it("checks the person check's token with the api before liveplanner hears of it", async () => {
    await post(filled);
    const asked = checker.mock.calls[0]![0];
    expect(new URL(asked.url).pathname).toBe('/api/site-challenge');
    expect(asked.headers.get('CF-Connecting-IP')).toBe('203.0.113.9');
    expect(await asked.json()).toEqual({ siteId: 's1', token: 'tok', action: 'form' });
    checker.mockResolvedValueOnce(new Response(null, { status: 403 }));
    planner.mockClear();
    const refused = await post(filled, { json: true });
    expect(refused.status).toBe(403);
    expect(await refused.json()).toMatchObject({ message: expect.stringMatching(/by a person/) });
    const { 'cf-turnstile-response': _t, ...untoken } = filled;
    expect((await post(untoken, { json: true })).status).toBe(403);
    expect(planner).not.toHaveBeenCalled();
  });

  it('answers the script in JSON, with liveplanner refusals in words beside their questions', async () => {
    planner.mockResolvedValueOnce(
      new Response(
        JSON.stringify({ error: 'invalid_answers', errors: { q_email: 'not_an_email' } }),
        {
          status: 400,
        },
      ),
    );
    const res = await post(filled, { json: true });
    expect(res.status).toBe(400);
    // The form script reads this from its sandboxed page's opaque origin (hosting.md "Headers").
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe('*');
    expect(await res.json()).toEqual({
      ok: false,
      status: 400,
      message: 'Some answers need another look.',
      errors: { q_email: 'Enter an email address.' },
    });
  });

  it('says a closed form is closed, and gives the answers back without the script', async () => {
    planner.mockResolvedValueOnce(new Response('{}', { status: 409 }));
    const res = await post(filled);
    expect(res.status).toBe(409);
    const html = await res.text();
    expect(html).toContain("isn't taking answers from this form right now.");
    expect(html).not.toContain('Try Again');
    expect(html).toContain('href="/live/bakery/classes"');
  });

  it('thanks and drops a filled honeypot', async () => {
    const res = await post({ ...filled, website: 'https://spam.example' }, { json: true });
    expect(res.status).toBe(200);
    expect(planner).not.toHaveBeenCalled();
  });

  it('refuses a post made too soon after its page loaded, but not one with no stamp', async () => {
    const quick = await post(
      { ...filled, _ts: String(Date.now() - MIN_FILL_MS / 2) },
      { json: true },
    );
    expect(quick.status).toBe(429);
    expect((await quick.json<{ message: string }>()).message).toBe(
      'That was quick. Wait a moment and send it again.',
    );
    const noScript = await post({ ...filled, _ts: '' });
    expect(noScript.headers.get('Location')).toBe('/live/bakery/classes#form-sent-sf');
  });

  it('passes on only a form the live build names', async () => {
    const res = await post(filled, { json: true, code: 'ZZZZZZZZZZZZZZZZZZZZZZ' });
    expect(res.status).toBe(404);
    expect(planner).not.toHaveBeenCalled();
  });

  it('never serves the host files of a build', async () => {
    expect(resolvePath('/_host/forms.json')).toEqual({ kind: 'hidden' });
    expect(resolvePath('/_host/published.json')).toEqual({ kind: 'hidden' });
    expect(resolvePath('/_host/host.css')).toEqual({ kind: 'host-css' });
    const res = await handle(
      new Request('https://www.livesites.app/live/bakery/_host/forms.json'),
      env(),
      ctx,
    );
    expect(res.status).toBe(404);
  });
});

describe('answersOf', () => {
  it('leaves out empty answers and anything that is not a question', () => {
    const form = new URLSearchParams('q.a=&q.b=%20hi%20&_ts=1&website=&q.bad%2Fid=x');
    expect(answersOf(form, { multi: [], numbers: [], ticks: [] })).toEqual({ b: 'hi' });
  });
});

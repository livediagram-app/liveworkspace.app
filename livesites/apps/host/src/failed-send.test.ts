// A form that can't be sent keeps what the visitor wrote (docs/specs/040-publishing/hosting.md "When it can't be
// sent"): every failure, for both kinds of form at both kinds of address, before the answers are kept and after; who
// is shown them; and that trying again sends one message.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CHALLENGE_JS } from './challenge';
import type { KeptCheck } from './check';
import { CONTACT_WORDS } from './contact';
import type { Env } from './env';
import { handle } from './index';
import { clearLookupCache } from './lookup';
import { ctx, memoryKv, testEnv, TestHTMLRewriter, type Stored } from './testing';

const CODE = 'AbCdEfGhIjKlMnOpQrStUv';
const json = (body: object): Stored => ({
  body: JSON.stringify(body),
  contentType: 'application/json',
});
const FILES: Record<string, Stored> = {
  'sites/s1/b1/_host/contact.json': json({
    contacts: {
      sec_1: {
        fields: [
          { id: 'f_name', label: 'Your Name', kind: 'text' },
          { id: 'f_topic', label: 'Topic', kind: 'select' },
          { id: 'f_msg', label: 'Message', kind: 'textarea' },
        ],
        sendTo: { kind: 'email' },
      },
    },
  }),
  'sites/s1/b1/_host/forms.json': json({
    forms: {
      [CODE]: {
        multi: ['q_days'],
        numbers: ['q_n'],
        ticks: ['q_ok'],
        fields: [
          { id: 'q_name', label: 'Name', type: 'short' },
          { id: 'q_site', label: 'Website', type: 'link' },
          { id: 'q_days', label: 'Which days?', type: 'multi' },
          { id: 'q_n', label: 'How many?', type: 'number' },
          { id: 'q_ok', label: 'Agree', type: 'checkbox' },
          { id: 'q_more', label: 'Anything else?', type: 'paragraph' },
          { id: 'q_when', label: 'When?', type: 'datetime' },
        ],
      },
    },
  }),
  'sites/s1/b1/_host/challenge.json': json({ siteKey: '1x00000000000000000000AA' }),
};
const CONTACT = { _section: 'sec_1', f_name: 'Ada', f_topic: 'Bread', f_msg: 'Two loaves\nplease' };
const FORM = {
  _section: 'sf',
  'q.q_name': 'Ada',
  'q.q_site': 'bakery',
  'q.q_days': 'Monday',
  'q.q_ok': 'true',
};
const APP = 'https://www.livesites.app';
const CUSTOM = 'https://www.bakery.co.uk';
const FREE = `${APP}/live/bakery`;

type Door = ReturnType<typeof vi.fn<(req: Request) => Promise<Response>>>;
let kv: Record<string, unknown>;
let files: Record<string, Stored>;
let api: Door;
let planner: Door;
let allowed: boolean;
let env: Env;
beforeEach(() => {
  clearLookupCache();
  vi.stubGlobal('HTMLRewriter', TestHTMLRewriter);
  for (const level of ['info', 'warn', 'error'] as const)
    vi.spyOn(console, level).mockImplementation(() => {});
  kv = {
    'host:bakery.livesites.app': { siteId: 's1' },
    'host:www.bakery.co.uk': { siteId: 's1' },
    'site:s1': { state: 'live', buildId: 'b1', primary: 'bakery.livesites.app' },
  };
  files = { ...FILES };
  allowed = true;
  api = vi.fn(async () => Response.json({ ok: true }));
  planner = vi.fn(async () => Response.json({ number: 1 }, { status: 201 }));
  env = testEnv({}, files, {
    API: { fetch: api } as unknown as Fetcher,
    PLANNER_API: { fetch: planner } as unknown as Fetcher,
    CHECK_RATE_LIMITER: { limit: async () => ({ success: allowed }) },
  });
  env.SITES_KV = memoryKv(kv);
});

const ask = (url: string, init: RequestInit = {}) => handle(new Request(url, init), env, ctx);
const post = (
  url: string,
  fields: Record<string, string> | string[][],
  headers: Record<string, string> = {},
) =>
  ask(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', ...headers },
    body: new URLSearchParams(fields),
  });

/** A form posted and its check page opened, as a browser does: its clean address and its cookie. */
async function start(url: string, fields: Record<string, string> | string[][]) {
  const kept = await post(url, fields);
  expect(kept.status).toBe(303);
  const opened = await ask(kept.headers.get('Location')!);
  expect(opened.status).toBe(303);
  const at = new URL(opened.headers.get('Location')!, APP);
  expect(at.search).toBe('');
  const set = opened.headers.get('Set-Cookie')!;
  return {
    at: at.href,
    key: `check:${at.pathname.split('/').pop()}`,
    set,
    cookie: set.split(';')[0]!,
  };
}
type Started = Awaited<ReturnType<typeof start>>;
const token = (s: Started, headers: Record<string, string> = { Cookie: s.cookie }, value = 'tok') =>
  post(s.at, { 'cf-turnstile-response': value }, headers);

const KINDS = [
  ['contact', '/_contact/sec_1', CONTACT, ['Two loaves\nplease', 'Your Name', 'Bread']],
  ['form', `/_form/${CODE}`, FORM, ['bakery', 'Which days?', 'Monday', '<dd>Yes</dd>']],
] as const;
const PLACES = [
  ['a free address', FREE],
  ['a custom domain', CUSTOM],
] as const;

describe.each(PLACES)('on %s', (_place, base) => {
  describe.each(KINDS)('a %s', (kind, path, fields, written) => {
    const back = `${base}/contact`;
    const posted = { ...fields, _back: '/contact' };
    /** The door the answers go through last. */
    const door = () => (kind === 'form' ? planner : api);

    it('shows everything written when sending fails, and sends it on the next try', async () => {
      const s = await start(`${base}${path}`, posted);
      door().mockRejectedValueOnce(new Error('down'));
      const res = await token(s);
      expect(res.status).toBe(502);
      expect(res.headers.get('Cache-Control')).toBe('no-store');
      expect(res.headers.get('Referrer-Policy')).toBe('strict-origin');
      expect(res.headers.get('Content-Security-Policy')).not.toContain('script-src');
      const html = await res.text();
      for (const words of written) expect(html).toContain(words);
      expect(html).toMatch(
        /<h1 tabindex="-1" autofocus>Your (Message Wasn't|Answers Weren't) Sent/,
      );
      expect(html).toContain(`href="${back}"`);
      // Try Again asks for a new check at the same address, then one message goes.
      const again = await post(s.at, { _try: kind }, { Cookie: s.cookie });
      expect(new URL(again.headers.get('Location')!, APP).href).toBe(s.at);
      expect(await (await ask(s.at)).text()).toContain('One More Step');
      const sent = await token(s, undefined, 'tok2');
      expect(sent.headers.get('Location')).toBe(`${back}#form-sent-${fields._section}`);
      expect(sent.headers.get('Set-Cookie')).toContain('Max-Age=0');
      const ids = await Promise.all(
        door()
          .mock.calls.map(([req]) => req)
          .filter((req) => !req.url.endsWith('/site-challenge'))
          .map(async (req) => (await req.json<{ sendId: string }>()).sendId),
      );
      expect(ids).toHaveLength(2);
      expect(new Set(ids).size).toBe(1);
      expect(s.at).not.toContain(ids[0]);
    });

    it.each([
      ['limited', () => void (allowed = false), 429],
      [
        'not kept',
        () =>
          void (env.SITES_KV = {
            ...env.SITES_KV,
            put: async () => {
              throw new Error('down');
            },
          } as unknown as KVNamespace),
        502,
      ],
    ])('gives the answers back at the site when they are %s', async (_why, arrange, status) => {
      arrange();
      const res = await post(`${base}${path}`, posted);
      expect(res.status).toBe(status);
      expect(res.headers.get('Cache-Control')).toBe('no-store');
      const html = await res.text();
      for (const words of written) expect(html).toContain(words);
      const prefix = new URL(base).pathname.replace(/\/$/, '');
      expect(html).toContain(`action="${prefix}${path}"`);
      expect(html).toContain('name="_back" value="/contact"');
      expect(html).toContain(`href="${prefix}/contact"`);
    });

    it('gives back one sent too quickly, its stamp kept so the next try passes', async () => {
      const stamp = String(Date.now());
      const html = await (await post(`${base}${path}`, { ...posted, _ts: stamp })).text();
      expect(html).toContain('That was quick.');
      expect(html).toContain(`name="_ts" value="${stamp}"`);
      for (const words of written) expect(html).toContain(words);
    });

    it('says a form gone from the site is gone, with the answers to copy', async () => {
      const other = path.replace(/.$/, 'z');
      const res = await post(`${base}${other}`, posted);
      expect(res.status).toBe(404);
      const html = await res.text();
      expect(html).toContain("This form isn't on the site any more.");
      expect(html).toContain('Answer 1');
      for (const words of written.filter((w) => w !== 'Your Name' && w !== 'Which days?'))
        expect(html).toContain(words.replace('<dd>Yes</dd>', '<dd>true</dd>'));
      expect(html).not.toContain('Try Again');
    });
  });
});

describe('who is shown the answers', () => {
  it('shows them only to the browser with the key, which no address on screen holds', async () => {
    const s = await start(`${CUSTOM}/_contact/sec_1`, CONTACT);
    expect(s.set).toMatch(
      /^ls_check=[A-Za-z0-9_-]{22}; Path=\/live\/_check\/[A-Za-z0-9_-]{22}; Max-Age=600; HttpOnly; SameSite=Lax; Secure$/,
    );
    api.mockImplementation(async () => new Response(null, { status: 503 }));
    for (const headers of [{ Cookie: '' }, { Cookie: 'ls_check=AAAAAAAAAAAAAAAAAAAAAA' }]) {
      const html = await (await token(s, headers)).text();
      expect(html).not.toMatch(/Ada|loaves|Bread/);
      // Still kept, so it can still be sent.
      expect(html).toContain('What you wrote is still kept');
      expect(html).toContain('Try Again</button>');
    }
    // Nor does opening the address show them, with the key or without.
    expect(await (await ask(s.at, { headers: { Cookie: s.cookie } })).text()).not.toContain('Ada');
  });

  it('changes nothing for another browser', async () => {
    const s = await start(`${CUSTOM}/_contact/sec_1`, CONTACT);
    await post(s.at, { _try: 'contact', 'e.f_msg': 'Forged' });
    expect(kv[s.key]).not.toContain('Forged');
    await post(
      s.at,
      { _try: 'contact', 'e.f_msg': 'Mine', 'e.f_topic': 'X', 'e._back': '/x' },
      {
        Cookie: s.cookie,
      },
    );
    const body = new URLSearchParams((JSON.parse(kv[s.key] as string) as KeptCheck).body);
    expect(body.get('f_msg')).toBe('Mine');
    expect(body.get('f_topic')).toBe('Bread');
    expect(body.get('_back')).toBeNull();
  });

  it('sets no cookie for a key that is not one', async () => {
    const res = await ask(`${APP}/live/_check/AAAAAAAAAAAAAAAAAAAAAA?k=a;b`);
    expect(res.status).toBe(303);
    expect(res.headers.get('Set-Cookie')).toBeNull();
  });

  it('never logs a word of them', async () => {
    const s = await start(`${CUSTOM}/_contact/sec_1`, CONTACT);
    api.mockRejectedValueOnce(new Error('down'));
    await token(s);
    const logged = [console.info, console.warn, console.error].flatMap(
      (l) => vi.mocked(l).mock.calls,
    );
    expect(logged.length).toBeGreaterThan(0);
    expect(JSON.stringify(logged)).not.toMatch(/Ada|loaves|Bread/);
  });
});

describe('what each failure says', () => {
  const contactPage = async (
    answered: () => Promise<Response>,
    fields: Record<string, string> = CONTACT,
  ) => {
    const s = await start(`${CUSTOM}/_contact/sec_1`, fields);
    api.mockImplementationOnce(answered);
    return { s, html: await (await token(s)).text() };
  };
  const error = (status: number, code?: string) => async () =>
    Response.json({ error: code }, { status });

  it.each([
    [error(403, 'challenge'), 'check that a person sent it'],
    [error(429, 'busy'), 'Too many people are sending at once.'],
    [error(503, 'not_sent'), 'Something went wrong'],
    [error(409, 'sending'), 'Your Message Is Still Being Sent'],
  ])('offers Try Again for one that may pass (%#)', async (answered, words) => {
    const { html } = await contactPage(answered);
    expect(html).toContain(words);
    expect(html).toContain('Try Again</button>');
    expect(html).toContain('Two loaves');
  });

  it.each([
    [error(404, 'gone'), "isn't on the site any more"],
    [error(409, 'not_sent'), "isn't taking messages from this form right now"],
    [error(413, 'not_sent'), "isn't taking messages from this form right now"],
    [error(409, 'unsure'), 'Your Message May Have Arrived'],
    [error(400, 'empty'), 'Nothing was written'],
  ])('only gives back one that never will (%#)', async (answered, words) => {
    const { html } = await contactPage(answered);
    expect(html).toContain(words);
    expect(html).not.toContain('Try Again</button>');
    expect(html).toContain('Two loaves');
  });

  it('asks for the longest answer to be shortened when the whole is too large', async () => {
    const { html } = await contactPage(error(413, 'too_large'));
    expect(html).toMatch(
      /<textarea id="a1" name="e.f_msg"[^>]*aria-describedby="a1-e">\nTwo loaves/,
    );
    expect(html).toContain('Make this shorter.');
  });

  it("says a full or missing form isn't taking answers", async () => {
    for (const [status, body] of [
      [413, { error: 'form_full' }],
      [404, { error: 'form_not_found' }],
    ] as const) {
      const s = await start(`${CUSTOM}/_form/${CODE}`, FORM);
      planner.mockResolvedValueOnce(Response.json(body, { status }));
      const html = await (await token(s)).text();
      expect(html).toContain("isn't taking answers from this form right now");
      expect(html).not.toContain('Try Again</button>');
    }
  });

  it("says so when the check can't be made, and when a network has made too many", async () => {
    for (const [status, words] of [
      [503, 'Something went wrong'],
      [403, 'check that a person sent them'],
      [429, 'Too many people'],
    ] as const) {
      const s = await start(`${CUSTOM}/_form/${CODE}`, FORM);
      api.mockResolvedValueOnce(Response.json({}, { status }));
      const html = await (await token(s)).text();
      expect(html).toContain(words);
      expect(html).toContain('Try Again</button>');
    }
    expect(planner).not.toHaveBeenCalled();
  });

  it('keeps the answers when anything breaks on the way', async () => {
    const s = await start(`${CUSTOM}/_form/${CODE}`, FORM);
    const read = env.SITES_BUCKET.get.bind(env.SITES_BUCKET);
    let broken = true;
    env.SITES_BUCKET.get = async (key: string) => {
      if (!broken) return read(key);
      broken = false;
      throw new Error('r2');
    };
    const res = await token(s);
    expect(res.status).toBe(502);
    expect(await res.text()).toContain('Monday');
    for (const path of ['/_contact/sec_1', `/_form/${CODE}`]) {
      broken = true;
      const at = await post(`${CUSTOM}${path}`, path.includes('form') ? FORM : CONTACT);
      expect(at.status).toBe(502);
      expect(await at.text()).toContain('Ada');
    }
  });
});

describe('answers that need changing', () => {
  const refuse = (errors: Record<string, string>) =>
    planner.mockResolvedValueOnce(
      Response.json({ error: 'invalid_answers', errors }, { status: 400 }),
    );

  it('are changed there, and the change is what is sent', async () => {
    const s = await start(`${FREE}/_form/${CODE}`, FORM);
    refuse({ q_site: 'not_a_link' });
    const html = await (await token(s)).text();
    expect(html).toContain('One answer needs another look.');
    expect(html).toContain(
      '<label for="a1">Website</label><input id="a1" type="text" name="e.q.q_site" value="bakery" inputmode="url" aria-invalid="true" aria-describedby="a1-e"><span class="err" id="a1-e">Enter a web address.</span>',
    );
    const res = await post(
      s.at,
      { _try: 'form', 'e.q.q_site': 'https://bakery.co.uk' },
      {
        Cookie: s.cookie,
      },
    );
    expect(res.status).toBe(303);
    expect((await token(s)).headers.get('Location')).toContain('#form-sent-sf');
    const { answers } = await planner.mock.calls[1]![0].json<{ answers: object }>();
    expect(answers).toEqual({
      q_name: 'Ada',
      q_site: 'https://bakery.co.uk',
      q_days: ['Monday'],
      q_ok: true,
    });
  });

  it('say how long an answer may be, and show one never given', async () => {
    const s = await start(`${FREE}/_form/${CODE}`, FORM);
    refuse({ q_more: 'too_long', q_n: 'required' });
    const html = await (await token(s)).text();
    expect(html).toContain('Some answers need another look.');
    expect(html).toContain('Keep it to 2,000 characters.');
    expect(html).toContain('name="e.q.q_n" value="" inputmode="decimal"');
  });

  it('go back to the page when one is a choice, or nothing names them', async () => {
    for (const errors of [{ q_days: 'not_an_option', q_site: 'not_a_link' }, {}] as Record<
      string,
      string
    >[]) {
      const s = await start(`${FREE}/_form/${CODE}`, FORM);
      refuse(errors);
      const html = await (await token(s)).text();
      expect(html).toContain('Go back to the page to change them.');
      expect(html).not.toContain('Try Again</button>');
      expect(html).toContain('bakery');
    }
  });

  it("stay on the page when the change can't be kept, or is too long to be", async () => {
    const s = await start(`${FREE}/_form/${CODE}`, FORM);
    const long = await post(
      s.at,
      { _try: 'form', 'e.q.q_more': 'x'.repeat(70_000) },
      {
        Cookie: s.cookie,
      },
    );
    expect(long.status).toBe(413);
    expect(await long.text()).toContain('x'.repeat(70_000));
    env.SITES_KV.put = async () => {
      throw new Error('down');
    };
    const res = await post(
      s.at,
      { _try: 'form', 'e.q.q_site': 'bakery.co.uk' },
      {
        Cookie: s.cookie,
      },
    );
    expect(res.status).toBe(502);
    expect(await res.text()).toContain('name="e.q.q_site" value="bakery.co.uk"');
  });
});

describe('long and hostile answers', () => {
  it('never cuts a message short: the long answer is named, with room to shorten it', async () => {
    const message = 'y'.repeat(12_000);
    const res = await post(`${CUSTOM}/_contact/sec_1`, { ...CONTACT, f_msg: message });
    expect(res.status).toBe(413);
    const html = await res.text();
    expect(html).toContain('This is 12,000 characters. Keep it to 10,000.');
    expect(html).toContain(message);
    // The box is the field itself here, so no hidden copy of the long one goes with it.
    expect(html.split('name="f_msg"')).toHaveLength(2);
  });

  it('gives back more than one post may carry', async () => {
    const big = Object.fromEntries(
      Array.from({ length: 8 }, (_, i) => [`x${i}`, `${i}`.repeat(9_000)]),
    );
    const contact = await post(`${CUSTOM}/_contact/sec_1`, { ...CONTACT, ...big });
    expect(contact.status).toBe(413);
    expect(await contact.text()).toContain('7'.repeat(9_000));
    const form = await post(`${CUSTOM}/_form/${CODE}`, { ...FORM, 'q.q_more': 'z'.repeat(66_000) });
    expect(form.status).toBe(413);
    expect(await form.text()).toContain('<textarea id="a1" name="q.q_more"');
    const beyond = await post(`${CUSTOM}/_contact/sec_1`, { f_msg: 'z'.repeat(600_000) });
    expect(beyond.status).toBe(413);
    expect(await beyond.text()).toContain('too long to send');
  });

  it('shows markup as the words it is, everywhere it appears', async () => {
    const evil = `"><script>alert(1)</script></textarea><img src=x onerror='a()'>`;
    const shown = '&quot;&gt;&lt;script&gt;alert(1)&lt;/script&gt;';
    const s = await start(`${CUSTOM}/_form/${CODE}`, {
      ...FORM,
      'q.q_site': evil,
      'q.q_name': evil,
    });
    planner.mockResolvedValueOnce(
      Response.json(
        { error: 'invalid_answers', errors: { q_site: 'not_a_link' } },
        { status: 400 },
      ),
    );
    allowed = false;
    for (const html of [
      await (await token(s)).text(),
      await (await post(`${CUSTOM}/_contact/sec_1`, { ...CONTACT, f_msg: evil })).text(),
    ]) {
      expect(html).toContain(shown);
      expect(html).not.toMatch(/<script>|<img|<\/textarea><img/);
    }
  });
});

describe('trying again', () => {
  it('thanks a try whose first had arrived, sending nothing twice', async () => {
    // The api stands in for the real one's rule (site-contact.test.ts): one message for each `sendId`.
    const arrived = new Set<string>();
    let answerLost = true;
    api.mockImplementation(async (req) => {
      const { sendId } = await req.json<{ sendId: string }>();
      arrived.add(sendId);
      if (answerLost) {
        answerLost = false;
        throw new DOMException('timed out', 'TimeoutError');
      }
      return new Response(null, { status: 201 });
    });
    const s = await start(`${CUSTOM}/_contact/sec_1`, CONTACT);
    expect((await token(s)).status).toBe(502);
    expect((await token(s)).headers.get('Location')).toContain('#form-sent-sec_1');
    expect(arrived.size).toBe(1);
  });

  it('stops waiting for a service that never answers', async () => {
    const s = await start(`${CUSTOM}/_contact/sec_1`, CONTACT);
    await token(s);
    expect(api.mock.calls[0]![0].signal).toBeInstanceOf(AbortSignal);
    const timeout = vi.spyOn(AbortSignal, 'timeout');
    await token(await start(`${CUSTOM}/_form/${CODE}`, FORM));
    expect(timeout.mock.calls.map(([ms]) => ms)).toEqual([15_000, 20_000]);
  });

  it('shows the words once more when they ran out of time, from its own page alone', async () => {
    const s = await start(`${CUSTOM}/_contact/sec_1`, CONTACT);
    api.mockRejectedValueOnce(new Error('down'));
    const html = await (await token(s)).text();
    const carried = [...html.matchAll(/type="hidden" name="(_[^"]*)" value="([^"]*)"/g)].map(
      (m) => [m[1]!, m[2]!],
    );
    delete kv[s.key];
    const late = await post(s.at, carried, { Origin: APP });
    expect(late.status).toBe(410);
    const words = await late.text();
    expect(words).toContain('This page was open for too long.');
    expect(words).toContain('<dt>Message</dt><dd>Two loaves\nplease</dd>');
    const elsewhere = await post(s.at, carried, { Origin: 'https://evil.example' });
    expect(elsewhere.status).toBe(410);
    expect(await elsewhere.text()).not.toContain('loaves');
  });

  it('keeps an entry no longer than its first 10 minutes, whatever is changed', async () => {
    const s = await start(`${CUSTOM}/_contact/sec_1`, CONTACT);
    const { until } = JSON.parse(kv[s.key] as string) as KeptCheck;
    await post(s.at, { _try: 'contact', 'e.f_msg': 'Three' }, { Cookie: s.cookie });
    expect((JSON.parse(kv[s.key] as string) as KeptCheck).until).toBe(until);
  });

  it("drops the answers even when it can't mark them sent", async () => {
    const s = await start(`${CUSTOM}/_contact/sec_1`, CONTACT);
    env.SITES_KV.put = async () => {
      throw new Error('down');
    };
    expect((await token(s)).status).toBe(303);
    expect(kv[s.key]).toBeUndefined();
  });

  it("gives the answers back, with no way back, when the address isn't the site's any more", async () => {
    const s = await start(`${CUSTOM}/_contact/sec_1`, CONTACT);
    delete kv['host:www.bakery.co.uk'];
    clearLookupCache();
    const html = await (await token(s)).text();
    expect(html).toContain('Two loaves');
    expect(html).not.toContain('Back to the page');
    expect(api).not.toHaveBeenCalled();
  });
});

describe("the check page's script", () => {
  it('sends once, and opens Send when the widget fails or is slow', () => {
    expect(CHALLENGE_JS).toContain("'error-callback':open");
    expect(CHALLENGE_JS).toContain('s.onerror=open');
    expect(CHALLENGE_JS).toContain('if(gone){e.preventDefault();return}');
  });
});

it('answers a script in words, as before', async () => {
  const res = await post(
    `${CUSTOM}/_contact/sec_1`,
    { ...CONTACT, f_msg: 'y'.repeat(12_000) },
    {
      Accept: 'application/json',
    },
  );
  expect(await res.json()).toEqual({
    ok: false,
    status: 413,
    message: CONTACT_WORDS.large,
    errors: { f_msg: 'This is 12,000 characters. Keep it to 10,000.' },
  });
});

describe('a date the visitor chose', () => {
  it('is shown in words, and goes back to the form as it was posted', async () => {
    const res = await post(`${CUSTOM}/_form/${CODE}`, {
      ...FORM,
      'q.q_when': '2027-03-05T14:30',
      _back: '/contact',
      _ts: String(Date.now()),
    });
    const html = await res.text();
    expect(html).toContain('<dt>When?</dt><dd>Fri, 5 Mar 2027, 14:30</dd>');
    expect(html).toContain('name="q.q_when" value="2027-03-05T14:30"');
  });
});

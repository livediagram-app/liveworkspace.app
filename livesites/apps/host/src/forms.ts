// Form answers (docs/specs/040-publishing/hosting.md "Form answers", connected-content.md "Forms"): a Form section
// posts to its own site's address, `/_form/<code>`, and the host passes the answers on to liveplanner's public
// response route, so the published page stays static and its policy keeps `form-action 'self'` and
// `connect-src 'self'`. Only a code the live build names is passed on (`_host/forms.json`, never served). A filled
// honeypot is thanked and dropped; a post made under 3 seconds after its page loaded (the form script's `_ts`) is
// refused; then the person check on the app's host (check.ts). The site keeps nothing.
import type { Env } from './env';
import { CHALLENGE_WORDS, checkFormToken, siteKeyOf, TOKEN_FIELD } from './challenge';
import { keepCheck } from './check';

/** The largest form body the host reads. */
export const MAX_FORM_BYTES = 64 * 1024;
/** A post made sooner than this after its page loaded is a script's, not a person's. */
export const MIN_FILL_MS = 3000;
const CODE = /^[A-Za-z0-9]{22}$/;
const SECTION = /^[A-Za-z0-9_-]{1,100}$/;
const QUESTION = /^[A-Za-z0-9_.:-]{1,100}$/;

type HostForm = { multi: string[]; numbers: string[]; ticks: string[] };

/** What the visitor reads for each of liveplanner's refusals of an answer (its `AnswerError`). */
export const ANSWER_WORDS: Readonly<Record<string, string>> = {
  required: 'Answer this question.',
  must_tick: 'Tick this to send the form.',
  too_long: 'That answer is too long.',
  not_a_number: 'Enter a number.',
  not_whole: 'Enter a whole number.',
  below_min: 'That number is too small.',
  above_max: 'That number is too large.',
  not_an_email: 'Enter an email address.',
  not_a_link: 'Enter a web address.',
  not_a_date: 'Enter a date.',
  not_a_time: 'Enter a date and time.',
  not_a_phone: 'Enter a phone number.',
  not_an_option: 'Choose one of the options.',
  too_few: 'Choose more of the options.',
  too_many: 'Choose fewer of the options.',
  out_of_scale: 'Choose a rating.',
};

export const FORM_WORDS = {
  sent: 'Sent',
  failed: "Your answers couldn't be sent. Try again.",
  invalid: 'Some answers need another look.',
  closed: "This form isn't taking answers right now.",
  quick: 'That was quick. Wait a moment and send it again.',
  limited: 'Too many answers from your network. Try again later.',
  large: 'Those answers are too long to send.',
  gone: "This form isn't on the site any more.",
} as const;

/** Where a plain post goes back to: the page the form is on (the form script's `_back`, a root path, which a sandboxed
 *  page's post needs since it sends no `Referer`; else the `Referer`'s path on this host), else the home page. Never a
 *  path that starts `//`, which a browser would read as another host. */
export function backPath(request: Request, url: URL, form?: URLSearchParams | null): string {
  const sent = form?.get('_back') ?? '';
  if (/^\/(?![/\\])[^\s]*$/.test(sent) && sent.length <= 2000) return sent;
  const referer = request.headers.get('referer');
  if (!referer) return '/';
  try {
    const r = new URL(referer);
    if (r.host === url.host && !r.pathname.startsWith('//')) return r.pathname + r.search;
  } catch {
    // A Referer that isn't an address: the home page.
  }
  return '/';
}

async function formsOf(
  bucket: R2Bucket,
  siteId: string,
  buildId: string,
): Promise<Record<string, HostForm>> {
  const object = await bucket.get(`sites/${siteId}/${buildId}/_host/forms.json`);
  if (!object) return {};
  try {
    const body = JSON.parse(await new Response(object.body).text()) as {
      forms?: Record<string, HostForm>;
    };
    return body.forms && typeof body.forms === 'object' ? body.forms : {};
  } catch {
    return {};
  }
}

/** The answers in liveplanner's shape: several for a multi question, a number for a number or a rating, `true` for
 *  a tick, else the words. Empty answers are left out. */
export function answersOf(form: URLSearchParams, shape: HostForm): Record<string, unknown> {
  const answers: Record<string, unknown> = {};
  const multi = new Set(shape.multi);
  const numbers = new Set(shape.numbers);
  const ticks = new Set(shape.ticks);
  for (const key of new Set(form.keys())) {
    if (!key.startsWith('q.')) continue;
    const id = key.slice(2);
    if (!QUESTION.test(id)) continue;
    const values = form
      .getAll(key)
      .map((v) => v.trim())
      .filter(Boolean);
    if (!values.length) continue;
    if (multi.has(id)) answers[id] = values.slice(0, 100);
    else if (ticks.has(id)) answers[id] = true;
    else if (numbers.has(id) && /^-?\d+(\.\d+)?$/.test(values[0]!)) answers[id] = Number(values[0]);
    else answers[id] = values[0]!.slice(0, 10_000);
  }
  return answers;
}

type Outcome =
  { ok: true } | { ok: false; status: number; message: string; errors?: Record<string, string> };

/** Where a site is, as the visitor sees it: its address's origin and path (`https://www.bakery.com`, or
 *  `https://www.livesites.app/live/bakery`), and the address in words for the check page. */
export type Place = { base: string; label: string };

async function passOn(
  env: Pick<Env, 'PLANNER_API' | 'FORMS_API_ORIGIN'>,
  code: string,
  answers: Record<string, unknown>,
  ip: string | null,
): Promise<Outcome> {
  const headers = new Headers({ 'Content-Type': 'application/json', Accept: 'application/json' });
  if (ip) headers.set('CF-Connecting-IP', ip);
  const init: RequestInit = { method: 'POST', headers, body: JSON.stringify({ answers }) };
  const path = `/api/forms/${code}/responses`;
  let res: Response;
  try {
    // A set origin wins: it is only ever set in local development, where the binding may name another stack.
    if (env.FORMS_API_ORIGIN)
      res = await fetch(`${env.FORMS_API_ORIGIN.replace(/\/$/, '')}${path}`, init);
    else if (env.PLANNER_API)
      res = await env.PLANNER_API.fetch(new Request(`https://planner.internal${path}`, init));
    else {
      console.warn('[host] form not passed on', { reason: 'no_planner' });
      return { ok: false, status: 503, message: FORM_WORDS.failed };
    }
  } catch (err) {
    console.warn('[host] form not passed on', { reason: String(err) });
    return { ok: false, status: 502, message: FORM_WORDS.failed };
  }
  if (res.ok) return { ok: true };
  const body = (await res.json().catch(() => ({}))) as {
    error?: string;
    errors?: Record<string, string>;
  };
  if (res.status === 400 && body.error === 'invalid_answers') {
    const errors: Record<string, string> = {};
    for (const [id, code] of Object.entries(body.errors ?? {}))
      if (QUESTION.test(id)) errors[id] = ANSWER_WORDS[code] ?? 'Check this answer.';
    return { ok: false, status: 400, message: FORM_WORDS.invalid, errors };
  }
  if (res.status === 409 || res.status === 404)
    return { ok: false, status: 409, message: FORM_WORDS.closed };
  if (res.status === 413) return { ok: false, status: 413, message: FORM_WORDS.large };
  if (res.status === 429) return { ok: false, status: 429, message: FORM_WORDS.limited };
  return { ok: false, status: 502, message: FORM_WORDS.failed };
}

/** A form's answers, once they carry a token: the api checks it, then liveplanner takes them. */
export async function deliverForm(
  env: Pick<Env, 'SITES_BUCKET' | 'PLANNER_API' | 'FORMS_API_ORIGIN' | 'API' | 'API_ORIGIN'>,
  site: { siteId: string; buildId: string },
  code: string,
  form: URLSearchParams,
  token: string,
  ip: string | null,
): Promise<Outcome> {
  const shape = (await formsOf(env.SITES_BUCKET, site.siteId, site.buildId))[code];
  if (!shape) return { ok: false, status: 404, message: FORM_WORDS.gone };
  const checked = await checkFormToken(env, { siteId: site.siteId, token }, ip);
  if (checked !== 'ok')
    return {
      ok: false,
      status: checked === 'refused' ? 403 : 502,
      message: checked === 'refused' ? CHALLENGE_WORDS.refused : FORM_WORDS.failed,
    };
  const outcome = await passOn(env, code, answersOf(form, shape), ip);
  if (!outcome.ok) console.info(`[host] form ${outcome.status}`, { siteId: site.siteId });
  return outcome;
}

/** Answers `POST /_form/<code>`: with no token (every plain post), the answers kept and a redirect to the check page;
 *  with one, JSON to a script, else a redirect back to the page at the form's sent or failed message, which the page
 *  shows with no script. */
export async function submitForm(
  request: Request,
  env: Pick<
    Env,
    | 'SITES_BUCKET'
    | 'PLANNER_API'
    | 'FORMS_API_ORIGIN'
    | 'API'
    | 'API_ORIGIN'
    | 'SITES_KV'
    | 'SITES_DOMAIN'
    | 'APP_HOST'
    | 'APP_ORIGIN'
    | 'LOCAL_HOSTS'
    | 'CHECK_RATE_LIMITER'
  >,
  site: { siteId: string; buildId: string },
  code: string,
  security: Headers,
  place: Place,
  now: number = Date.now(),
): Promise<Response> {
  const url = new URL(request.url);
  const wantsJson = (request.headers.get('accept') ?? '').includes('application/json');
  const len = Number(request.headers.get('content-length'));
  let form: URLSearchParams | null = null;
  if (!(Number.isFinite(len) && len > MAX_FORM_BYTES)) {
    try {
      const text = await request.text();
      if (text.length <= MAX_FORM_BYTES) form = new URLSearchParams(text);
    } catch {
      form = null;
    }
  }
  const section = form?.get('_section') ?? '';
  const sid = SECTION.test(section) ? section : null;
  const reply = (outcome: Outcome): Response => {
    const headers = new Headers(security);
    headers.set('Cache-Control', 'no-store');
    if (wantsJson) {
      headers.set('Content-Type', 'application/json; charset=utf-8');
      return new Response(JSON.stringify(outcome), {
        status: outcome.ok ? 200 : outcome.status,
        headers,
      });
    }
    const back = backPath(request, url, form);
    const anchor = sid ? `#form-${outcome.ok ? 'sent' : 'error'}-${sid}` : '';
    headers.set('Location', `${back}${anchor}`);
    return new Response(null, { status: 303, headers });
  };
  if (!CODE.test(code)) return reply({ ok: false, status: 404, message: FORM_WORDS.gone });
  if (!form) return reply({ ok: false, status: 413, message: FORM_WORDS.large });
  const shape = (await formsOf(env.SITES_BUCKET, site.siteId, site.buildId))[code];
  if (!shape) return reply({ ok: false, status: 404, message: FORM_WORDS.gone });
  // A filled honeypot is a bot's: thanked, and nothing passed on.
  if ((form.get('website') ?? '').trim()) return reply({ ok: true });
  const stamp = Number(form.get('_ts'));
  if (form.get('_ts') && Number.isFinite(stamp) && now - stamp < MIN_FILL_MS)
    return reply({ ok: false, status: 429, message: FORM_WORDS.quick });
  // The person check (hosting.md "The person check"): a post with no token is kept for the check page on the app's
  // host, a script's refused.
  const ip = request.headers.get('cf-connecting-ip');
  const token = form.get(TOKEN_FIELD) ?? '';
  if (!token) {
    const siteKey = wantsJson ? null : await siteKeyOf(env.SITES_BUCKET, site);
    if (!siteKey) return reply({ ok: false, status: 403, message: CHALLENGE_WORDS.refused });
    return toCheck(
      await keepCheck(env, ip, {
        kind: 'form',
        siteId: site.siteId,
        buildId: site.buildId,
        target: code,
        section: sid,
        body: form.toString(),
        back: `${place.base}${backPath(request, url, form)}`,
        label: place.label,
      }),
      security,
      () => reply({ ok: false, status: 429, message: FORM_WORDS.limited }),
      () => reply({ ok: false, status: 502, message: FORM_WORDS.failed }),
    );
  }
  return reply(await deliverForm(env, site, code, form, token, ip));
}

/** The answer to a kept check: a redirect to its page, else the post's own refusal. */
export function toCheck(
  kept: { url: string } | 'limited' | 'failed',
  security: Headers,
  limited: () => Response,
  failed: () => Response,
): Response {
  if (kept === 'limited') return limited();
  if (kept === 'failed') return failed();
  const headers = new Headers(security);
  headers.set('Cache-Control', 'no-store');
  headers.set('Location', kept.url);
  return new Response(null, { status: 303, headers });
}

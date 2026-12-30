// Form answers (docs/specs/040-publishing/hosting.md "Form answers", connected-content.md "Forms"): a Form section
// posts to its own site's address, `/_form/<code>`, and the host passes the answers on to liveplanner's public
// response route, so the published page stays static and its policy keeps `form-action 'self'` and
// `connect-src 'self'`. Only a code the live build names is passed on (`_host/forms.json`, never served). A filled
// honeypot is thanked and dropped; a post made under 3 seconds after its page loaded (the form script's `_ts`) is
// refused; then the person check on the app's host (check.ts). The site keeps nothing.
import type { Env } from './env';
import { CHALLENGE_WORDS, checkFormToken, TOKEN_FIELD } from './challenge';
import { botOutcome, formPost, readForm, toCheck, type Outcome, type Place } from './form-post';
import { readHostFile } from './host-files';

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

/** A form the live build names, or undefined. */
async function formOf(
  bucket: R2Bucket,
  site: { siteId: string; buildId: string },
  code: string,
): Promise<HostForm | undefined> {
  return (await readHostFile<{ forms: Record<string, HostForm> }>(bucket, site, 'forms'))?.forms?.[
    code
  ];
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
  const shape = await formOf(env.SITES_BUCKET, site, code);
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
  env: Env,
  site: { siteId: string; buildId: string },
  code: string,
  security: Headers,
  place: Place,
  now: number = Date.now(),
): Promise<Response> {
  const form = await readForm(request);
  const section = form?.get('_section') ?? '';
  const post = formPost(request, form, SECTION.test(section) ? section : null, security);
  if (!CODE.test(code)) return post.reply({ ok: false, status: 404, message: FORM_WORDS.gone });
  if (!form) return post.reply({ ok: false, status: 413, message: FORM_WORDS.large });
  if (!(await formOf(env.SITES_BUCKET, site, code)))
    return post.reply({ ok: false, status: 404, message: FORM_WORDS.gone });
  const bot = botOutcome(form, now, FORM_WORDS.quick);
  if (bot) return post.reply(bot);
  const token = form.get(TOKEN_FIELD) ?? '';
  if (!token)
    return toCheck(env, post, form, { kind: 'form', ...site, target: code }, place, FORM_WORDS);
  return post.reply(await deliverForm(env, site, code, form, token, post.ip));
}

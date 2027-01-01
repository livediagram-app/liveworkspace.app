// Form answers (docs/specs/040-publishing/hosting.md "Form answers", connected-content.md "Forms"): a Form section
// posts to its own site's address, `/_form/<code>`, and the host passes the answers on to liveplanner's public
// response route, so the published page stays static and its policy keeps `form-action 'self'` and
// `connect-src 'self'`. Only a code the live build names is passed on (`_host/forms.json`, never served). A filled
// honeypot is thanked and dropped; a post made under 3 seconds after its page loaded (the form script's `_ts`) is
// refused; then the person check on the app's host (check.ts). The site keeps nothing.
import {
  FORM_PARAGRAPH_MAX,
  FORM_SHORT_ANSWER_MAX,
} from '@liveworkspace/model-core/form-answer-limits';
import type { Env } from './env';
import { CHALLENGE_WORDS, checkFormToken, TOKEN_FIELD } from './challenge';
import {
  botOutcome,
  formPost,
  longestOf,
  MAX_FORM_BYTES,
  MAX_SHOWN_BYTES,
  readForm,
  toCheck,
  type Failure,
  type Outcome,
  type Place,
} from './form-post';
import { giveBack } from './give-back';
import { readHostFile } from './host-files';
import { momentIn } from './moment';

const CODE = /^[A-Za-z0-9]{22}$/;
const SECTION = /^[A-Za-z0-9_-]{1,100}$/;
const QUESTION = /^[A-Za-z0-9_.:-]{1,100}$/;

/** The longest liveplanner may take with a response. Past it the response may still be taken, and the next try, by its
 *  `sendId`, is thanked for it. Safe range 10..30 s. */
const FORM_TIMEOUT_MS = 20_000;

type HostForm = {
  multi: string[];
  numbers: string[];
  ticks: string[];
  /** Each question's words and type; absent in a build from before they were kept. */
  fields?: { id: string; label: string; type: string }[];
};

/** The longest answer liveplanner takes, by question type, to tell a visitor: liveplanner is who refuses one. */
const LONGEST: Readonly<Record<string, number>> = {
  paragraph: FORM_PARAGRAPH_MAX,
  short: FORM_SHORT_ANSWER_MAX,
};

/** What is wrong with an answer, in words. */
function answerError(code: string, id: string, shape: HostForm): string {
  const max = LONGEST[shape.fields?.find((f) => f.id === id)?.type ?? ''];
  if (code === 'too_long' && max)
    return `That answer is too long. Keep it to ${max.toLocaleString('en-GB')} characters.`;
  return ANSWER_WORDS[code] ?? 'Check this answer.';
}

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
 *  a tick, a date and time as the moment it is in the visitor's zone, else the words. A line break is one character,
 *  as the page's box counts it (a plain post sends two). Empty answers are left out. */
export function answersOf(
  form: URLSearchParams,
  shape: HostForm,
  zone: string | null = null,
): Record<string, unknown> {
  const answers: Record<string, unknown> = {};
  const multi = new Set(shape.multi);
  const numbers = new Set(shape.numbers);
  const ticks = new Set(shape.ticks);
  const moments = new Set(shape.fields?.filter((f) => f.type === 'datetime').map((f) => f.id));
  for (const key of new Set(form.keys())) {
    if (!key.startsWith('q.')) continue;
    const id = key.slice(2);
    if (!QUESTION.test(id)) continue;
    const values = form
      .getAll(key)
      .map((v) => v.replace(/\r\n/g, '\n').trim())
      .filter(Boolean);
    if (!values.length) continue;
    if (multi.has(id)) answers[id] = values.slice(0, 100);
    else if (ticks.has(id)) answers[id] = true;
    else if (numbers.has(id) && /^-?\d+(\.\d+)?$/.test(values[0]!)) answers[id] = Number(values[0]);
    else if (moments.has(id)) answers[id] = momentIn(values[0]!, zone);
    else answers[id] = values[0]!.slice(0, 10_000);
  }
  return answers;
}

const fail = (code: Failure['code'], status: number, message: string): Failure => ({
  ok: false,
  code,
  status,
  message,
});

const isAnswer = (name: string) => name.startsWith('q.') && QUESTION.test(name.slice(2));

/** More than one post may carry, and the answer to shorten. */
function tooLong(form: URLSearchParams): Failure {
  const errors = Object.fromEntries(
    longestOf(form, isAnswer).map((name) => [name, 'Make this shorter.']),
  );
  return { ...fail('large', 413, FORM_WORDS.large), errors };
}

async function passOn(
  env: Pick<Env, 'PLANNER_API' | 'FORMS_API_ORIGIN'>,
  code: string,
  form: URLSearchParams,
  shape: HostForm,
  ip: string | null,
  sendId: string | undefined,
  zone: string | null,
): Promise<Outcome> {
  const headers = new Headers({ 'Content-Type': 'application/json', Accept: 'application/json' });
  if (ip) headers.set('CF-Connecting-IP', ip);
  const init: RequestInit = {
    method: 'POST',
    headers,
    body: JSON.stringify({
      answers: answersOf(form, shape, zone),
      ...(sendId ? { sendId } : {}),
    }),
    signal: AbortSignal.timeout(FORM_TIMEOUT_MS),
  };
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
      return fail('failed', 503, FORM_WORDS.failed);
    }
  } catch (err) {
    console.warn('[host] form not passed on', { reason: String(err) });
    return fail('failed', 502, FORM_WORDS.failed);
  }
  if (res.ok) return { ok: true };
  const body = (await res.json().catch(() => ({}))) as {
    error?: string;
    errors?: Record<string, string>;
  };
  if (res.status === 400 && body.error === 'invalid_answers') {
    const errors: Record<string, string> = {};
    for (const [id, code] of Object.entries(body.errors ?? {}))
      if (QUESTION.test(id)) errors[`q.${id}`] = answerError(code, id, shape);
    return { ...fail('invalid', 400, FORM_WORDS.invalid), errors };
  }
  // `form_full`: where its responses go holds no more, whatever this one's length.
  if (res.status === 409 || res.status === 404 || body.error === 'form_full')
    return fail('closed', 409, FORM_WORDS.closed);
  if (res.status === 413) return tooLong(form);
  if (res.status === 429) return fail('limited', 429, FORM_WORDS.limited);
  return fail('failed', 502, FORM_WORDS.failed);
}

/** A form's answers, once they carry a token: the api checks it, then liveplanner takes them. */
export async function deliverForm(
  env: Pick<Env, 'SITES_BUCKET' | 'PLANNER_API' | 'FORMS_API_ORIGIN' | 'API' | 'API_ORIGIN'>,
  site: { siteId: string; buildId: string },
  code: string,
  form: URLSearchParams,
  token: string,
  ip: string | null,
  /** The response's own id, the same on every try. */
  sendId?: string,
  /** The visitor's time zone, which a date and time answer is read in. */
  zone: string | null = null,
): Promise<Outcome> {
  const shape = await formOf(env.SITES_BUCKET, site, code);
  if (!shape) return fail('gone', 404, FORM_WORDS.gone);
  const checked = await checkFormToken(env, { siteId: site.siteId, token }, ip);
  if (checked !== 'ok')
    return checked === 'refused'
      ? fail('refused', 403, CHALLENGE_WORDS.refused)
      : checked === 'limited'
        ? fail('limited', 429, FORM_WORDS.limited)
        : fail('failed', 502, FORM_WORDS.failed);
  const outcome = await passOn(env, code, form, shape, ip, sendId, zone);
  if (!outcome.ok) console.info(`[host] form ${outcome.status}`, { siteId: site.siteId });
  return outcome;
}

/** Answers `POST /_form/<code>`: with no token (every plain post), the answers kept and a redirect to the check page;
 *  with one, JSON to a script, else a redirect back to the page at the form's sent message, which the page shows with
 *  no script. One that can't be sent gets the page that gives the answers back (give-back.ts). */
export async function submitForm(
  request: Request,
  env: Env,
  site: { siteId: string; buildId: string },
  code: string,
  security: Headers,
  place: Place,
  now: number = Date.now(),
): Promise<Response> {
  const form = await readForm(request, MAX_SHOWN_BYTES);
  const section = form?.get('_section') ?? '';
  const post = formPost(request, form, SECTION.test(section) ? section : null, security);
  const of = { kind: 'form' as const, target: code, action: `/_form/${code}` };
  const back = (failure: Failure) => giveBack(env, post, form, site, of, place, failure);
  if (!CODE.test(code)) return back(fail('gone', 404, FORM_WORDS.gone));
  if (!form) return back(fail('large', 413, FORM_WORDS.large));
  try {
    if (!(await formOf(env.SITES_BUCKET, site, code)))
      return back(fail('gone', 404, FORM_WORDS.gone));
    const bot = botOutcome(form, now, FORM_WORDS.quick);
    if (bot) return bot.ok ? post.reply(bot) : back(bot);
    if (form.toString().length > MAX_FORM_BYTES) return back(tooLong(form));
    const token = form.get(TOKEN_FIELD) ?? '';
    if (!token) return await toCheck(env, post, form, site, of, place, FORM_WORDS);
    const outcome = await deliverForm(env, site, code, form, token, post.ip);
    return outcome.ok ? post.reply(outcome) : back(outcome);
  } catch (err) {
    console.error('[host] form crashed', { siteId: site.siteId, reason: String(err) });
    return back(fail('failed', 502, FORM_WORDS.failed));
  }
}

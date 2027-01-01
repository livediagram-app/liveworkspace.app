// Contact answers (docs/specs/040-publishing/hosting.md "Contact answers"): a published Contact section's form posts
// to its site's address, `/_contact/<section id>`, and the host passes the answers on to the api, which emails them
// to the site owner or makes one card in a plan, as the live build's `_host/contact.json` names. The host takes
// what a Form section's post takes: a capped body, the honeypot, the stamp (a post made under 3 seconds after its
// page loaded is refused), and the person check on the app's host (check.ts), whose token the api checks. The site
// keeps nothing. JSON to a script, else a redirect back to the page at the form's sent message, or the page that gives
// what was written back (failed-page.ts).
import { postToApi } from './api';
import type { Env } from './env';
import { CHALLENGE_WORDS, TOKEN_FIELD } from './challenge';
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

const SECTION = /^[A-Za-z0-9_-]{1,100}$/;
/** A field's name is its node's id. */
const FIELD = /^[A-Za-z0-9_-]{1,100}$/;
const ANSWER_MAX = 10_000;
const FIELDS_MAX = 50;
/** The longest the api may take: the person check, liveplanner's card and an email, one after another. Past it the
 *  message may still arrive, and the next try, by its `sendId`, finds out. Safe range 35..60 s. */
const CONTACT_TIMEOUT_MS = 40_000;

export const CONTACT_WORDS = {
  failed: "Your message couldn't be sent. Try again.",
  empty: 'Write something before you send it.',
  quick: 'That was quick. Wait a moment and send it again.',
  limited: 'Too many messages from your network. Try again later.',
  large: 'That message is too long to send.',
  closed: "This form can't take messages right now.",
  sending: 'Your message is still being sent. Wait a minute, then try again.',
  unsure: 'Your message may have arrived. Get in touch another way if you hear nothing.',
  gone: "This form isn't on the site any more.",
} as const;

async function namedInBuild(
  bucket: R2Bucket,
  site: { siteId: string; buildId: string },
  sectionId: string,
): Promise<boolean> {
  const file = await readHostFile<{ contacts: Record<string, unknown> }>(bucket, site, 'contact');
  return !!file?.contacts && Object.hasOwn(file.contacts, sectionId);
}

/** The answers by field id: each field's first value, trimmed and capped; the form's own hidden parts left out. */
export function contactAnswers(form: URLSearchParams): Record<string, string> {
  const answers: Record<string, string> = {};
  for (const key of new Set(form.keys())) {
    if (!isAnswer(key)) continue;
    const value = written(form.get(key) ?? '');
    if (value) answers[key] = value.slice(0, ANSWER_MAX);
    if (Object.keys(answers).length >= FIELDS_MAX) break;
  }
  return answers;
}

/** An answer as the visitor typed it: a plain post sends a line break as two characters. */
const written = (value: string) => value.replace(/\r\n/g, '\n').trim();

/** A field's name in the post that is an answer's. */
const isAnswer = (name: string) =>
  !name.startsWith('_') && name !== 'website' && name !== TOKEN_FIELD && FIELD.test(name);

const fail = (code: Failure['code'], status: number, message: string): Failure => ({
  ok: false,
  code,
  status,
  message,
});

/** A message that won't fit, and which of its answers to shorten, or null: what is sent is never cut short unsaid. */
export function tooLong(form: URLSearchParams): Failure | null {
  const errors: Record<string, string> = {};
  for (const [name, value] of form) {
    const length = written(value).length;
    if (isAnswer(name) && length > ANSWER_MAX)
      errors[name] =
        `This is ${length.toLocaleString('en-GB')} characters. Keep it to ${ANSWER_MAX.toLocaleString('en-GB')}.`;
  }
  if (!Object.keys(errors).length && form.toString().length > MAX_FORM_BYTES)
    for (const name of longestOf(form, isAnswer)) errors[name] = 'Make this shorter.';
  return Object.keys(errors).length ? { ...fail('large', 413, CONTACT_WORDS.large), errors } : null;
}

async function passOn(
  env: Pick<Env, 'API' | 'API_ORIGIN'>,
  body: {
    siteId: string;
    sectionId: string;
    answers: Record<string, string>;
    challenge: string;
    sendId?: string;
  },
  ip: string | null,
  form: URLSearchParams,
): Promise<Outcome> {
  let res: Response | null;
  try {
    res = await postToApi(env, '/api/site-contact', body, ip, CONTACT_TIMEOUT_MS);
  } catch (err) {
    console.warn('[host] contact not passed on', { reason: String(err) });
    return fail('failed', 502, CONTACT_WORDS.failed);
  }
  if (!res) {
    console.warn('[host] contact not passed on', { reason: 'no_api' });
    return fail('failed', 503, CONTACT_WORDS.failed);
  }
  if (res.ok) return { ok: true };
  const { error } = (await res.json().catch(() => ({}))) as { error?: unknown };
  switch (res.status) {
    case 400:
      return fail('empty', 400, CONTACT_WORDS.empty);
    case 403:
      return fail('refused', 403, CHALLENGE_WORDS.refused);
    case 404:
      return fail('gone', 404, CONTACT_WORDS.gone);
    case 409:
      if (error === 'sending') return fail('sending', 409, CONTACT_WORDS.sending);
      if (error === 'unsure') return fail('unsure', 409, CONTACT_WORDS.unsure);
      // The plan, its card type or its column is gone.
      return fail('closed', 409, CONTACT_WORDS.closed);
    case 413:
      // `not_sent`: the plan is full, whatever the message's length.
      if (error === 'not_sent') return fail('closed', 413, CONTACT_WORDS.closed);
      return {
        ...fail('large', 413, CONTACT_WORDS.large),
        errors: Object.fromEntries(longestOf(form, isAnswer).map((n) => [n, 'Make this shorter.'])),
      };
    case 429:
      return fail('limited', 429, CONTACT_WORDS.limited);
  }
  return fail('failed', 502, CONTACT_WORDS.failed);
}

/** A Contact form's answers, once they carry a token: the api checks it beside them. */
export async function deliverContact(
  env: Pick<Env, 'API' | 'API_ORIGIN'>,
  site: { siteId: string },
  sectionId: string,
  form: URLSearchParams,
  token: string,
  ip: string | null,
  /** The message's own id, the same on every try. */
  sendId?: string,
): Promise<Outcome> {
  const long = tooLong(form);
  if (long) return long;
  const outcome = await passOn(
    env,
    {
      siteId: site.siteId,
      sectionId,
      answers: contactAnswers(form),
      challenge: token,
      ...(sendId ? { sendId } : {}),
    },
    ip,
    form,
  );
  if (!outcome.ok) console.info(`[host] contact ${outcome.status}`, { siteId: site.siteId });
  return outcome;
}

/** Answers `POST /_contact/<section id>`: with no token (every plain post), the answers kept and a redirect to the
 *  check page. */
export async function submitContact(
  request: Request,
  env: Env,
  site: { siteId: string; buildId: string },
  sectionId: string,
  security: Headers,
  place: Place,
  now: number = Date.now(),
): Promise<Response> {
  const form = await readForm(request, MAX_SHOWN_BYTES);
  const sid = SECTION.test(sectionId) ? sectionId : null;
  const post = formPost(request, form, sid, security);
  const of = { kind: 'contact' as const, target: sectionId, action: `/_contact/${sectionId}` };
  const back = (failure: Failure) => giveBack(env, post, form, site, of, place, failure);
  if (!sid) return back(fail('gone', 404, CONTACT_WORDS.gone));
  if (!form) return back(fail('large', 413, CONTACT_WORDS.large));
  const bot = botOutcome(form, now, CONTACT_WORDS.quick);
  if (bot) return bot.ok ? post.reply(bot) : back(bot);
  try {
    // Only a form the live build names (`_host/contact.json`, never served) is passed on.
    if (!(await namedInBuild(env.SITES_BUCKET, site, sid)))
      return back(fail('gone', 404, CONTACT_WORDS.gone));
    if (!Object.keys(contactAnswers(form)).length)
      return back(fail('empty', 400, CONTACT_WORDS.empty));
    const long = tooLong(form);
    if (long) return back(long);
    const token = form.get(TOKEN_FIELD) ?? '';
    if (!token) return await toCheck(env, post, form, site, of, place, CONTACT_WORDS);
    const outcome = await deliverContact(env, site, sid, form, token, post.ip);
    return outcome.ok ? post.reply(outcome) : back(outcome);
  } catch (err) {
    console.error('[host] contact crashed', { siteId: site.siteId, reason: String(err) });
    return back(fail('failed', 502, CONTACT_WORDS.failed));
  }
}

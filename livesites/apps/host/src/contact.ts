// Contact answers (docs/specs/040-publishing/hosting.md "Contact answers"): a published Contact section's form posts
// to its site's address, `/_contact/<section id>`, and the host passes the answers on to the api, which emails them
// to the site owner or makes one card in a plan, as the live build's `_host/contact.json` names. The host takes
// what a Form section's post takes: a capped body, the honeypot, the stamp (a post made under 3 seconds after its
// page loaded is refused), and the person check on the app's host (check.ts), whose token the api checks. The site
// keeps nothing. JSON to a script, else a redirect back to the page at the form's sent or failed message.
import { postToApi } from './api';
import type { Env } from './env';
import { CHALLENGE_WORDS, TOKEN_FIELD } from './challenge';
import { botOutcome, formPost, readForm, toCheck, type Outcome, type Place } from './form-post';
import { readHostFile } from './host-files';

const SECTION = /^[A-Za-z0-9_-]{1,100}$/;
/** A field's name is its node's id. */
const FIELD = /^[A-Za-z0-9_-]{1,100}$/;
const ANSWER_MAX = 10_000;
const FIELDS_MAX = 50;

export const CONTACT_WORDS = {
  failed: "Your message couldn't be sent. Try again.",
  empty: 'Write something before you send it.',
  quick: 'That was quick. Wait a moment and send it again.',
  limited: 'Too many messages from your network. Try again later.',
  large: 'That message is too long to send.',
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
    if (key.startsWith('_') || key === 'website' || key === TOKEN_FIELD || !FIELD.test(key))
      continue;
    const value = (form.get(key) ?? '').trim();
    if (value) answers[key] = value.slice(0, ANSWER_MAX);
    if (Object.keys(answers).length >= FIELDS_MAX) break;
  }
  return answers;
}

async function passOn(
  env: Pick<Env, 'API' | 'API_ORIGIN'>,
  body: { siteId: string; sectionId: string; answers: Record<string, string>; challenge: string },
  ip: string | null,
): Promise<Outcome> {
  let res: Response | null;
  try {
    res = await postToApi(env, '/api/site-contact', body, ip);
  } catch (err) {
    console.warn('[host] contact not passed on', { reason: String(err) });
    return { ok: false, status: 502, message: CONTACT_WORDS.failed };
  }
  if (!res) {
    console.warn('[host] contact not passed on', { reason: 'no_api' });
    return { ok: false, status: 503, message: CONTACT_WORDS.failed };
  }
  if (res.ok) return { ok: true };
  if (res.status === 404) return { ok: false, status: 404, message: CONTACT_WORDS.gone };
  if (res.status === 400) return { ok: false, status: 400, message: CONTACT_WORDS.empty };
  if (res.status === 413) return { ok: false, status: 413, message: CONTACT_WORDS.large };
  if (res.status === 429) return { ok: false, status: 429, message: CONTACT_WORDS.limited };
  if (res.status === 403) return { ok: false, status: 403, message: CHALLENGE_WORDS.refused };
  return { ok: false, status: 502, message: CONTACT_WORDS.failed };
}

/** A Contact form's answers, once they carry a token: the api checks it beside them. */
export async function deliverContact(
  env: Pick<Env, 'API' | 'API_ORIGIN'>,
  site: { siteId: string },
  sectionId: string,
  form: URLSearchParams,
  token: string,
  ip: string | null,
): Promise<Outcome> {
  const outcome = await passOn(
    env,
    { siteId: site.siteId, sectionId, answers: contactAnswers(form), challenge: token },
    ip,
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
  const form = await readForm(request);
  const sid = SECTION.test(sectionId) ? sectionId : null;
  const post = formPost(request, form, sid, security);
  if (!sid) return post.reply({ ok: false, status: 404, message: CONTACT_WORDS.gone });
  if (!form) return post.reply({ ok: false, status: 413, message: CONTACT_WORDS.large });
  const bot = botOutcome(form, now, CONTACT_WORDS.quick);
  if (bot) return post.reply(bot);
  // Only a form the live build names (`_host/contact.json`, never served) is passed on.
  if (!(await namedInBuild(env.SITES_BUCKET, site, sid)))
    return post.reply({ ok: false, status: 404, message: CONTACT_WORDS.gone });
  if (!Object.keys(contactAnswers(form)).length)
    return post.reply({ ok: false, status: 400, message: CONTACT_WORDS.empty });
  const token = form.get(TOKEN_FIELD) ?? '';
  if (!token)
    return toCheck(
      env,
      post,
      form,
      { kind: 'contact', ...site, target: sid },
      place,
      CONTACT_WORDS,
    );
  return post.reply(await deliverContact(env, site, sid, form, token, post.ip));
}

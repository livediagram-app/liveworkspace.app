// Contact answers (docs/specs/040-publishing/hosting.md "Contact answers"): a published Contact section's form posts
// to its site's address, `/_contact/<section id>`, and the host passes the answers on to the api, which emails them
// to the site owner or makes one card in a plan, as the live build's `_host/contact.json` names. The host takes
// what a Form section's post takes: a capped body, the honeypot, the stamp (a post made under 3 seconds after its
// page loaded is refused), and the person check on the app's host (check.ts), whose token the api checks. The site
// keeps nothing. JSON to a script, else a redirect back to the page at the form's sent or failed message.
import { backPath, MAX_FORM_BYTES, MIN_FILL_MS, toCheck, type Place } from './forms';
import type { Env } from './env';
import { CHALLENGE_WORDS, siteKeyOf, TOKEN_FIELD } from './challenge';
import { keepCheck } from './check';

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
  const object = await bucket.get(`sites/${site.siteId}/${site.buildId}/_host/contact.json`);
  if (!object) return false;
  try {
    const body = JSON.parse(await new Response(object.body).text()) as {
      contacts?: Record<string, unknown>;
    };
    return !!body.contacts && Object.hasOwn(body.contacts, sectionId);
  } catch {
    return false;
  }
}

type Outcome = { ok: true } | { ok: false; status: number; message: string };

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
  const headers = new Headers({ 'Content-Type': 'application/json', Accept: 'application/json' });
  if (ip) headers.set('CF-Connecting-IP', ip);
  const init: RequestInit = { method: 'POST', headers, body: JSON.stringify(body) };
  let res: Response;
  try {
    if (env.API)
      res = await env.API.fetch(new Request('https://api.internal/api/site-contact', init));
    else if (env.API_ORIGIN)
      res = await fetch(`${env.API_ORIGIN.replace(/\/$/, '')}/api/site-contact`, init);
    else {
      console.warn('[host] contact not passed on', { reason: 'no_api' });
      return { ok: false, status: 503, message: CONTACT_WORDS.failed };
    }
  } catch (err) {
    console.warn('[host] contact not passed on', { reason: String(err) });
    return { ok: false, status: 502, message: CONTACT_WORDS.failed };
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
  env: Pick<
    Env,
    | 'API'
    | 'API_ORIGIN'
    | 'SITES_BUCKET'
    | 'SITES_KV'
    | 'SITES_DOMAIN'
    | 'APP_HOST'
    | 'APP_ORIGIN'
    | 'LOCAL_HOSTS'
    | 'CHECK_RATE_LIMITER'
  >,
  site: { siteId: string; buildId: string },
  sectionId: string,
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
  const sid = SECTION.test(sectionId) ? sectionId : null;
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
  if (!sid) return reply({ ok: false, status: 404, message: CONTACT_WORDS.gone });
  if (!form) return reply({ ok: false, status: 413, message: CONTACT_WORDS.large });
  // A filled honeypot is a bot's: thanked, and nothing passed on.
  if ((form.get('website') ?? '').trim()) return reply({ ok: true });
  const stamp = Number(form.get('_ts'));
  if (form.get('_ts') && Number.isFinite(stamp) && now - stamp < MIN_FILL_MS)
    return reply({ ok: false, status: 429, message: CONTACT_WORDS.quick });
  // Only a form the live build names (`_host/contact.json`, never served) is passed on.
  if (!(await namedInBuild(env.SITES_BUCKET, site, sid)))
    return reply({ ok: false, status: 404, message: CONTACT_WORDS.gone });
  const answers = contactAnswers(form);
  if (!Object.keys(answers).length)
    return reply({ ok: false, status: 400, message: CONTACT_WORDS.empty });
  // The person check (hosting.md "The person check"): with no token, the answers kept for the check page on the app's
  // host (a script's post, a refusal); with one, the api checks it beside the answers.
  const ip = request.headers.get('cf-connecting-ip');
  const token = form.get(TOKEN_FIELD) ?? '';
  if (!token) {
    const siteKey = wantsJson ? null : await siteKeyOf(env.SITES_BUCKET, site);
    if (!siteKey) return reply({ ok: false, status: 403, message: CHALLENGE_WORDS.refused });
    return toCheck(
      await keepCheck(env, ip, {
        kind: 'contact',
        siteId: site.siteId,
        buildId: site.buildId,
        target: sid,
        section: sid,
        body: form.toString(),
        back: `${place.base}${backPath(request, url, form)}`,
        label: place.label,
      }),
      security,
      () => reply({ ok: false, status: 429, message: CONTACT_WORDS.limited }),
      () => reply({ ok: false, status: 502, message: CONTACT_WORDS.failed }),
    );
  }
  return reply(await deliverContact(env, site, sid, form, token, ip));
}

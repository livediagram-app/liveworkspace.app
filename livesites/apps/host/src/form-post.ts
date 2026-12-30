// What a Form section's post and a Contact form's share (docs/specs/040-publishing/hosting.md "Form answers",
// "Contact answers"): the capped body, the answer (JSON to a script, else a redirect back to the page at the form's
// sent or failed message), the honeypot and the stamp, and the way to the person check (check.ts).
import { CHALLENGE_WORDS, siteKeyOf } from './challenge';
import { keepCheck, type KeptCheck } from './check';
import type { Env } from './env';

/** The largest form body the host reads. */
const MAX_FORM_BYTES = 64 * 1024;
/** A post made sooner than this after its page loaded is a script's, not a person's. */
export const MIN_FILL_MS = 3000;

export type Outcome =
  { ok: true } | { ok: false; status: number; message: string; errors?: Record<string, string> };

/** Where a site is, as the visitor sees it: its address's origin and path (`https://www.bakery.com`, or
 *  `https://www.livesites.app/live/bakery`), and the address in words for the check page. */
export type Place = { base: string; label: string };

/** A posted form's fields, or null when the body is past `max` or can't be read. */
export async function readForm(
  request: Request,
  max: number = MAX_FORM_BYTES,
): Promise<URLSearchParams | null> {
  const len = Number(request.headers.get('content-length'));
  if (Number.isFinite(len) && len > max) return null;
  try {
    const text = await request.text();
    return text.length <= max ? new URLSearchParams(text) : null;
  } catch {
    return null;
  }
}

/** Where a plain post goes back to: the page the form is on (the form script's `_back`, a root path, which a sandboxed
 *  page's post needs since it sends no `Referer`; else the `Referer`'s path on this host), else the home page. Never a
 *  path that starts `//`, which a browser would read as another host. */
function backPath(request: Request, form: URLSearchParams | null): string {
  const sent = form?.get('_back') ?? '';
  if (/^\/(?![/\\])[^\s]*$/.test(sent) && sent.length <= 2000) return sent;
  const referer = request.headers.get('referer');
  if (!referer) return '/';
  try {
    const r = new URL(referer);
    if (r.host === new URL(request.url).host && !r.pathname.startsWith('//'))
      return r.pathname + r.search;
  } catch {
    // A Referer that isn't an address: the home page.
  }
  return '/';
}

/** A post being answered: how to answer it, and what the person check keeps of it. */
export type FormPost = {
  /** The section its sent and failed messages are named by. */
  section: string | null;
  back: string;
  wantsJson: boolean;
  ip: string | null;
  security: Headers;
  reply(outcome: Outcome): Response;
};

export function formPost(
  request: Request,
  form: URLSearchParams | null,
  section: string | null,
  security: Headers,
): FormPost {
  const wantsJson = (request.headers.get('accept') ?? '').includes('application/json');
  const back = backPath(request, form);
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
    headers.set('Location', `${back}${messageAnchor(section, outcome.ok)}`);
    return new Response(null, { status: 303, headers });
  };
  const ip = request.headers.get('cf-connecting-ip');
  return { section, back, wantsJson, ip, security, reply };
}

/** The form's sent or failed message on its page, which the page shows with no script. */
export const messageAnchor = (section: string | null, ok: boolean): string =>
  section ? `#form-${ok ? 'sent' : 'error'}-${section}` : '';

/** The answer to a post no person made, or null: a filled honeypot is a bot's, thanked and nothing passed on; one
 *  made too soon after its page loaded is refused. */
export function botOutcome(form: URLSearchParams, now: number, quick: string): Outcome | null {
  if ((form.get('website') ?? '').trim()) return { ok: true };
  const stamp = Number(form.get('_ts'));
  if (form.get('_ts') && Number.isFinite(stamp) && now - stamp < MIN_FILL_MS)
    return { ok: false, status: 429, message: quick };
  return null;
}

/** A post with no token (hosting.md "The person check"): its answers kept and a redirect to the check page on the
 *  app's host; a script's post, or a build with no site key, refused. */
export async function toCheck(
  env: Env,
  post: FormPost,
  form: URLSearchParams,
  kept: Pick<KeptCheck, 'kind' | 'siteId' | 'buildId' | 'target'>,
  place: Place,
  words: { limited: string; failed: string },
): Promise<Response> {
  const siteKey = post.wantsJson ? null : await siteKeyOf(env.SITES_BUCKET, kept);
  if (!siteKey) return post.reply({ ok: false, status: 403, message: CHALLENGE_WORDS.refused });
  const check = await keepCheck(env, post.ip, {
    ...kept,
    section: post.section,
    body: form.toString(),
    back: `${place.base}${post.back}`,
    label: place.label,
  });
  if (check === 'limited') return post.reply({ ok: false, status: 429, message: words.limited });
  if (check === 'failed') return post.reply({ ok: false, status: 502, message: words.failed });
  const headers = new Headers(post.security);
  headers.set('Cache-Control', 'no-store');
  headers.set('Location', check.url);
  return new Response(null, { status: 303, headers });
}

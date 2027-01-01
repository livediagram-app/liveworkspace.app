// What a Form section's post and a Contact form's share (docs/specs/040-publishing/hosting.md "Form answers",
// "Contact answers"): the capped body, the answer (JSON to a script, else a redirect back to the page at the form's
// sent message, or the page that gives a failed one's answers back, give-back.ts), the honeypot and the stamp, and the way to the person check (check.ts).
import { CHALLENGE_WORDS, siteKeyOf } from './challenge';
import { keepCheck } from './check';
import type { Env } from './env';
import type { FailCode } from './failed-page';
import { giveBack, type Form } from './give-back';

/** The largest form body the host reads. */
export const MAX_FORM_BYTES = 64 * 1024;
/** The largest body it gives back: one too large to send is still shown to who wrote it. */
export const MAX_SHOWN_BYTES = 512 * 1024;
/** A post made sooner than this after its page loaded is a script's, not a person's. */
export const MIN_FILL_MS = 3000;

/** `errors`: what is wrong with an answer, by its field's name in the post. */
export type Failure = {
  ok: false;
  code: FailCode;
  status: number;
  message: string;
  errors?: Record<string, string>;
};
export type Outcome = { ok: true } | Failure;

/** A question's answers all too long for one post: the longest is the one to shorten. */
export function longestOf(form: URLSearchParams, isAnswer: (name: string) => boolean): string[] {
  let longest: [string, number] | null = null;
  for (const [name, value] of form)
    if (isAnswer(name) && value.length > (longest?.[1] ?? 0)) longest = [name, value.length];
  return longest ? [longest[0]] : [];
}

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
      // A script knows a question by its id alone.
      const said = outcome.ok
        ? outcome
        : {
            ok: false,
            status: outcome.status,
            message: outcome.message,
            ...(outcome.errors
              ? {
                  errors: Object.fromEntries(
                    Object.entries(outcome.errors).map(([k, v]) => [k.replace(/^q\./, ''), v]),
                  ),
                }
              : {}),
          };
      return new Response(JSON.stringify(said), {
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
    return { ok: false, code: 'quick', status: 429, message: quick };
  return null;
}

/** A post with no token (hosting.md "The person check"): its answers kept and a redirect to the check page on the
 *  app's host; a script's post, or a build with no site key, refused. */
export async function toCheck(
  env: Env,
  post: FormPost,
  form: URLSearchParams,
  site: { siteId: string; buildId: string },
  of: Form,
  place: Place,
  words: { limited: string; failed: string },
): Promise<Response> {
  const fail = (failure: Failure) => giveBack(env, post, form, site, of, place, failure);
  const siteKey = post.wantsJson ? null : await siteKeyOf(env.SITES_BUCKET, site);
  // A build with no site key has no check to send anyone to, now or on another try.
  if (!siteKey)
    return fail({ ok: false, code: 'closed', status: 403, message: CHALLENGE_WORDS.refused });
  const check = await keepCheck(env, post.ip, {
    ...site,
    kind: of.kind,
    target: of.target,
    section: post.section,
    body: form.toString(),
    back: `${place.base}${post.back}`,
    label: place.label,
  });
  if (check === 'limited')
    return fail({ ok: false, code: 'limited', status: 429, message: words.limited });
  if (check === 'failed')
    return fail({ ok: false, code: 'failed', status: 502, message: words.failed });
  const headers = new Headers(post.security);
  headers.set('Cache-Control', 'no-store');
  headers.set('Location', check.url);
  return new Response(null, { status: 303, headers });
}

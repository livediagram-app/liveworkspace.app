// The person check (docs/specs/040-publishing/hosting.md "The person check"): every Form and Contact post carries a
// Cloudflare Turnstile token the livesites api checks. A post with none (a sandboxed free address, where Turnstile
// can't run in the page, or a page with its script off) gets the host's own check page: no site content, the
// visitor's answers as escaped hidden fields, the widget, and a Send button, served without the sandbox under a policy
// that names only challenges.cloudflare.com beyond the address itself. A Form section's token is checked here through
// the api's `POST /api/site-challenge`; a Contact form's goes to the api with its answers.
import type { Env } from './env';
import { esc, page } from './pages';

export const TURNSTILE_ORIGIN = 'https://challenges.cloudflare.com';
/** The field the Turnstile widget puts its token in. */
export const TOKEN_FIELD = 'cf-turnstile-response';
export const CHALLENGE_JS_PATH = '/_host/challenge.js';

export const CHALLENGE_WORDS = {
  refused: "We couldn't check this was sent by a person. Try again.",
} as const;

/** The check page's script: renders the widget, then sends the form again with its token. */
export const CHALLENGE_JS = `(()=>{const f=document.querySelector('form[data-challenge]');if(!f)return;const s=document.createElement('script');s.src='${TURNSTILE_ORIGIN}/turnstile/v0/api.js?render=explicit';s.async=true;s.onload=()=>{if(window.turnstile)turnstile.render(f.querySelector('.ls-challenge'),{sitekey:f.dataset.challenge,action:f.dataset.action,cData:f.dataset.site,callback:()=>f.requestSubmit?f.requestSubmit():f.submit()})};document.head.append(s)})();`;

/** The check page's policy: its own files and Turnstile's, nothing inline, and never the sandbox (its content is the
 *  host's alone). */
export const CHALLENGE_PAGE_CSP = [
  "default-src 'none'",
  "img-src 'self' data:",
  "style-src 'self'",
  `script-src 'self' ${TURNSTILE_ORIGIN}`,
  `frame-src ${TURNSTILE_ORIGIN}`,
  "connect-src 'self'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  'upgrade-insecure-requests',
].join('; ');

/** A page's policy widened for Turnstile (a build's page with a form): its script and its challenge frame. */
export function withChallengePolicy(security: Headers): Headers {
  const csp = security.get('Content-Security-Policy');
  if (!csp) return security;
  const parts = csp.split('; ').map((d) => {
    if (d === "script-src 'self'") return `script-src 'self' ${TURNSTILE_ORIGIN}`;
    if (d.startsWith('frame-src ')) return `${d} ${TURNSTILE_ORIGIN}`;
    return d;
  });
  if (!parts.some((d) => d.startsWith('frame-src '))) {
    const at = parts.indexOf("base-uri 'none'");
    parts.splice(at < 0 ? parts.length : at, 0, `frame-src ${TURNSTILE_ORIGIN}`);
  }
  const out = new Headers(security);
  out.set('Content-Security-Policy', parts.join('; '));
  return out;
}

/** The build's site key for its forms (`_host/challenge.json`), or null. */
export async function siteKeyOf(
  bucket: R2Bucket,
  site: { siteId: string; buildId: string },
): Promise<string | null> {
  const object = await bucket.get(`sites/${site.siteId}/${site.buildId}/_host/challenge.json`);
  if (!object) return null;
  try {
    const body = JSON.parse(await new Response(object.body).text()) as { siteKey?: unknown };
    return typeof body.siteKey === 'string' && /^[A-Za-z0-9_-]{1,100}$/.test(body.siteKey)
      ? body.siteKey
      : null;
  } catch {
    return null;
  }
}

/** The check page for a post with no token: every field it carried, as hidden fields, posted again to the same
 *  address once the widget answers. */
export function checkPage(input: {
  action: string;
  kind: 'contact' | 'form';
  siteId: string;
  siteKey: string;
  form: URLSearchParams;
}): string {
  const hidden = [...input.form.entries()]
    .filter(([k]) => k !== TOKEN_FIELD)
    .map(([k, v]) => `<input type="hidden" name="${esc(k)}" value="${esc(v)}">`)
    .join('');
  return page(
    'One More Step',
    `<h1>One more step</h1><p>Confirm you're a person and your ${input.kind === 'contact' ? 'message' : 'answers'} will be sent.</p>
<form method="post" action="${esc(input.action)}" data-challenge="${esc(input.siteKey)}" data-action="${input.kind}" data-site="${esc(input.siteId)}">${hidden}<div class="ls-challenge"></div><button type="submit">Send</button></form>
<script src="${CHALLENGE_JS_PATH}"></script>`,
  );
}

/** The check page as an answer: the host's own page, no sandbox, its own policy, never cached. */
export function checkPageAnswer(html: string, security: Headers): Response {
  const headers = new Headers(security);
  headers.set('Content-Security-Policy', CHALLENGE_PAGE_CSP);
  headers.set('Content-Type', 'text/html; charset=utf-8');
  headers.set('Cache-Control', 'no-store');
  return new Response(html, { status: 200, headers });
}

/** A Form section's token, checked by the api (`POST /api/site-challenge`). */
export async function checkFormToken(
  env: Pick<Env, 'API' | 'API_ORIGIN'>,
  body: { siteId: string; token: string },
  ip: string | null,
): Promise<'ok' | 'refused' | 'failed'> {
  const headers = new Headers({ 'Content-Type': 'application/json', Accept: 'application/json' });
  if (ip) headers.set('CF-Connecting-IP', ip);
  const init: RequestInit = {
    method: 'POST',
    headers,
    body: JSON.stringify({ ...body, action: 'form' }),
  };
  let res: Response;
  try {
    if (env.API)
      res = await env.API.fetch(new Request('https://api.internal/api/site-challenge', init));
    else if (env.API_ORIGIN)
      res = await fetch(`${env.API_ORIGIN.replace(/\/$/, '')}/api/site-challenge`, init);
    else return 'failed';
  } catch (err) {
    console.warn('[host] challenge not checked', { reason: String(err) });
    return 'failed';
  }
  return res.ok ? 'ok' : res.status === 403 ? 'refused' : 'failed';
}

// The person check's page (docs/specs/040-publishing/hosting.md "The person check"): every Form and Contact answer
// passes a Cloudflare Turnstile check the livesites api makes, and the check is made on one page only, the host's
// "One More Step" page on the app's host (`/live/_check/<id>`), never on a site's address, so the widget lists only
// the app's own hostnames. No site content is on it but the site's address, escaped; its files are the host's own and
// it is served without the sandbox under a policy that names only challenges.cloudflare.com beyond the app itself.
// The flow that keeps the answers and sends them on is check.ts.
import type { Env } from './env';
import { esc, page } from './pages';

export const TURNSTILE_ORIGIN = 'https://challenges.cloudflare.com';
/** The field the Turnstile widget puts its token in. */
export const TOKEN_FIELD = 'cf-turnstile-response';
/** Where the check page and its files are, on the app's host. */
export const CHECK_PREFIX = '/live/_check/';
export const CHECK_CSS_PATH = `${CHECK_PREFIX}host.css`;
export const CHECK_JS_PATH = `${CHECK_PREFIX}check.js`;

export const CHALLENGE_WORDS = {
  refused: "We couldn't check this was sent by a person. Try again.",
} as const;

/** The check page's script: renders the widget (compact where a phone is too narrow for the normal one), then sends
 *  the token once it answers. */
export const CHALLENGE_JS = `(()=>{const f=document.querySelector('form[data-challenge]');if(!f)return;const s=document.createElement('script');s.src='${TURNSTILE_ORIGIN}/turnstile/v0/api.js?render=explicit';s.async=true;s.onload=()=>{const c=f.querySelector('.ls-challenge');if(window.turnstile)turnstile.render(c,{sitekey:f.dataset.challenge,action:f.dataset.action,cData:f.dataset.site,size:c.clientWidth<300?'compact':'normal',callback:()=>f.requestSubmit?f.requestSubmit():f.submit()})};document.head.append(s)})();`;

/** The check page's policy: its own files and Turnstile's, nothing inline, never the sandbox (its content is the
 *  host's alone), and its post's redirect allowed back to the site's own origin. */
export function checkPagePolicy(backOrigin: string | null = null): string {
  return [
    "default-src 'none'",
    "img-src 'self' data:",
    "style-src 'self'",
    `script-src 'self' ${TURNSTILE_ORIGIN}`,
    `frame-src ${TURNSTILE_ORIGIN}`,
    "connect-src 'self'",
    "base-uri 'none'",
    backOrigin ? `form-action 'self' ${backOrigin}` : "form-action 'self'",
    "frame-ancestors 'none'",
    'upgrade-insecure-requests',
  ].join('; ');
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

/** The check page: the site's address, the widget and Send, posting the token to the page's own address. The answers
 *  stay with the host; none is on the page. */
export function checkPage(input: {
  id: string;
  kind: 'contact' | 'form';
  siteId: string;
  siteKey: string;
  label: string;
}): string {
  const what = input.kind === 'contact' ? 'message' : 'answers';
  return page(
    'One More Step',
    `<h1>One More Step</h1><p>Confirm you're a person to send your ${what} to ${esc(input.label)}.</p>
<form method="post" action="${CHECK_PREFIX}${esc(input.id)}" data-challenge="${esc(input.siteKey)}" data-action="${input.kind}" data-site="${esc(input.siteId)}"><div class="ls-challenge"></div><button type="submit">Send</button></form>
<script src="${CHECK_JS_PATH}"></script>`,
    CHECK_CSS_PATH,
  );
}

/** An id that is unknown, used or out of time. */
export const expiredCheckPage = () =>
  page(
    'This Step Has Expired',
    `<h1>This Step Has Expired</h1><p>Go back to the page and send it again.</p>`,
    CHECK_CSS_PATH,
  );

/** A check page as an answer: the host's own page, no sandbox, its own policy, never cached. */
export function checkPageAnswer(
  html: string,
  security: Headers,
  status = 200,
  backOrigin: string | null = null,
): Response {
  const headers = new Headers(security);
  headers.set('Content-Security-Policy', checkPagePolicy(backOrigin));
  headers.set('Content-Type', 'text/html; charset=utf-8');
  headers.set('Cache-Control', 'no-store');
  return new Response(html, { status, headers });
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

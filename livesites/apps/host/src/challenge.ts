// The person check's page (docs/specs/040-publishing/hosting.md "The person check"): every Form and Contact answer
// passes a Cloudflare Turnstile check the livesites api makes, and the check is made on one page only, the host's
// "One More Step" page on the app's host (`/live/_check/<id>`), never on a site's address, so the widget lists only
// the app's own hostnames. No site content is on it but the site's address, escaped; its files are the host's own and
// it is served without the sandbox under a policy that names only challenges.cloudflare.com beyond the app itself.
// The flow that keeps the answers and sends them on is check.ts.
import { postToApi } from './api';
import type { Env } from './env';
import { readHostFile } from './host-files';
import { esc, page } from './pages';

export const TURNSTILE_ORIGIN = 'https://challenges.cloudflare.com';
/** The field the Turnstile widget puts its token in. */
export const TOKEN_FIELD = 'cf-turnstile-response';
/** The field the check page's script puts the browser's time zone in, for a date and time answer. */
export const ZONE_FIELD = '_tz';
/** Where the check page and its files are, on the app's host. */
export const CHECK_PREFIX = '/live/_check/';
export const CHECK_CSS_PATH = `${CHECK_PREFIX}host.css`;
export const CHECK_JS_PATH = `${CHECK_PREFIX}check.js`;

export const CHALLENGE_WORDS = {
  refused: "We couldn't check this was sent by a person. Try again.",
} as const;

/** The longest the api may take to check a token (its own wait on Siteverify is 10 s). Safe range 11..30 s. */
const TOKEN_TIMEOUT_MS = 15_000;

/** The check page's script: renders the widget (compact where a phone is too narrow for the normal one), then sends
 *  the token once it answers. Send waits for the widget, and opens without it when it fails or takes over 10 seconds:
 *  the host then gives back what was written. It sends once. */
export const CHALLENGE_JS = `(()=>{const f=document.querySelector('form[data-challenge]');if(!f)return;const b=f.querySelector('button'),open=()=>{if(!gone)b.disabled=false};let gone=false;b.disabled=true;const z=document.createElement('input');z.type='hidden';z.name='${ZONE_FIELD}';z.value=Intl.DateTimeFormat().resolvedOptions().timeZone||'';f.append(z);setTimeout(open,10000);f.addEventListener('submit',e=>{if(gone){e.preventDefault();return}gone=true;b.disabled=true});addEventListener('pageshow',e=>{if(e.persisted)location.reload()});const s=document.createElement('script');s.src='${TURNSTILE_ORIGIN}/turnstile/v0/api.js?render=explicit';s.async=true;s.onerror=open;s.onload=()=>{const c=f.querySelector('.ls-challenge');if(window.turnstile)turnstile.render(c,{sitekey:f.dataset.challenge,action:f.dataset.action,cData:f.dataset.site,size:c.clientWidth<300?'compact':'normal','error-callback':open,callback:()=>f.requestSubmit?f.requestSubmit():f.submit()})};document.head.append(s)})();`;

/** The failed page's policy on the app's host: its stylesheet and its own post. What a visitor wrote is on it, so no
 *  script runs there, Turnstile's included. */
const FAILED_POLICY =
  "default-src 'none'; img-src 'self' data:; style-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests";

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
  const siteKey = (await readHostFile<{ siteKey: unknown }>(bucket, site, 'challenge'))?.siteKey;
  return typeof siteKey === 'string' && /^[A-Za-z0-9_-]{1,100}$/.test(siteKey) ? siteKey : null;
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
<form method="post" action="${CHECK_PREFIX}${esc(input.id)}" data-challenge="${esc(input.siteKey)}" data-action="${input.kind}" data-site="${esc(input.siteId)}"><div class="ls-challenge"></div><noscript><p>This check needs JavaScript. Without it, press Send to get back what you wrote.</p></noscript><button type="submit">Send</button></form>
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
  return privatePage(html, headers, status);
}

/** The failed page as an answer (check.ts). */
export function failedPageAnswer(html: string, security: Headers, status: number): Response {
  const headers = new Headers(security);
  headers.set('Content-Security-Policy', FAILED_POLICY);
  return privatePage(html, headers, status);
}

/** Never stored, and its address, which names what was kept, never told to the page a link on it opens: only the
 *  origin is, which Turnstile's widget reads. */
function privatePage(html: string, headers: Headers, status: number): Response {
  headers.set('Content-Type', 'text/html; charset=utf-8');
  headers.set('Cache-Control', 'no-store');
  headers.set('Referrer-Policy', 'strict-origin');
  return new Response(html, { status, headers });
}

/** A Form section's token, checked by the api (`POST /api/site-challenge`). */
export async function checkFormToken(
  env: Pick<Env, 'API' | 'API_ORIGIN'>,
  body: { siteId: string; token: string },
  ip: string | null,
): Promise<'ok' | 'refused' | 'limited' | 'failed'> {
  try {
    const res = await postToApi(
      env,
      '/api/site-challenge',
      { ...body, action: 'form' },
      ip,
      TOKEN_TIMEOUT_MS,
    );
    if (res?.ok) return 'ok';
    return res?.status === 403 ? 'refused' : res?.status === 429 ? 'limited' : 'failed';
  } catch (err) {
    console.warn('[host] challenge not checked', { reason: String(err) });
    return 'failed';
  }
}

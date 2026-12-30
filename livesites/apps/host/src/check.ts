// The person check's flow (docs/specs/040-publishing/hosting.md "The person check"): a form post with no token, on a
// free address or a custom domain alike, is kept in KV (`check:<id>`, 10 minutes) and the visitor is sent to the check
// page on the app's host, `/live/_check/<id>` (challenge.ts). Its post takes the kept answers once, checks the page to
// come back to is still the site's own address, has the token checked and the answers passed on (forms.ts,
// contact.ts), and sends the visitor back at the form's sent or failed message. No answer ever rides in a URL.
import { freeAddressKey, parseFreeAddressPath } from '@livesites/api-schema/publish';
import {
  CHALLENGE_JS,
  CHECK_PREFIX,
  checkPage,
  checkPageAnswer,
  expiredCheckPage,
  siteKeyOf,
  TOKEN_FIELD,
} from './challenge';
import { deliverContact } from './contact';
import { localHostsOn, type Env } from './env';
import { deliverForm } from './forms';
import { lookupHost, lookupSite } from './lookup';
import { HOST_CSS } from './pages';
import { trimEndOf } from './paths';
import { answer } from './serve';

/** How long kept answers wait for their check. */
export const CHECK_TTL_S = 600;
export const CHECK_ID = /^[A-Za-z0-9_-]{22}$/;
/** The check page's post carries only the token. */
const MAX_CHECK_BYTES = 8 * 1024;

export type KeptCheck = {
  v: 1;
  kind: 'form' | 'contact';
  siteId: string;
  buildId: string;
  /** The form's code, or the Contact section's id. */
  target: string;
  /** The section its sent and failed messages are named by. */
  section: string | null;
  /** The answers as posted, the token never among them. */
  body: string;
  /** The page to come back to, whole: on the site's own address. */
  back: string;
  /** The site's address as the visitor knows it, for the check page's words. */
  label: string;
  /** When it runs out (ms since the epoch), beside KV's own expiry. */
  until: number;
};

type CheckEnv = Pick<
  Env,
  'SITES_KV' | 'SITES_DOMAIN' | 'APP_HOST' | 'APP_ORIGIN' | 'LOCAL_HOSTS' | 'CHECK_RATE_LIMITER'
>;

const checkKey = (id: string) => `check:${id}`;

/** The app's origin, where the check page is: `APP_ORIGIN` locally (the router), else `https://<APP_HOST>`. */
export function appOrigin(env: Pick<Env, 'APP_ORIGIN' | 'APP_HOST' | 'LOCAL_HOSTS'>): string {
  if (env.APP_ORIGIN) return trimEndOf(env.APP_ORIGIN, '/');
  if (localHostsOn(env)) return 'http://localhost:3700';
  return `https://${env.APP_HOST ?? 'www.livesites.app'}`;
}

/** The network a visitor's address is limited by: an IPv6 address's first four groups, else the address. */
export function networkOf(ip: string | null): string {
  if (!ip) return 'unknown';
  if (!ip.includes(':')) return ip;
  return ip.toLowerCase().split(':').slice(0, 4).join(':');
}

/** 128 random bits, base64url: 22 characters. */
function newId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=/g, '');
}

/** Keeps a post's answers for its check and names the check page; `limited` past the network's limit, `failed` when
 *  KV can't keep them. */
export async function keepCheck(
  env: CheckEnv,
  ip: string | null,
  input: Omit<KeptCheck, 'v' | 'until'>,
  now: number = Date.now(),
): Promise<{ url: string } | 'limited' | 'failed'> {
  if (
    env.CHECK_RATE_LIMITER &&
    !(await env.CHECK_RATE_LIMITER.limit({ key: networkOf(ip) })).success
  )
    return 'limited';
  const id = newId();
  const kept: KeptCheck = { v: 1, ...input, until: now + CHECK_TTL_S * 1000 };
  try {
    await env.SITES_KV.put(checkKey(id), JSON.stringify(kept), { expirationTtl: CHECK_TTL_S });
  } catch (err) {
    console.warn('[host] check not kept', { reason: String(err) });
    return 'failed';
  }
  return { url: `${appOrigin(env)}${CHECK_PREFIX}${id}` };
}

/** The kept answers for an id, or null when unknown, malformed or out of time. Never cached: a used one is gone. */
export async function readKept(
  kv: KVNamespace,
  id: string,
  now: number = Date.now(),
): Promise<KeptCheck | null> {
  let kept: Partial<KeptCheck> | null;
  try {
    kept = await kv.get<Partial<KeptCheck>>(checkKey(id), { type: 'json' });
  } catch {
    return null;
  }
  if (!kept || kept.v !== 1 || (kept.kind !== 'form' && kept.kind !== 'contact')) return null;
  const strings = [kept.siteId, kept.buildId, kept.target, kept.body, kept.back, kept.label];
  if (!strings.every((s) => typeof s === 'string')) return null;
  if (typeof kept.until !== 'number' || kept.until <= now) return null;
  return kept as KeptCheck;
}

/** Whether the page to come back to is still the site's own address: `https` (or `http` locally), and its host's
 *  `host:` record names the same site, a custom domain at its root or the free address `/live/<name>/...` on the
 *  app's host. Anything else is never redirected to. */
export async function backIsTheSites(env: CheckEnv, kept: KeptCheck): Promise<boolean> {
  let url: URL;
  try {
    url = new URL(kept.back);
  } catch {
    return false;
  }
  const plainOk = localHostsOn(env) && url.protocol === 'http:';
  if (url.protocol !== 'https:' && !plainOk) return false;
  if (url.username || url.password) return false;
  let key = url.hostname;
  if (url.host === new URL(appOrigin(env)).host) {
    const free = parseFreeAddressPath(url.pathname);
    if (!free) return false;
    key = freeAddressKey(free.name, env.SITES_DOMAIN);
  }
  const record = await lookupHost(env.SITES_KV, key);
  return !!record && 'siteId' in record && record.siteId === kept.siteId;
}

async function readToken(request: Request): Promise<string> {
  const len = Number(request.headers.get('content-length'));
  if (Number.isFinite(len) && len > MAX_CHECK_BYTES) return '';
  try {
    const text = await request.text();
    if (text.length > MAX_CHECK_BYTES) return '';
    return new URLSearchParams(text).get(TOKEN_FIELD) ?? '';
  } catch {
    return '';
  }
}

/** Answers `/live/_check/...` on the app's host: the page's two files, the page, and its post. */
export async function answerCheck(
  request: Request,
  env: Env,
  security: Headers,
): Promise<Response> {
  const rest = new URL(request.url).pathname.slice(CHECK_PREFIX.length);
  const read = request.method === 'GET' || request.method === 'HEAD';
  if (read && rest === 'host.css')
    return answer(
      request,
      HOST_CSS,
      { path: 'host.css', etag: '"host-2"', size: null, contentType: 'text/css; charset=utf-8' },
      security,
    );
  if (read && rest === 'check.js')
    return answer(
      request,
      CHALLENGE_JS,
      {
        path: 'check.js',
        etag: '"check-1"',
        size: null,
        contentType: 'text/javascript; charset=utf-8',
      },
      security,
    );
  if (!read && request.method !== 'POST') {
    const headers = new Headers(security);
    headers.set('Allow', 'GET, HEAD, POST');
    return new Response(null, { status: 405, headers });
  }
  const expired = (status: number) => checkPageAnswer(expiredCheckPage(), security, status);
  if (!CHECK_ID.test(rest)) return expired(404);
  const kept = await readKept(env.SITES_KV, rest);
  if (!kept) return expired(410);
  const show = async () => {
    const siteKey = await siteKeyOf(env.SITES_BUCKET, kept);
    if (!siteKey) return expired(410);
    const html = checkPage({
      id: rest,
      kind: kept.kind,
      siteId: kept.siteId,
      siteKey,
      label: kept.label,
    });
    return checkPageAnswer(html, security, 200, new URL(kept.back).origin);
  };
  if (read) return show();
  const token = await readToken(request);
  // Send before the widget answered: the page again, the answers still kept.
  if (!token) return show();
  // Used once: gone before anything is passed on.
  await env.SITES_KV.delete(checkKey(rest));
  if (!(await backIsTheSites(env, kept))) {
    console.warn('[host] check back address not the site', { siteId: kept.siteId });
    return expired(410);
  }
  const site = await lookupSite(env.SITES_KV, kept.siteId);
  const ip = request.headers.get('cf-connecting-ip');
  const answers = new URLSearchParams(kept.body);
  const outcome =
    site?.state !== 'live'
      ? { ok: false }
      : kept.kind === 'form'
        ? await deliverForm(env, kept, kept.target, answers, token, ip)
        : await deliverContact(env, kept, kept.target, answers, token, ip);
  const headers = new Headers(security);
  headers.set('Cache-Control', 'no-store');
  const anchor = kept.section ? `#form-${outcome.ok ? 'sent' : 'error'}-${kept.section}` : '';
  headers.set('Location', `${kept.back}${anchor}`);
  return new Response(null, { status: 303, headers });
}

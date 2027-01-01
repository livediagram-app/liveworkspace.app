// The person check's flow (docs/specs/040-publishing/hosting.md "The person check"): a form post with no token, on a
// free address or a custom domain alike, is kept in KV (`check:<id>`, 10 minutes) and the visitor is sent to the check
// page on the app's host, `/live/_check/<id>` (check-answer.ts). This file is what is kept: writing it, reading it,
// and whether the page to come back to is still the site's own. No answer ever rides in a URL.
import { freeAddressKey, parseFreeAddressPath } from '@livesites/api-schema/publish';
import { CHECK_PREFIX } from './challenge';
import { localHostsOn, type Env } from './env';
import type { FormKind } from './fields';
import { lookupHost } from './lookup';
import { trimEndOf } from './paths';

/** How long kept answers wait for their check. */
export const CHECK_TTL_S = 600;
export const CHECK_ID = /^[A-Za-z0-9_-]{22}$/;
/** KV takes no expiry sooner than this. An entry's own `until` still ends it on time. */
const KV_TTL_MIN_S = 60;

export type KeptCheck = {
  v: 1;
  kind: FormKind;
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
  /** The post's own id, passed on with every try, so one that arrived is never made again. */
  send?: string;
  /** What the visitor's cookie must hold for the answers to be shown or changed. */
  key?: string;
  /** Sent: `body` is empty, and only the way back is left. */
  sent?: true;
};

export type CheckEnv = Pick<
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

/** Keeps a post's answers for its check and names the check page, with the key that shows them; `limited` past the
 *  network's limit, `failed` when KV can't keep them. */
export async function keepCheck(
  env: CheckEnv,
  ip: string | null,
  input: Omit<KeptCheck, 'v' | 'until' | 'send' | 'key' | 'sent'>,
  now: number = Date.now(),
): Promise<{ url: string } | 'limited' | 'failed'> {
  if (
    env.CHECK_RATE_LIMITER &&
    !(await env.CHECK_RATE_LIMITER.limit({ key: networkOf(ip) })).success
  )
    return 'limited';
  const id = newId();
  const key = newId();
  const until = now + CHECK_TTL_S * 1000;
  const kept: KeptCheck = { v: 1, ...input, until, send: newId(), key };
  try {
    await env.SITES_KV.put(checkKey(id), JSON.stringify(kept), { expirationTtl: CHECK_TTL_S });
  } catch (err) {
    console.warn('[host] check not kept', { reason: String(err) });
    return 'failed';
  }
  // The key goes by this redirect alone: the check page swaps it for a cookie and an address without it.
  return { url: `${appOrigin(env)}${CHECK_PREFIX}${id}?k=${key}` };
}

/** The kept answers for an id, or null when unknown, malformed or out of time. */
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

/** Writes an entry over itself for the time it has left. */
export async function rewriteKept(kv: KVNamespace, id: string, kept: KeptCheck): Promise<void> {
  const soonest = Math.ceil(Date.now() / 1000) + KV_TTL_MIN_S;
  await kv.put(checkKey(id), JSON.stringify(kept), {
    expiration: Math.max(Math.ceil(kept.until / 1000), soonest),
  });
}

/** The answers are gone once sent; what is left sends a second press or a refresh to the sent message too. */
export async function markSent(kv: KVNamespace, id: string, kept: KeptCheck): Promise<void> {
  try {
    await rewriteKept(kv, id, { ...kept, body: '', sent: true });
  } catch (err) {
    console.warn('[host] check not marked sent', { reason: String(err) });
    await kv.delete(checkKey(id)).catch(() => {});
  }
}

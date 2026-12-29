// The person check on every published form post (docs/specs/040-publishing/hosting.md "The person check"): a
// Cloudflare Turnstile token, checked with Siteverify. It passes only for the form's action, the site's id (the
// widget's cData) and one of the site's own hostnames, so a token made anywhere else or for another site is refused.
// With no secret it fails closed. Cloudflare's testing keys answer a fixed hostname and no action, so with one only
// `success` is read. `POST /api/site-challenge` is the host's door to it for a Form section's post.
import { clientIp, clientNetwork } from '@liveworkspace/api-kit/client-ip';
import { appBaseUrl } from '../email/client';
import { CORS_HEADERS } from '../responses';
import type { Env } from '../types';
import { sitesDomainOf } from './publish-env';
import { siteRegistry } from './site-registry';

export const SITEVERIFY = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
export type ChallengeAction = 'contact' | 'form';
/** `ok`; `refused` (no token, or Siteverify said no); `unavailable` (no secret, or Siteverify unreachable). */
export type ChallengeOutcome = 'ok' | 'refused' | 'unavailable';

const TOKEN_MAX = 2048;
const ID = /^[A-Za-z0-9_-]{1,100}$/;

/** The hostnames a site's widget may stand on: the app's (every free address is a path on it) and, while a custom
 *  domain is its primary address, that domain. */
export function siteHostnames(env: Env, site: { primary: string | null }): Set<string> {
  const hosts = new Set<string>();
  try {
    hosts.add(new URL(appBaseUrl(env)).hostname);
  } catch {
    // An APP_BASE_URL that isn't an address names no host.
  }
  const domain = sitesDomainOf(env);
  const primary = (site.primary ?? '').toLowerCase();
  if (primary && primary !== domain && !primary.endsWith(`.${domain}`)) hosts.add(primary);
  return hosts;
}

type Siteverify = {
  success?: boolean;
  action?: string;
  cdata?: string;
  hostname?: string;
  metadata?: { result_with_testing_key?: boolean };
};

export async function verifyChallenge(
  env: Env,
  check: {
    token: unknown;
    ip: string | null;
    action: ChallengeAction;
    siteId: string;
    hostnames: ReadonlySet<string>;
  },
  fetcher: typeof fetch = fetch,
): Promise<ChallengeOutcome> {
  const secret = env.TURNSTILE_SECRET_KEY;
  if (!secret) {
    console.warn('[challenge] no secret: refused');
    return 'unavailable';
  }
  const token = check.token;
  if (typeof token !== 'string' || !token || token.length > TOKEN_MAX) return 'refused';
  let result: Siteverify;
  try {
    const res = await fetcher(SITEVERIFY, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        secret,
        response: token,
        ...(check.ip ? { remoteip: check.ip } : {}),
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`siteverify ${res.status}`);
    result = await res.json<Siteverify>();
  } catch (err) {
    console.warn('[challenge] siteverify unreached', { reason: String(err) });
    return 'unavailable';
  }
  if (result.success !== true) return 'refused';
  if (result.metadata?.result_with_testing_key === true) return 'ok';
  const bound =
    result.action === check.action &&
    result.cdata === check.siteId &&
    typeof result.hostname === 'string' &&
    check.hostnames.has(result.hostname.toLowerCase());
  if (!bound) console.info('[challenge] token for elsewhere', { action: result.action ?? null });
  return bound ? 'ok' : 'refused';
}

const reply = (status: number, error?: string) =>
  new Response(JSON.stringify(error ? { ok: false, error } : { ok: true }), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  });

/** `POST /api/site-challenge` `{ siteId, token, action }`: 200 checked; 403 refused; 404 no live site; 429; 503. */
export async function handleSiteChallenge(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'POST')
    return new Response(null, { status: 405, headers: { ...CORS_HEADERS, Allow: 'POST' } });
  const ip = clientIp(request);
  if (
    env.CONTACT_RATE_LIMITER &&
    !(await env.CONTACT_RATE_LIMITER.limit({ key: clientNetwork(ip) })).success
  )
    return reply(429, 'busy');
  let body: Record<string, unknown>;
  try {
    const text = await request.text();
    if (text.length > 8 * 1024) return reply(413, 'too_large');
    body = JSON.parse(text) as Record<string, unknown>;
  } catch {
    return reply(400, 'invalid');
  }
  const siteId = typeof body.siteId === 'string' && ID.test(body.siteId) ? body.siteId : null;
  const action = body.action === 'form' || body.action === 'contact' ? body.action : null;
  if (!siteId || !action) return reply(400, 'invalid');
  const registry = siteRegistry(env);
  const site = registry ? await registry.site(siteId) : null;
  if (!site || site.state !== 'live') return reply(404, 'gone');
  const outcome = await verifyChallenge(env, {
    token: body.token,
    ip: request.headers.get('CF-Connecting-IP'),
    action,
    siteId,
    hostnames: siteHostnames(env, site),
  });
  return outcome === 'ok'
    ? reply(200)
    : outcome === 'refused'
      ? reply(403, 'challenge')
      : reply(503, 'unavailable');
}

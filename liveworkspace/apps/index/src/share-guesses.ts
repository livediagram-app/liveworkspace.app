// Share-password guesses (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Sharing and access"): each try at
// an item's password that this isolate hasn't already found right is counted at Cloudflare's edge, so the counts hold
// across isolates. Over a limit the answer is 429 `rate_limited`, with Retry-After.
//   - A visitor's try counts against their network (SHARE_GUESS_VISITOR_LIMITER, 10 a minute) before the password is
//     checked (guessRefusal), so no network can make the index derive more than that many PBKDF2 hashes a minute.
//   - Then it is checked. The right password opens the item, however many wrong ones others have sent, so a stranger
//     with the link can't lock its real visitors out. A wrong one counts against the item, whatever the network
//     (SHARE_GUESS_ITEM_LIMITER, 30 a minute), and over that is 429 rather than 403 (wrongGuessRefusal).
//   - A try that names no visitor (an app's server) counts against the item before it is checked: its only bound.
// A visit without a password, or with one already checked here, spends nothing, so a visitor already in isn't counted
// again on every grant renewal.
//
// Wrong share codes are limited beside them (SHARE_CODE_LIMITER, 10 a minute per visitor's network; the rule is
// api-kit's share-code-guesses.ts, which every app's api keeps too): shareCodeGuard for `GET /share/:code`,
// codeRefusal and wrongCodeRefusal for a request that carries X-Share-Code (access.ts).

import { serviceKeys } from '@liveworkspace/api-kit/service-keys';
import { createShareCodeGuesses } from '@liveworkspace/api-kit/share-code-guesses';
import { addressRateKey, clientRateKey } from '@liveworkspace/api-kit/client-ip';
import { trustedClientAddress } from '@liveworkspace/sites/network';
import { APPS, type App } from '@liveworkspace/index-client';
import type { Person, ShareCredentials } from './auth';
import { SHARE_GUESS_RETRY_AFTER_S } from './config';
import { appKeys, type Env } from './env';
import { fail, json } from './http';

/**
 * Whose network a guess comes from, or null when the request can't say:
 *   - the visitor's address a Worker of ours names (`X-Liveworkspace-Client-IP`) beside its proof
 *     (`X-Liveworkspace-Proxy-Secret`), kept apart from direct callers (`via:`): an app's router with the routers'
 *     secret (`WORKSPACE_PROXY_SECRET`; unset, as named), an app's api or the media service with its own index key.
 *     Named without one, it is ignored, so a direct caller can't rotate made-up addresses past the visitor's limit;
 *   - from a Worker that names no one (a subrequest, which Cloudflare marks `CF-Worker`), null: its address is
 *     Cloudflare's, shared by every visitor of every app, so only the item's limit applies;
 *   - with no address at all, null: a call over a service binding, from one of our own Workers;
 *   - otherwise the connection's own, as every api keys its limits (api-kit's clientRateKey).
 * IPv4 keeps the exact address and IPv6 its /64 (an IPv4-mapped IPv6 address is its IPv4 address).
 */
export function guessVisitorOf(request: Request, env: Env): string | null {
  const named =
    trustedClientAddress(request, serviceKeys(env, 'WORKSPACE_PROXY_SECRET')) ??
    addressNamedByKey(request, env);
  if (named) return `via:${addressRateKey(named)}`;
  if (request.headers.has('CF-Worker')) return null;
  return request.headers.has('CF-Connecting-IP') ? clientRateKey(request) : null;
}

// The address an app's api or the media service names, beside its own index key.
function addressNamedByKey(request: Request, env: Env): string | null {
  const keys = [
    ...APPS.flatMap((app: App) => appKeys(env, app)),
    ...serviceKeys(env, 'INDEX_KEY_MEDIA'),
  ];
  // No key held proves nothing (trustedClientAddress would take an address as named).
  return keys.length > 0 ? trustedClientAddress(request, keys) : null;
}

/**
 * Who a wrong share code counts against: the visitor's network, else the account an app acts for (an AI tool's call
 * names no address), else a stranger's Worker by the address all of them share. Null, not counted, for a call of ours
 * that names no one. A proven address counts with that network's own connections, so one network has one allowance
 * whichever way it asks; one named with no secret to prove it stays apart (`via:`), so it can't spend someone else's.
 */
export function codeVisitorOf(request: Request, env: Env, person: Person | null): string | null {
  const proven =
    addressNamedByKey(request, env) ??
    (serviceKeys(env, 'WORKSPACE_PROXY_SECRET').length > 0
      ? trustedClientAddress(request, serviceKeys(env, 'WORKSPACE_PROXY_SECRET'))
      : null);
  if (proven) return addressRateKey(proven);
  const visitor = guessVisitorOf(request, env);
  if (visitor) return visitor;
  if (person?.app) return `p:${person.id}`;
  return request.headers.has('CF-Connecting-IP') ? clientRateKey(request) : null;
}

const rateLimited = (retryAfterS = SHARE_GUESS_RETRY_AFTER_S): Response =>
  json({ error: 'rate_limited' }, { status: 429, headers: { 'Retry-After': String(retryAfterS) } });

/** The refusal for a guess over its limit before it is checked, or null when it may be checked. Counts the try: a
 *  visitor's against their network, one with no visitor against the item. */
export async function guessRefusal(
  env: Env,
  itemId: string,
  visitor: string | null,
): Promise<Response | null> {
  const outcome = visitor
    ? await env.SHARE_GUESS_VISITOR_LIMITER?.limit({ key: visitor })
    : await env.SHARE_GUESS_ITEM_LIMITER?.limit({ key: `item:${itemId}` });
  return outcome?.success === false ? rateLimited() : null;
}

/** The answer to a wrong guess: a visitor's counts against the item now (one with no visitor already has), and over
 *  the item's limit is 429; otherwise 403 `password_invalid`. */
export async function wrongGuessRefusal(
  env: Env,
  itemId: string,
  visitor: string | null,
): Promise<Response> {
  if (visitor) {
    const outcome = await env.SHARE_GUESS_ITEM_LIMITER?.limit({ key: `item:${itemId}` });
    if (outcome?.success === false) return rateLimited();
  }
  return fail(403, 'password_invalid');
}

// Who is held for wrong codes, and the codes counted this minute: this isolate's.
const codes = createShareCodeGuesses();
export const clearShareCodeGuessesForTests = codes.clear;

/** `GET /share/:code` within the visitor's limit on wrong codes: `answer`'s 404 is one. */
export const shareCodeGuard = (
  env: Env,
  visitor: string | null,
  code: string,
  answer: () => Promise<Response>,
): Promise<Response> =>
  codes.guard({ limiter: env.SHARE_CODE_LIMITER, visitor, code, refuse: rateLimited }, answer);

/** The refusal for a visitor held for wrong codes, whatever code they carry, or null. */
export function codeRefusal(share: ShareCredentials): Response | null {
  const wait = codes.waitOf(share.codeVisitor);
  return wait > 0 ? rateLimited(wait) : null;
}

/** Counts a code that opens nothing on the item asked for: the 429 when that puts the visitor over, or null. */
export async function wrongCodeRefusal(
  env: Env,
  share: ShareCredentials,
): Promise<Response | null> {
  const wait = await codes.countWrong(env.SHARE_CODE_LIMITER, share.codeVisitor, share.code);
  return wait > 0 ? rateLimited(wait) : null;
}

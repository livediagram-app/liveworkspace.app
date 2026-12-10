// The api client a product CLI's command uses (blueprint CLI45): the profile's api base, the credential, the CLI's headers,
// a share code once a pasted link resolved, a timeout, and a debug line per request.

import { createApiClient, type ApiClient } from '@liveworkspace/api-client';
import type { DebugLog } from './debug';
import type { CliIo } from './io';
import type { CliProduct } from './product';

const REQUEST_TIMEOUT_MS = 30_000;

// A token over its per-minute budget is answered 429 `rate_limited`, and nothing it asked was done: the request is
// sent again after the host's Retry-After, else a growing wait, so a long command (`export --all`, `sync`) rides out
// a busy minute instead of stopping halfway. Bounded: a few tries, the longest wait under a minute.
export const RATE_LIMIT_WAITS_MS = [5_000, 15_000, 30_000] as const;
const RETRY_AFTER_MAX_MS = 60_000;

// The wait a 429 asks for: its Retry-After in seconds where it gives one, else the attempt's own.
function waitFor(res: Response, attempt: number): number {
  const seconds = Number(res.headers.get('Retry-After'));
  return Number.isFinite(seconds) && seconds > 0
    ? Math.min(seconds * 1000, RETRY_AFTER_MAX_MS)
    : RATE_LIMIT_WAITS_MS[attempt]!;
}

// Whether a 429 is the per-token rate limit, which clears in seconds; a quota (`ai_quota`) does not.
async function isRateLimit(res: Response): Promise<boolean> {
  if (res.status !== 429) return false;
  try {
    return ((await res.clone().json()) as { error?: unknown }).error === 'rate_limited';
  } catch {
    return false;
  }
}

// Reads the stored credential again: its token, or null when there is none. Null where none can change (an env token).
type RefreshToken = (() => Promise<string | null>) | null;

export type Transport = {
  forToken: (token: string) => ApiClient;
  // A client whose token is read again from the store when the api refuses it (a newer `auth login` revoked it while
  // a long command ran), retrying the refused request once with the new token.
  forCredential: (token: string, refresh: RefreshToken) => ApiClient;
  useShareCode: (code: string) => void;
};

export function transport(
  io: CliIo,
  apiBase: string,
  log: DebugLog,
  product: Pick<CliProduct, 'name' | 'version'>,
): Transport {
  // `X-Livediagram-Client` for livediagram: the header each api reads to tell its CLI's requests apart.
  const clientHeader = `X-${product.name[0]!.toUpperCase()}${product.name.slice(1)}-Client`;
  let shareCode: string | null = null;
  // Each attempt has its own timeout, so the waits between rate-limited attempts never count against it; the
  // caller's own signal still aborts any of them.
  const send = async (request: Request) => {
    const started = io.now();
    const signal = AbortSignal.any([request.signal, AbortSignal.timeout(REQUEST_TIMEOUT_MS)]);
    const res = await io.fetch(new Request(request, { signal }));
    log(
      `request ${request.method} ${new URL(request.url).pathname} ${res.status} ${io.now() - started}`,
    );
    return res;
  };
  const fetch = async (request: Request) => {
    let current = request;
    for (let attempt = 0; ; attempt += 1) {
      const again = attempt < RATE_LIMIT_WAITS_MS.length ? current.clone() : null;
      const res = await send(current);
      if (!again || !(await isRateLimit(res))) return res;
      const ms = waitFor(res, attempt);
      io.stderr(`rate limited by the host; trying again in ${Math.ceil(ms / 1000)} s\n`);
      await io.sleep(ms);
      current = again;
    }
  };
  const client = (token: () => string, send: (request: Request) => Promise<Response>) =>
    createApiClient({
      baseUrl: apiBase,
      fetch: send,
      headers: () => ({
        Authorization: `Bearer ${token()}`,
        [clientHeader]: 'cli',
        'User-Agent': `${product.name}-cli/${product.version} ${io.runtime}`,
        ...(shareCode ? { 'X-Share-Code': shareCode } : {}),
      }),
    });
  return {
    forToken: (token) => client(() => token, fetch),
    forCredential: (initial, refresh) => {
      let token = initial;
      const send = async (request: Request) => {
        const retry = refresh ? request.clone() : null;
        // The token this request carried: a parallel request may already have refreshed the shared one.
        const sent = token;
        const res = await fetch(request);
        if (res.status !== 401 || !refresh || !retry) return res;
        const fresh = await refresh();
        if (!fresh || fresh === sent) return res;
        if (fresh !== token) log('credential refreshed');
        token = fresh;
        retry.headers.set('Authorization', `Bearer ${token}`);
        return fetch(retry);
      };
      return client(() => token, send);
    },
    useShareCode: (code) => {
      shareCode = code;
    },
  };
}

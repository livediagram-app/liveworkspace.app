// The api client a product CLI's command uses (blueprint CLI45): the profile's api base, the credential, the CLI's headers,
// a share code once a pasted link resolved, a timeout, and a debug line per request.

import { createApiClient, heldRequest, type ApiClient } from '@liveworkspace/api-client';
import { CliError } from './cli-error';
import { EXIT } from './exit-codes';
import type { DebugLog } from './debug';
import type { CliIo } from './io';
import type { CliProduct } from './product';

// For a CLI's own timed requests.
export { heldRequest };

const REQUEST_TIMEOUT_MS = 30_000;
// What a request sends (a picture, a file, an import) adds the time a slow connection takes to send it, 1 Mbit/s,
// up to the most a request may take.
const UPLOAD_BYTES_PER_MS = 125;
const REQUEST_TIMEOUT_MAX_MS = 120_000;
// The least a request sends for its timeout to read as the upload's own slowness, not the host's.
const UPLOAD_BYTES_MIN = 256 * 1024;

export const requestTimeoutMs = (bytes: number): number =>
  Math.min(REQUEST_TIMEOUT_MS + Math.ceil(bytes / UPLOAD_BYTES_PER_MS), REQUEST_TIMEOUT_MAX_MS);

// How much a request's body holds, or 0 for one that cannot say (a stream).
function bytesOf(body: RequestInit['body']): number {
  if (typeof body === 'string') return Buffer.byteLength(body);
  if (body instanceof Blob) return body.size;
  if (body instanceof ArrayBuffer || ArrayBuffer.isView(body)) return body.byteLength;
  return 0;
}

// An upload that ran out of time. Its name is the timeout's own, so it counts as the network failure it is.
class UploadTimeout extends CliError {
  constructor(host: string, bytes: number, ms: number) {
    super({
      exit: EXIT.failure,
      code: 'network',
      message:
        `the upload to ${host} was too slow: ${(bytes / 1024 / 1024).toFixed(1)} MB ` +
        `did not finish in ${Math.round(ms / 1000)} s`,
      hint: 'try again on a faster connection, or send a smaller file',
    });
    this.name = 'TimeoutError';
  }
}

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
  const send = async (request: Request, bytes: number) => {
    const started = io.now();
    const ms = requestTimeoutMs(bytes);
    const timeout = AbortSignal.timeout(ms);
    const signal = AbortSignal.any([request.signal, timeout]);
    const sent = heldRequest(request, { signal });
    let res: Response;
    try {
      res = await io.fetch(sent.request);
      // An upload's bytes are let go once it is answered, its answer being short; a download is held to its end.
      if (bytes >= UPLOAD_BYTES_MIN) sent.release();
    } catch (err) {
      sent.release();
      if (timeout.aborted && !request.signal.aborted && bytes >= UPLOAD_BYTES_MIN)
        throw new UploadTimeout(new URL(request.url).host, bytes, ms);
      throw err;
    }
    log(
      `request ${request.method} ${new URL(request.url).pathname} ${res.status} ${io.now() - started}`,
    );
    return res;
  };
  const fetch = async (request: Request, body?: RequestInit['body']) => {
    const bytes = bytesOf(body);
    let current = request;
    for (let attempt = 0; ; attempt += 1) {
      const again = attempt < RATE_LIMIT_WAITS_MS.length ? current.clone() : null;
      const res = await send(current, bytes);
      if (!again || !(await isRateLimit(res))) return res;
      const ms = waitFor(res, attempt);
      io.stderr(`rate limited by the host; trying again in ${Math.ceil(ms / 1000)} s\n`);
      await io.sleep(ms);
      current = again;
    }
  };
  const client = (token: () => string, send: typeof fetch) =>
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
      const send = async (request: Request, body?: RequestInit['body']) => {
        const retry = refresh ? request.clone() : null;
        // The token this request carried: a parallel request may already have refreshed the shared one.
        const sent = token;
        const res = await fetch(request, body);
        if (res.status !== 401 || !refresh || !retry) return res;
        const fresh = await refresh();
        if (!fresh || fresh === sent) return res;
        if (fresh !== token) log('credential refreshed');
        token = fresh;
        retry.headers.set('Authorization', `Bearer ${token}`);
        return fetch(retry, body);
      };
      return client(() => token, send);
    },
    useShareCode: (code) => {
      shareCode = code;
    },
  };
}

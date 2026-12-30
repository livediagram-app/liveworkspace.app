// Wrong share codes, limited per visitor's network (liveworkspace/docs/specs/004-index/one-explorer-contracts.md
// "Sharing and access"): the one rule liveworkspace's index and every product's api keep, 10 wrong codes a minute.
//
// Only a code that opens nothing is counted, so a whole team behind one address can open a good link at once. The
// limiter (Cloudflare's rate limit binding) can count but can't be read, so the visitor it says is over is held here
// until the minute is up, and held they get the same refusal for a real code as for an unknown one: were a real one
// let through, the refusals would say which codes are wrong. The hold is this isolate's, so guesses in flight when it
// falls, or landing on another isolate, may still be answered.
//
// The same wrong code asked again within the minute is one guess: it tells the visitor nothing new, and a dead link
// posted to a team (or asked for by the page, its preview and its embed) must not hold the whole network.

import { callerRateKey, clientRateKey } from './client-ip';

/** How long a visitor over the limit is held, and a counted code remembered: the limiters' period. */
export const SHARE_CODE_WINDOW_S = 60;
/** The most held visitors, and the most counted codes, an isolate remembers; past it the oldest goes. */
export const SHARE_CODE_MEMORY_MAX = 5_000;

export type ShareCodeLimiter = {
  limit: (input: { key: string }) => Promise<{ success: boolean }>;
};

// Keys kept until a moment, oldest out past the cap (a Map keeps insertion order).
function timedKeys(max: number) {
  const until = new Map<string, number>();
  return {
    /** Milliseconds `key` is kept for yet, 0 when it isn't. */
    left(key: string, now: number): number {
      const at = until.get(key);
      if (at === undefined) return 0;
      if (at > now) return at - now;
      until.delete(key);
      return 0;
    },
    keep(key: string, at: number): void {
      until.delete(key);
      until.set(key, at);
      if (until.size > max) until.delete(until.keys().next().value as string);
    },
    clear: () => until.clear(),
  };
}

export type ShareCodeGuesses = ReturnType<typeof createShareCodeGuesses>;

export function createShareCodeGuesses(max = SHARE_CODE_MEMORY_MAX) {
  const held = timedKeys(max);
  const counted = timedKeys(max);

  /** Seconds until this visitor may try a code again, 0 when they may now. A null visitor is never held. */
  function waitOf(visitor: string | null, now = Date.now()): number {
    return visitor ? Math.ceil(held.left(visitor, now) / 1000) : 0;
  }

  /** Counts a wrong code against the visitor: seconds to wait when that puts them over the limit, else 0. */
  async function countWrong(
    limiter: ShareCodeLimiter | undefined,
    visitor: string | null,
    code: string,
    now = Date.now(),
  ): Promise<number> {
    if (!limiter || !visitor) return 0;
    const guess = `${visitor}|${code.toUpperCase()}`;
    if (counted.left(guess, now) > 0) return waitOf(visitor, now);
    counted.keep(guess, now + SHARE_CODE_WINDOW_S * 1000);
    if ((await limiter.limit({ key: visitor })).success) return 0;
    held.keep(visitor, now + SHARE_CODE_WINDOW_S * 1000);
    return SHARE_CODE_WINDOW_S;
  }

  /** Answers a door that opens a share code, within the limit. A 404 is a wrong code. `refuse` is the 429, given the
   *  seconds to wait. */
  async function guard(
    {
      limiter,
      visitor,
      code,
      refuse,
    }: {
      limiter: ShareCodeLimiter | undefined;
      visitor: string | null;
      code: string;
      refuse: (retryAfterS: number) => Response;
    },
    answer: () => Promise<Response>,
  ): Promise<Response> {
    const before = waitOf(visitor);
    if (before > 0) return refuse(before);
    const response = await answer();
    const wait =
      response.status === 404 ? await countWrong(limiter, visitor, code) : waitOf(visitor);
    if (wait === 0) return response;
    await response.body?.cancel();
    return refuse(wait);
  }

  return {
    waitOf,
    countWrong,
    guard,
    clear: (): void => {
      held.clear();
      counted.clear();
    },
  };
}

/**
 * A product api's `GET /api/share/:code` within the limit (each product's docs/specs/015-api/api.md "Rate limiting").
 * Any other request under `/api/share` is answered as it is. The key is the visitor's network, or the API token for a
 * token's call with no address (an MCP server's, over its service binding), which would otherwise share one bucket
 * with every other.
 */
export function createShareCodeDoor(json: (body: unknown, init: ResponseInit) => Response) {
  const guesses = createShareCodeGuesses();
  const refuse = (retryAfterS: number) =>
    json(
      { error: 'rate_limited' },
      { status: 429, headers: { 'Retry-After': String(retryAfterS) } },
    );

  return async function shareCodeDoor(
    ask: {
      request: Request;
      segments: readonly string[];
      limiter: ShareCodeLimiter | undefined;
      tokenId?: string | null;
    },
    answer: () => Promise<Response>,
  ): Promise<Response> {
    const { request, segments, limiter, tokenId } = ask;
    const code = segments[2];
    if (request.method !== 'GET' || segments.length !== 3 || !code) return answer();
    // A call with no address and no token names no one: not counted here, so it can't use up a bucket every such call
    // shares. The index counts it against whoever it can name.
    const network = request.headers.has('CF-Connecting-IP')
      ? clientRateKey(request)
      : tokenId
        ? callerRateKey(request, tokenId)
        : null;
    const response = await guesses.guard(
      { limiter, visitor: network && `share-code:${network}`, code, refuse },
      answer,
    );
    // The index's own refusal, passed on by the route without its wait.
    if (response.status !== 429 || response.headers.has('Retry-After')) return response;
    await response.body?.cancel();
    return refuse(SHARE_CODE_WINDOW_S);
  };
}

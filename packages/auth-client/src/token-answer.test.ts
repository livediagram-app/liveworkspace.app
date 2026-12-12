import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  askAgainNow,
  askToken,
  askTokenUntilKnown,
  browserWake,
  retryDelay,
  TOKEN_RETRY_CAP_MS,
  TOKEN_TIMEOUT_MS,
  unknownReasonOf,
  type TokenAnswer,
  type Wake,
} from './token-answer';
import { TOKEN_REQUEST_TIMEOUT_MS } from './oauth';

// liveworkspace/docs/specs/003-accounts/accounts.md "An answer that never came".

const respond = (status: number, body: unknown) =>
  vi.fn(
    async () => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status }),
  );

afterEach(() => vi.useRealTimers());

describe('askToken', () => {
  it('reads a signed-in answer, with the token age when the api gives one', async () => {
    const fetch = respond(200, {
      signedIn: true,
      accessToken: 'at',
      expiresAt: 5,
      user: { id: 'user_1' },
      tokenAgeMs: 30,
    });
    expect(await askToken('/api', { fetch })).toEqual({
      kind: 'signed-in',
      session: { accessToken: 'at', expiresAt: 5, user: { id: 'user_1' }, tokenAgeMs: 30 },
    });
    expect(fetch).toHaveBeenCalledWith(
      '/api/auth/token',
      expect.objectContaining({ method: 'POST', credentials: 'same-origin' }),
    );
    const noAge = respond(200, { signedIn: true, accessToken: 'at', user: { id: 'user_1' } });
    expect(await askToken('/api', { fetch: noAge })).toEqual({
      kind: 'signed-in',
      session: { accessToken: 'at', expiresAt: 0, user: { id: 'user_1' } },
    });
  });

  it("asks with the page's own fetch by default", async () => {
    const fetch = respond(401, { signedIn: false });
    vi.stubGlobal('fetch', fetch);
    try {
      expect(await askToken('/api')).toEqual({ kind: 'signed-out' });
      expect(fetch).toHaveBeenCalledOnce();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("is signed out only on the api's own word", async () => {
    expect(await askToken('/api', { fetch: respond(401, { signedIn: false }) })).toEqual({
      kind: 'signed-out',
    });
    expect(await askToken('/api', { fetch: respond(200, { signedIn: false }) })).toEqual({
      kind: 'signed-out',
    });
  });

  it.each([
    ['a 5xx', respond(503, { signedIn: false }), 'status 503'],
    ['a 401 that is not the answer', respond(401, 'Unauthorized'), 'status 401'],
    ['a signed-in answer with no token', respond(200, { signedIn: true }), 'status 200'],
    ['a 429', respond(429, {}), 'status 429'],
  ])('reads %s as unknown', async (_what, fetch, reason) => {
    expect(await askToken('/api', { fetch })).toEqual({ kind: 'unknown', reason });
  });

  it('reads a failed request as unknown', async () => {
    const fetch = vi.fn(async () => {
      throw new TypeError('Failed to fetch');
    });
    expect(await askToken('/api', { fetch })).toEqual({ kind: 'unknown', reason: 'TypeError' });
    const odd = vi.fn(async () => {
      throw 'odd';
    });
    expect(await askToken('/api', { fetch: odd })).toEqual({ kind: 'unknown', reason: 'error' });
  });

  // The Thomas HQ open: the api's refresh stalled upstream and the token request never answered.
  it('gives up on a request that never answers, as unknown', async () => {
    vi.useFakeTimers();
    const fetch = vi.fn(
      (_url: string, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () =>
            reject(new DOMException('aborted', 'AbortError')),
          );
        }),
    );
    const answer = askToken('/api', {
      fetch: fetch as unknown as typeof globalThis.fetch,
      timeoutMs: 50,
    });
    await vi.advanceTimersByTimeAsync(50);
    expect(await answer).toEqual({ kind: 'unknown', reason: 'timeout' });
  });
});

describe('askTokenUntilKnown', () => {
  it('asks again while the answer is unknown, waiting longer each time up to the last wait', async () => {
    const answers: TokenAnswer<string>[] = [
      { kind: 'unknown', reason: 'timeout' },
      { kind: 'unknown', reason: 'status 503' },
      { kind: 'unknown', reason: 'timeout' },
      { kind: 'signed-in', session: 's' },
    ];
    const waits: number[] = [];
    const onUnknown = vi.fn();
    const answer = await askTokenUntilKnown(async () => answers.shift()!, {
      delays: [10, 20],
      random: () => 1,
      wait: async (ms) => {
        waits.push(ms);
      },
      wake: () => () => {},
      onUnknown,
    });
    expect(answer).toEqual({ kind: 'signed-in', session: 's' });
    expect(waits).toEqual([10, 20, 20]);
    expect(onUnknown).toHaveBeenNthCalledWith(2, 'status 503', 1);
  });

  it('settles on signed out at once, and waits with its own timer by default', async () => {
    expect(await askTokenUntilKnown(async () => ({ kind: 'signed-out' }))).toEqual({
      kind: 'signed-out',
    });
    vi.useFakeTimers();
    let n = 0;
    const answer = askTokenUntilKnown<string>(async () =>
      n++ === 0 ? { kind: 'unknown', reason: 'timeout' } : { kind: 'signed-out' },
    );
    await vi.advanceTimersByTimeAsync(1_000);
    expect(await answer).toEqual({ kind: 'signed-out' });
  });
});

// Work Tracker 1750: an iPhone tab stuck on "Opening your plan" with "Can't reach your account" for minutes while the
// api answered. The loop now spreads its waits, never past 15 s, and asks again the moment the page comes back.
describe('the waits between asks', () => {
  it("stays above the api's own limit on its accounts call, so the api's 503 comes first", () => {
    expect(TOKEN_TIMEOUT_MS).toBeGreaterThan(TOKEN_REQUEST_TIMEOUT_MS);
  });

  it('draws each wait between half and all of its step, and never past the cap', () => {
    expect(retryDelay(0, undefined, () => 1)).toBe(1_000);
    expect(retryDelay(0, undefined, () => 0)).toBe(500);
    expect(retryDelay(3, undefined, () => 0.5)).toBe(6_000);
    for (let attempt = 0; attempt < 50; attempt++) {
      for (const r of [0, 0.25, 0.999, 1]) {
        const ms = retryDelay(attempt, undefined, () => r);
        expect(ms).toBeLessThanOrEqual(TOKEN_RETRY_CAP_MS);
        expect(ms).toBeGreaterThanOrEqual(500);
      }
    }
    // A step past the cap, or a random out of range, still never waits longer than the cap.
    expect(retryDelay(0, [60_000], () => 1)).toBe(TOKEN_RETRY_CAP_MS);
    expect(retryDelay(0, [10_000], () => 7)).toBe(10_000);
    expect(retryDelay(0, [10_000], () => -1)).toBe(5_000);
  });

  it('keeps the backoff capped however long the answer stays unknown, with its own jitter by default', async () => {
    const waits: number[] = [];
    let n = 0;
    const answer = await askTokenUntilKnown<string>(
      async () =>
        n++ < 40 ? { kind: 'unknown', reason: 'timeout' } : { kind: 'signed-in', session: 's' },
      {
        wait: async (ms) => void waits.push(ms),
        wake: () => () => {},
      },
    );
    expect(answer.kind).toBe('signed-in');
    expect(waits).toHaveLength(40);
    expect(Math.max(...waits)).toBeLessThanOrEqual(TOKEN_RETRY_CAP_MS);
    expect(waits.slice(4).every((ms) => ms >= TOKEN_RETRY_CAP_MS / 2)).toBe(true);
  });

  it('reads why an answer was unknown', () => {
    expect(unknownReasonOf('timeout')).toBe('timeout');
    expect(unknownReasonOf('status 503')).toBe('server');
    expect(unknownReasonOf('status 200')).toBe('server');
    expect(unknownReasonOf('TypeError')).toBe('network');
    expect(unknownReasonOf('error')).toBe('network');
  });
});

describe('asking again at once', () => {
  // A hand-driven wake, as the page's events would fire it.
  function manualWake() {
    let fire: (() => void) | null = null;
    let subscribed = 0;
    const wake: Wake = (onWake) => {
      subscribed += 1;
      fire = onWake;
      return () => {
        fire = null;
      };
    };
    return {
      wake,
      fire: () => fire?.(),
      listening: () => fire !== null,
      subscribed: () => subscribed,
    };
  }

  it('ends a wait the moment the page wakes, and asks again', async () => {
    const w = manualWake();
    let n = 0;
    const ask = vi.fn(async () =>
      n++ === 0
        ? ({ kind: 'unknown', reason: 'TypeError' } as const)
        : ({ kind: 'signed-in', session: 's' } as const),
    );
    const answer = askTokenUntilKnown(ask, {
      wait: () => new Promise<void>(() => {}),
      wake: w.wake,
    });
    await vi.waitFor(() => expect(ask).toHaveBeenCalledTimes(1));
    w.fire();
    expect(await answer).toEqual({ kind: 'signed-in', session: 's' });
    expect(ask).toHaveBeenCalledTimes(2);
    // Subscribed once for the whole run, and let go when it ended.
    expect(w.subscribed()).toBe(1);
    expect(w.listening()).toBe(false);
  });

  it('never cuts an ask short, but follows it with no wait when a wake came while it was out', async () => {
    const w = manualWake();
    let release: (a: TokenAnswer<string>) => void = () => {};
    const waits: number[] = [];
    let n = 0;
    const ask = vi.fn(() => {
      n += 1;
      if (n === 1) return new Promise<TokenAnswer<string>>((r) => (release = r));
      return Promise.resolve<TokenAnswer<string>>({ kind: 'signed-in', session: 's' });
    });
    const answer = askTokenUntilKnown(ask, {
      wait: async (ms) => void waits.push(ms),
      wake: w.wake,
    });
    await vi.waitFor(() => expect(ask).toHaveBeenCalledTimes(1));
    w.fire();
    // The ask in flight is left to answer: its refresh may have rotated the refresh token.
    await Promise.resolve();
    expect(ask).toHaveBeenCalledTimes(1);
    release({ kind: 'unknown', reason: 'timeout' });
    expect(await answer).toEqual({ kind: 'signed-in', session: 's' });
    expect(waits).toEqual([]);
  });

  it('recovers from an ask that hangs past its timeout, then answers', async () => {
    vi.useFakeTimers();
    let n = 0;
    const fetch = vi.fn((_url: string, init?: RequestInit) => {
      n += 1;
      if (n === 1)
        return new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () =>
            reject(new DOMException('aborted', 'AbortError')),
          );
        });
      return Promise.resolve(
        new Response(JSON.stringify({ signedIn: true, accessToken: 'at', user: { id: 'u' } })),
      );
    });
    const onUnknown = vi.fn();
    const answer = askTokenUntilKnown(
      () => askToken('/api', { fetch: fetch as unknown as typeof globalThis.fetch }),
      { onUnknown, random: () => 1, wake: () => () => {} },
    );
    await vi.advanceTimersByTimeAsync(TOKEN_TIMEOUT_MS);
    expect(onUnknown).toHaveBeenCalledWith('timeout', 0);
    await vi.advanceTimersByTimeAsync(1_000);
    expect((await answer).kind).toBe('signed-in');
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('askAgainNow reaches a running loop through the default wake, and says when none is', async () => {
    expect(askAgainNow()).toBe(false);
    let n = 0;
    const ask = vi.fn(async () =>
      n++ === 0
        ? ({ kind: 'unknown', reason: 'status 503' } as const)
        : ({ kind: 'signed-out' } as const),
    );
    const answer = askTokenUntilKnown(ask, { wait: () => new Promise<void>(() => {}) });
    await vi.waitFor(() => expect(ask).toHaveBeenCalledTimes(1));
    expect(askAgainNow()).toBe(true);
    expect(await answer).toEqual({ kind: 'signed-out' });
    expect(askAgainNow()).toBe(false);
  });
});

describe('browserWake', () => {
  function fakeWindow() {
    const target = new EventTarget();
    const doc = Object.assign(new EventTarget(), {
      visibilityState: 'visible' as DocumentVisibilityState,
    });
    const win = Object.assign(target, { document: doc });
    return { win, doc };
  }

  it('wakes when the page is shown again, restored from the back-forward cache, or back online', () => {
    const { win, doc } = fakeWindow();
    const onWake = vi.fn();
    const stop = browserWake(win as never)(onWake);
    doc.visibilityState = 'hidden';
    doc.dispatchEvent(new Event('visibilitychange'));
    expect(onWake).not.toHaveBeenCalled();
    doc.visibilityState = 'visible';
    doc.dispatchEvent(new Event('visibilitychange'));
    expect(onWake).toHaveBeenCalledTimes(1);
    // An ordinary first show is no restore.
    win.dispatchEvent(Object.assign(new Event('pageshow'), { persisted: false }));
    expect(onWake).toHaveBeenCalledTimes(1);
    win.dispatchEvent(Object.assign(new Event('pageshow'), { persisted: true }));
    expect(onWake).toHaveBeenCalledTimes(2);
    win.dispatchEvent(new Event('online'));
    expect(onWake).toHaveBeenCalledTimes(3);
    expect(askAgainNow()).toBe(true);
    expect(onWake).toHaveBeenCalledTimes(4);
    stop();
    doc.dispatchEvent(new Event('visibilitychange'));
    win.dispatchEvent(new Event('online'));
    expect(askAgainNow()).toBe(false);
    expect(onWake).toHaveBeenCalledTimes(4);
  });

  it('without a window, wakes only when asked', () => {
    const onWake = vi.fn();
    const stop = browserWake(null)(onWake);
    expect(askAgainNow()).toBe(true);
    expect(onWake).toHaveBeenCalledOnce();
    stop();
    expect(askAgainNow()).toBe(false);
  });
});

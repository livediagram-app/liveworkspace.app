// @vitest-environment jsdom
// Sending (feedback.md "Sending"): the request, and each answer's outcome.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { feedbackBase, outcomeOf, sendFeedback, sendTimeoutMs } from './send';

const INPUT = { app: 'livediagram', feeling: 'Okay', url: 'https://x.test/' } as const;

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('sendFeedback', () => {
  it('posts JSON with the token when there is one', async () => {
    const fetchMock = vi.fn(async () => new Response('{}', { status: 201 }));
    vi.stubGlobal('fetch', fetchMock);
    expect(await sendFeedback('https://c.test/api/community', INPUT, 'tok')).toBe('sent');
    const [url, init] = fetchMock.mock.calls[0]! as unknown as [string, RequestInit];
    expect(url).toBe('https://c.test/api/community/feedback');
    expect(init.headers).toEqual({
      'Content-Type': 'application/json',
      Authorization: 'Bearer tok',
    });
    expect(JSON.parse(init.body as string)).toEqual(INPUT);
    await sendFeedback('https://c.test', INPUT, null);
    expect((fetchMock.mock.calls[1]! as unknown as [string, RequestInit])[1].headers).toEqual({
      'Content-Type': 'application/json',
    });
  });

  it('fails when the service cannot be reached', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Promise.reject(new Error('offline'))),
    );
    expect(await sendFeedback('https://c.test', INPUT, null)).toBe('failed');
  });
});

describe('a send that stalls', () => {
  // A connection that never answers, ended as a browser ends an aborted request.
  const stall = () =>
    vi.stubGlobal(
      'fetch',
      vi.fn(
        (_url: string, init: RequestInit) =>
          new Promise((_resolve, reject) =>
            init.signal?.addEventListener('abort', () => reject(new Error('aborted'))),
          ),
      ),
    );

  it('ends by itself, saying it timed out, and leaves no timer behind', async () => {
    vi.useFakeTimers();
    stall();
    const ended = vi.fn();
    void sendFeedback('https://c.test', INPUT, null).then(ended);
    await vi.advanceTimersByTimeAsync(29_000);
    expect(ended).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(2_000);
    expect(ended).toHaveBeenCalledWith('timed_out');
    expect(vi.getTimerCount()).toBe(0);
  });

  it('gives a capture the time a slow line needs to carry it', async () => {
    expect(sendTimeoutMs(0)).toBe(30_000);
    expect(sendTimeoutMs(2_000_000)).toBe(80_000);
    vi.useFakeTimers();
    stall();
    const ended = vi.fn();
    const screenshot = { type: 'image/webp', data: 'A'.repeat(2_000_000) } as const;
    void sendFeedback('https://c.test', { ...INPUT, screenshot }, null).then(ended);
    await vi.advanceTimersByTimeAsync(79_000);
    expect(ended).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(2_000);
    expect(ended).toHaveBeenCalledWith('timed_out');
  });
});

describe('outcomeOf', () => {
  it.each([
    [201, 'sent'],
    [429, 'rate_limited'],
    [503, 'unavailable'],
    [413, 'too_large'],
    [400, 'failed'],
    [502, 'failed'],
  ])('%i is %s', (status, outcome) => {
    expect(outcomeOf(status)).toBe(outcome);
  });
});

describe('feedbackBase', () => {
  it("is the build's, else liveworkspace.app's as seen from this page", () => {
    expect(feedbackBase('https://named.test/api/community')).toBe(
      'https://named.test/api/community',
    );
    expect(feedbackBase('')).toMatch(/\/api\/community$/);
  });
});

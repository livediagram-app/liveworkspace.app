// @vitest-environment jsdom
// Sending (feedback.md "Sending"): the request, and each answer's outcome.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { feedbackBase, outcomeOf, sendFeedback } from './send';

const INPUT = { app: 'livediagram', feeling: 'Okay', url: 'https://x.test/' } as const;

afterEach(() => {
  vi.unstubAllGlobals();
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

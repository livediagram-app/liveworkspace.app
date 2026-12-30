// Wrong share codes, 10 a minute per visitor's network (liveworkspace/docs/specs/004-index/one-explorer-contracts.md
// "Sharing and access"): what counts, who is held and for how long, and a product api's door (its 015-api/api.md).
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createShareCodeDoor,
  createShareCodeGuesses,
  SHARE_CODE_WINDOW_S,
} from './share-code-guesses';

// Cloudflare's limiter as it counts: `allow` calls a key, then refusals.
function limiter(allow = 10) {
  const counts = new Map<string, number>();
  return {
    counts,
    limit: async ({ key }: { key: string }) => {
      const n = (counts.get(key) ?? 0) + 1;
      counts.set(key, n);
      return { success: n <= allow };
    },
  };
}

afterEach(() => {
  vi.useRealTimers();
});

describe('counting wrong codes', () => {
  it('lets the 10th wrong code by and holds the visitor on the 11th, for the minute', async () => {
    const guesses = createShareCodeGuesses();
    const limit = limiter();
    for (let i = 1; i <= 10; i++)
      expect(await guesses.countWrong(limit, 'v', `CODE${i}`, 1_000)).toBe(0);
    expect(await guesses.countWrong(limit, 'v', 'CODE11', 1_000)).toBe(SHARE_CODE_WINDOW_S);
    expect(guesses.waitOf('v', 1_000)).toBe(60);
    expect(guesses.waitOf('v', 31_500)).toBe(30);
    expect(guesses.waitOf('v', 61_000)).toBe(0);
    expect(guesses.waitOf('someone else', 1_000)).toBe(0);
  });

  it('counts one wrong code once a minute, however often and in whatever case it is asked', async () => {
    const guesses = createShareCodeGuesses();
    const limit = limiter();
    for (let i = 0; i < 30; i++)
      expect(await guesses.countWrong(limit, 'v', i % 2 ? 'dead' : 'DEAD', 1_000)).toBe(0);
    expect(limit.counts.get('v')).toBe(1);
    await guesses.countWrong(limit, 'v', 'DEAD', 61_001);
    expect(limit.counts.get('v')).toBe(2);
  });

  it('counts no one without a limiter or a visitor, and forgets the oldest past its cap', async () => {
    const guesses = createShareCodeGuesses(2);
    const none = limiter(0);
    expect(await guesses.countWrong(undefined, 'v', 'A')).toBe(0);
    expect(await guesses.countWrong(none, null, 'A')).toBe(0);
    expect(none.counts.size).toBe(0);
    for (const v of ['a', 'b', 'c']) await guesses.countWrong(none, v, 'A', 1_000);
    expect(['a', 'b', 'c'].map((v) => guesses.waitOf(v, 1_000))).toEqual([0, 60, 60]);
    guesses.clear();
    expect(guesses.waitOf('c', 1_000)).toBe(0);
  });

  it('refuses an answer already on its way when the visitor is held meanwhile', async () => {
    const guesses = createShareCodeGuesses();
    const none = limiter(0);
    const guard = (code: string, answer: () => Promise<Response>) =>
      guesses.guard(
        { limiter: none, visitor: 'v', code, refuse: (s) => new Response(`${s}`, { status: 429 }) },
        answer,
      );
    const res = await guard('REAL', async () => {
      await guard('WRONG', async () => new Response(null, { status: 404 }));
      return new Response('opened');
    });
    expect(res.status).toBe(429);
  });
});

describe("a product api's door", () => {
  const json = (body: unknown, init: ResponseInit) => Response.json(body, init);
  function door(opts: { tokenId?: string | null } = {}) {
    const limit = limiter();
    const enter = createShareCodeDoor(json);
    const answer = vi.fn(async (code: string) =>
      code.startsWith('REAL') ? Response.json({ ok: true }) : new Response('{}', { status: 404 }),
    );
    const open = (code: string, ip: string | null = '203.0.113.7', init: RequestInit = {}) => {
      const request = new Request(`https://app.test/api/share/${code}`, {
        ...init,
        headers: ip ? { 'CF-Connecting-IP': ip } : {},
      });
      const segments = ['api', 'share', ...code.split('/')];
      return enter({ request, segments, limiter: limit, tokenId: opts.tokenId }, () =>
        answer(code),
      );
    };
    return { limit, answer, open };
  }

  it('answers the 11th wrong code, and then a real one, 429 with Retry-After, before it is looked up', async () => {
    const { open, answer, limit } = door();
    for (let i = 1; i <= 10; i++) expect((await open(`WRONG${i}`)).status).toBe(404);
    const over = await open('WRONG11');
    const real = await open('REAL');
    for (const res of [over, real]) {
      expect(res.status).toBe(429);
      expect(res.headers.get('Retry-After')).toBe('60');
      expect(await res.json()).toEqual({ error: 'rate_limited' });
    }
    expect(answer).toHaveBeenCalledTimes(11);
    expect([...limit.counts.keys()]).toEqual(['share-code:203.0.113.7']);
    // Another network is unaffected.
    expect((await open('REAL', '198.51.100.1')).status).toBe(200);
  });

  it('never counts a code that opens: twenty people on one network open the same link', async () => {
    const { open, limit } = door();
    for (let i = 0; i < 20; i++) expect((await open('REAL')).status).toBe(200);
    expect(limit.counts.size).toBe(0);
  });

  it("keys a token's call with no address on the token, and counts no one for a call that names neither", async () => {
    const token = door({ tokenId: 'tok-1' });
    await token.open('WRONG', null);
    expect([...token.limit.counts.keys()]).toEqual(['share-code:token:tok-1']);
    const nobody = door();
    await nobody.open('WRONG', null);
    expect(nobody.limit.counts.size).toBe(0);
  });

  it('leaves every other request under /api/share alone', async () => {
    const { open, limit } = door();
    await open('WRONG', '203.0.113.7', { method: 'DELETE' });
    await open('WRONG/extend');
    expect(limit.counts.size).toBe(0);
  });

  it("gives the index's own refusal its wait, and keeps one that has it", async () => {
    const enter = createShareCodeDoor(json);
    const pass = (headers: Record<string, string>) =>
      enter(
        {
          request: new Request('https://app.test/api/share/CODE'),
          segments: ['api', 'share', 'CODE'],
          limiter: undefined,
        },
        async () => Response.json({ error: 'rate_limited' }, { status: 429, headers }),
      );
    expect((await pass({})).headers.get('Retry-After')).toBe('60');
    expect((await pass({ 'Retry-After': '12' })).headers.get('Retry-After')).toBe('12');
  });
});

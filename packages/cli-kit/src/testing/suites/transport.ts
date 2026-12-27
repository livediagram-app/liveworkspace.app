// Every product CLI's transport tests, run by its transport.test.ts with its own bindings (facts.ts).
import { describe, expect, it, vi } from 'vitest';
import type { Route } from '../fake-io';
import type { FakeIo } from '../fake-io';
import type { CliSuiteFacts } from './facts';

export function describeTransport<Io extends FakeIo>(
  f: Pick<CliSuiteFacts<Io>, 'product' | 'item' | 'fakeIo' | 'transport'>,
): void {
  const product = f.product.name;
  const { fakeIo, transport } = f;
  const items = `/${f.item}s`;

  // A long-running command (`sync --watch`, `watch`) outlives a fresh `auth login`, which revokes the token it started with.
  // The transport re-reads the stored credential when the api refuses the token it holds, and retries once.

  const API = `https://www.${product}.app/api`;
  const bearer = (request: Request) => request.headers.get('Authorization');

  // Accepts only `lwt_new`; answers 401 to anything else.
  const host: Route = (request) =>
    bearer(request) === 'Bearer lwt_new'
      ? Response.json({ ok: true, body: request.method === 'POST' ? 'sent' : null })
      : Response.json({ error: 'invalid_token' }, { status: 401 });

  describe('transport', () => {
    it('retries once with a refreshed credential after a 401, body intact', async () => {
      const io = fakeIo({ routes: [host] });
      const logs: string[] = [];
      const api = transport(io, API, (l) => void logs.push(l)).forCredential(
        'lwt_old',
        async () => 'lwt_new',
      );

      const answer = await api.json(items, { method: 'POST', body: '{"a":1}' });

      expect(answer).toEqual({ ok: true, body: 'sent' });
      expect(io.requests.map(bearer)).toEqual(['Bearer lwt_old', 'Bearer lwt_new']);
      expect(await io.requests[1]!.text()).toBe('{"a":1}');
      expect(logs).toContain('credential refreshed');
      await api.json(items);
      expect(io.requests.map(bearer).at(-1)).toBe('Bearer lwt_new');
    });

    it('answers the 401 when the stored credential has not changed, or cannot be refreshed', async () => {
      const io = fakeIo({ routes: [host] });
      const same = transport(io, API, () => {}).forCredential('lwt_old', async () => 'lwt_old');
      const none = transport(io, API, () => {}).forCredential('lwt_old', null);
      const gone = transport(io, API, () => {}).forCredential('lwt_old', async () => null);

      for (const api of [same, none, gone])
        await expect(api.json(items)).rejects.toMatchObject({ status: 401 });
      expect(io.requests).toHaveLength(3);
    });

    it('sends a rate-limited request again after the host’s Retry-After, body intact, then answers', async () => {
      let refused = 2;
      const busy: Route = (request) =>
        refused-- > 0
          ? Response.json(
              { error: 'rate_limited' },
              { status: 429, headers: refused === 1 ? { 'Retry-After': '7' } : {} },
            )
          : Response.json({ ok: true, body: request.method === 'POST' ? 'sent' : null });
      const io = fakeIo({ routes: [busy] });
      const api = transport(io, API, () => {}).forToken('lwt_new');

      expect(await api.json(items, { method: 'POST', body: '{"a":1}' })).toEqual({
        ok: true,
        body: 'sent',
      });
      expect(io.requests).toHaveLength(3);
      expect(await io.requests[2]!.text()).toBe('{"a":1}');
      // The first wait is the host's, the second the CLI's own.
      expect(io.slept).toEqual([7_000, 15_000]);
      expect(io.err()).toContain('rate limited by the host; trying again in 7 s');
    });

    it('times each attempt on its own, so a wait never aborts the next, and keeps the caller’s abort', async () => {
      let refused = 1;
      const io = fakeIo({
        routes: [
          () =>
            refused-- > 0
              ? Response.json({ error: 'rate_limited' }, { status: 429 })
              : Response.json({ ok: true }),
        ],
      });
      const caller = new AbortController();
      const api = transport(io, API, () => {}).forToken('lwt_new');
      expect(await api.json(items, { signal: caller.signal })).toEqual({ ok: true });
      expect(io.requests.map((r) => r.signal.aborted)).toEqual([false, false]);
      expect(io.requests[0]!.signal).not.toBe(io.requests[1]!.signal);
      caller.abort();
      expect(io.requests.every((r) => r.signal.aborted)).toBe(true);
    });

    it('gives an upload the time its size needs, up to two minutes, and says so when it ran out', async () => {
      const limits: number[] = [];
      const real = AbortSignal.timeout.bind(AbortSignal);
      const spy = vi.spyOn(AbortSignal, 'timeout').mockImplementation((ms) => {
        limits.push(ms);
        return real(0);
      });
      try {
        const io = fakeIo({
          routes: [
            (request) =>
              new Promise<Response>((_, reject) => {
                const stop = () => reject(request.signal.reason as Error);
                if (request.signal.aborted) stop();
                else request.signal.addEventListener('abort', stop);
              }),
          ],
        });
        const api = transport(io, API, () => {}).forCredential('lwt_new', async () => null);
        const send = (body?: BodyInit) =>
          api.json(items, { method: 'POST', ...(body ? { body } : {}) }).catch((e: unknown) => e);
        const MB = 1024 * 1024;

        expect(await send()).toMatchObject({ name: 'TimeoutError' });
        expect(await send('{"a":1}')).not.toHaveProperty('failure');
        expect(await send(new Uint8Array(5 * MB))).toMatchObject({
          name: 'TimeoutError',
          failure: {
            exit: 7,
            code: 'network',
            message: `the upload to www.${product}.app was too slow: 5.0 MB did not finish in 72 s`,
            hint: 'try again on a faster connection, or send a smaller file',
          },
        });
        await send('x'.repeat(2 * MB));
        await send(new Blob([new Uint8Array(40 * MB)]));

        expect(limits).toEqual([30_000, 30_001, 71_944, 46_778, 120_000]);
      } finally {
        spy.mockRestore();
      }
    });

    it('gives up on the rate limit after a few tries, and never retries a quota', async () => {
      const limited = fakeIo({
        routes: [() => Response.json({ error: 'rate_limited' }, { status: 429 })],
      });
      await expect(
        transport(limited, API, () => {})
          .forToken('lwt_new')
          .json(items),
      ).rejects.toMatchObject({
        status: 429,
      });
      expect(limited.requests).toHaveLength(4);
      expect(limited.slept).toEqual([5_000, 15_000, 30_000]);

      const quota = fakeIo({
        routes: [() => Response.json({ error: 'ai_quota' }, { status: 429 })],
      });
      await expect(
        transport(quota, API, () => {})
          .forToken('lwt_new')
          .json(items),
      ).rejects.toMatchObject({
        status: 429,
      });
      expect(quota.requests).toHaveLength(1);

      // A 429 that is not JSON is no rate limit the CLI knows: answered as it came.
      const bare = fakeIo({ routes: [() => new Response('busy', { status: 429 })] });
      await expect(
        transport(bare, API, () => {})
          .forToken('lwt_new')
          .json(items),
      ).rejects.toMatchObject({
        status: 429,
      });
      expect(bare.requests).toHaveLength(1);
    });

    it('retries every request refused in parallel, not only the first to refresh', async () => {
      const io = fakeIo({ routes: [host] });
      const api = transport(io, API, () => {}).forCredential('lwt_old', async () => 'lwt_new');

      const answers = await Promise.all([api.json(items), api.json(items)]);

      expect(answers).toEqual([
        { ok: true, body: null },
        { ok: true, body: null },
      ]);
      expect(io.requests.map(bearer)).toEqual([
        'Bearer lwt_old',
        'Bearer lwt_old',
        'Bearer lwt_new',
        'Bearer lwt_new',
      ]);
    });
  });
}

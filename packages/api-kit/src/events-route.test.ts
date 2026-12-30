import { afterEach, describe, expect, it, vi } from 'vitest';
import { TELEMETRY_BATCH_MAX } from '@liveworkspace/telemetry';
import { createEventsRoute } from './events-route';

type Event = { category: string; action: string; type?: string | null };
const reportServerEvents = vi.fn(async (_env: unknown, _events: readonly Event[]) => {});
const handleEvents = createEventsRoute<Record<string, unknown>, Event>({
  isValidEvent: (e): e is Event => (e as Event | null)?.category === 'Known',
  isServerEmittedEvent: (e) => e.action === 'Ours',
  reportServerEvents,
  noContent: () => new Response(null, { status: 204 }),
  notFound: () => new Response(null, { status: 404 }),
});

const post = (
  body: string,
  opts: { method?: string; path?: string; host?: string; origin?: string; env?: object } = {},
) => {
  const url = new URL(opts.path ?? '/api/events', opts.host ?? 'https://api.test');
  return handleEvents({
    request: new Request(url, {
      method: opts.method ?? 'POST',
      ...(opts.method === 'GET' ? {} : { body }),
      headers: opts.origin ? { Origin: opts.origin } : {},
    }),
    env: { TELEMETRY_ENABLED: 'true', ...opts.env },
    url,
    segments: url.pathname.split('/').filter(Boolean),
  });
};
const batch = (...events: unknown[]) => JSON.stringify({ events });
const KNOWN = { category: 'Known', action: 'Used', type: 'One' };

afterEach(() => reportServerEvents.mockClear());

// Each product's suite (testing/events-suite.ts) covers its own vocabulary; here, the door.
describe('/api/events', () => {
  it('passes on what the vocabulary holds, without the pairs the worker counts, a missing type as null', async () => {
    const res = await post(
      batch(
        KNOWN,
        { category: 'Other', action: 'Used' },
        { category: 'Known', action: 'Ours' },
        { category: 'Known', action: 'Bare' },
      ),
    );
    expect(res.status).toBe(204);
    expect(reportServerEvents.mock.calls[0]![1]).toEqual([
      KNOWN,
      { category: 'Known', action: 'Bare', type: null },
    ]);
  });

  it('is only the one POST', async () => {
    expect((await post('', { method: 'GET' })).status).toBe(404);
    expect((await post(batch(KNOWN), { path: '/api/events/more' })).status).toBe(404);
    expect(reportServerEvents).not.toHaveBeenCalled();
  });

  it('reads no more than a batch', async () => {
    await post(batch(...Array.from({ length: TELEMETRY_BATCH_MAX + 5 }, () => KNOWN)));
    expect(reportServerEvents.mock.calls[0]![1]).toHaveLength(TELEMETRY_BATCH_MAX);
  });

  it('answers 204 and passes on nothing for a body that is no batch', async () => {
    for (const body of ['{', 'null', '{}', '{"events":1}'])
      expect((await post(body)).status, body).toBe(204);
    expect(reportServerEvents).not.toHaveBeenCalled();
  });

  it('drops entries that are no events', async () => {
    expect((await post(batch(null, 1, KNOWN))).status).toBe(204);
    expect(reportServerEvents.mock.calls[0]![1]).toEqual([KNOWN]);
  });

  it('drops a post from another site, and takes one from its own page or a local pair', async () => {
    await post(batch(KNOWN), { origin: 'https://elsewhere.example' });
    expect(reportServerEvents).not.toHaveBeenCalled();
    await post(batch(KNOWN), { origin: 'https://api.test' });
    await post(batch(KNOWN), { host: 'http://localhost:3106', origin: 'http://localhost:3102' });
    expect(reportServerEvents).toHaveBeenCalledTimes(2);
  });

  it('passes on nothing past the per-IP limit, or with telemetry off', async () => {
    const limit = vi.fn(async (_: { key: string }) => ({ success: false }));
    expect((await post(batch(KNOWN), { env: { EVENTS_RATE_LIMITER: { limit } } })).status).toBe(
      204,
    );
    expect(limit).toHaveBeenCalledTimes(1);
    expect((await post(batch(KNOWN), { env: { TELEMETRY_ENABLED: 'false' } })).status).toBe(204);
    expect(reportServerEvents).not.toHaveBeenCalled();
    limit.mockResolvedValue({ success: true });
    await post(batch(KNOWN), { env: { EVENTS_RATE_LIMITER: { limit } } });
    expect(reportServerEvents).toHaveBeenCalledTimes(1);
  });
});

// The panel's read (docs/specs/012-collaboration/reader-insights.md "Tiers"; blueprint RI7): no range asks for the
// plan's first, and a range the owner's plan no longer has (Work Tracker 1971: a downgrade while the panel was open)
// is read again as the plan's first rather than failing. Any other refusal fails as before.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiReaderInsights } from './reader-insights';

const WHO = { ownerId: 'u0', shareCode: null };
const ANSWER = { on: true, longer: false, range: '7d' };
const REFUSAL = { error: 'range_needs_pro', message: 'no', limit: 'readerInsights' };

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const urls = (spy: ReturnType<typeof vi.fn>) =>
  spy.mock.calls.map(([url]) => new URL(String(url), 'https://x.test').search);

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('apiReaderInsights', () => {
  it('asks for no range when none is chosen, and for the tab', async () => {
    const spy = vi.fn(async () => json(ANSWER));
    vi.stubGlobal('fetch', spy);
    expect(await apiReaderInsights(WHO, 'd1', null, 't1')).toEqual(ANSWER);
    expect(urls(spy)).toEqual(['?tab=t1']);
  });

  it('reads a refused range again as the plan’s first', async () => {
    const spy = vi
      .fn()
      .mockResolvedValueOnce(json(REFUSAL, 403))
      .mockResolvedValueOnce(json(ANSWER));
    vi.stubGlobal('fetch', spy);
    expect(await apiReaderInsights(WHO, 'd1', '30d', 't1')).toEqual(ANSWER);
    expect(urls(spy)).toEqual(['?range=30d&tab=t1', '?tab=t1']);
  });

  it('fails on any other refusal, without asking again', async () => {
    const spy = vi.fn(async () => json({ error: 'forbidden' }, 403));
    vi.stubGlobal('fetch', spy);
    await expect(apiReaderInsights(WHO, 'd1', '30d', null)).rejects.toThrow();
    expect(spy).toHaveBeenCalledOnce();
  });

  it('fails on a refusal with no body it can read', async () => {
    const spy = vi.fn(async () => new Response('nope', { status: 403 }));
    vi.stubGlobal('fetch', spy);
    await expect(apiReaderInsights(WHO, 'd1', 'all', null)).rejects.toThrow();
    expect(spy).toHaveBeenCalledOnce();
  });
});

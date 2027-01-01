import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Env } from '../types';
import { SiteCounts } from './entrypoint';

// docs/specs/040-publishing/blueprints/site-dashboard.md "Counting, step by step" 6.
const page = { day: '2026-12-31', page: '/', views: 1, visits: 1, from: {} };
afterEach(() => vi.restoreAllMocks());

it("hands each site's totals to its own room, one failing never costing another its own", async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const kept: unknown[] = [];
  const env = {
    SITE_ROOM: {
      idFromName: (n: string) => n,
      get: (n: string) => ({
        recordVisits: async (siteId: string, pages: unknown[]) => {
          if (n === 'bad') throw new Error('gone');
          kept.push([n, siteId, pages]);
        },
      }),
    },
  } as unknown as Env;
  await new SiteCounts({} as ExecutionContext, env).record([
    { siteId: 'bad', pages: [page] },
    { siteId: 's1', pages: [page] },
    { siteId: '../x', pages: [page] },
  ]);
  expect(kept).toEqual([['s1', 's1', [page]]]);
  expect(warn).toHaveBeenCalledWith('[visits] counts not kept', { sites: 1 });
});

describe('the public api', () => {
  it('has no door that takes a count', async () => {
    const { default: worker } = await import('../index');
    for (const path of ['/api/site-visits', '/api/visits', '/api/sites/s1/publish/visits']) {
      const res = await worker.fetch(
        new Request(`https://www.livesites.app${path}`, { method: 'POST', body: '[]' }),
        {} as Env,
        { waitUntil() {}, passThroughOnException() {} } as unknown as ExecutionContext,
      );
      expect(res.status).toBeGreaterThanOrEqual(400);
    }
  });
});

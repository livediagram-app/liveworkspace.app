// The telemetry relay (each product's docs/specs/017-telemetry/telemetry.md "The relay"), over the product's own
// vocabulary: the suite every product's api runs. Everything here answers 204 whatever happens (telemetry must never
// surface an error to the caller), so the assertions are about what was passed on to the liveworkspace service.
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';

export function describeEventsRoute<Ctx>(f: {
  handleEvents: (ctx: Ctx) => Promise<Response>;
  /** The product's `server-telemetry` send, mocked in its test file. */
  reportServerEvents: Mock;
  makeTestRouteContext(method: string, path: string, opts: Record<string, unknown>): Ctx;
  /** Its editor's page path, its own load timing, one of its MCP tools, the category a Joined event files under, and an
   *  app whose pages report Web Vitals. */
  page: string;
  loadMetric: string;
  mcpTool: string;
  joined: string;
  webVitalApp: string;
}): void {
  const { page } = f;
  const EVENT = { category: 'Mcp', action: 'Used', type: f.mcpTool };

  const makeCtx = (
    opts: { env?: Record<string, unknown>; headers?: Record<string, string> } = {},
  ) =>
    f.makeTestRouteContext('POST', '/api/events', {
      body: { events: [EVENT] },
      headers: opts.headers,
      env: { TELEMETRY_ENABLED: 'true', ...opts.env },
    });

  const limiter = (success: boolean) => {
    const limit = vi.fn(() => Promise.resolve({ success }));
    return { binding: { limit }, limit };
  };

  beforeEach(() => f.reportServerEvents.mockReset());

  describe('handleEvents rate limiting', () => {
    it('drops a batch when the per-IP limiter refuses', async () => {
      const { binding, limit } = limiter(false);
      const res = await f.handleEvents(makeCtx({ env: { EVENTS_RATE_LIMITER: binding } }));
      expect(res.status).toBe(204);
      expect(limit).toHaveBeenCalledTimes(1);
      expect(f.reportServerEvents).not.toHaveBeenCalled();
    });

    it('still ingests normally when the limiter allows', async () => {
      const { binding, limit } = limiter(true);
      await f.handleEvents(makeCtx({ env: { EVENTS_RATE_LIMITER: binding } }));
      expect(limit).toHaveBeenCalledTimes(1);
      expect(f.reportServerEvents).toHaveBeenCalledTimes(1);
    });

    it('ingests nothing at all when telemetry is off', async () => {
      await f.handleEvents(makeCtx({ env: { TELEMETRY_ENABLED: 'false' } }));
      expect(f.reportServerEvents).not.toHaveBeenCalled();
    });
  });

  describe('handleEvents page views (docs/specs/017-telemetry/page-view-telemetry.md)', () => {
    it('stores a normalised path and drops anything that is not one', async () => {
      const ctx = f.makeTestRouteContext('POST', '/api/events', {
        body: {
          events: [
            { category: 'Page', action: 'View', type: '/help/canvas/the-canvas' },
            { category: 'Page', action: 'View', type: page },
            // A raw URL with a query, an un-normalised id, the old id placeholder
            // and a bare token.
            { category: 'Page', action: 'View', type: '/join?token=abc' },
            { category: 'Page', action: 'View', type: '/Diagram/ABC' },
            { category: 'Page', action: 'View', type: `${page}/[id]` },
            { category: 'Page', action: 'View', type: 'help' },
          ],
        },
        env: { TELEMETRY_ENABLED: 'true' },
      });
      await f.handleEvents(ctx);
      expect(f.reportServerEvents).toHaveBeenCalledWith(expect.anything(), [
        { category: 'Page', action: 'View', type: '/help/canvas/the-canvas' },
        { category: 'Page', action: 'View', type: page },
      ]);
    });
  });

  describe('handleEvents timings (docs/specs/017-telemetry/timing-telemetry.md)', () => {
    it('stores a known metric and bucket, and drops anything else under Timing', async () => {
      const ctx = f.makeTestRouteContext('POST', '/api/events', {
        body: {
          events: [
            { category: 'Timing', action: 'Measured', type: `${f.loadMetric}.Under1000ms` },
            { category: 'Timing', action: 'Measured', type: `Lcp.${f.webVitalApp}.Over10000ms` },
            // A raw number, a bucket from another scale, an unknown metric, another action.
            { category: 'Timing', action: 'Measured', type: `${f.loadMetric}.812` },
            { category: 'Timing', action: 'Measured', type: 'Save.Under200ms' },
            { category: 'Timing', action: 'Measured', type: 'Secret.Under100ms' },
            { category: 'Timing', action: 'Used', type: 'Save.Under100ms' },
          ],
        },
        env: { TELEMETRY_ENABLED: 'true' },
      });
      await f.handleEvents(ctx);
      expect(f.reportServerEvents).toHaveBeenCalledWith(expect.anything(), [
        { category: 'Timing', action: 'Measured', type: `${f.loadMetric}.Under1000ms` },
        { category: 'Timing', action: 'Measured', type: `Lcp.${f.webVitalApp}.Over10000ms` },
      ]);
    });
  });

  describe('handleEvents server-emitted pairs (docs/specs/017-telemetry/telemetry.md)', () => {
    it('drops the pairs the worker counts itself, keeping the rest of the batch', async () => {
      // Session·SignedUp / SignedIn and Document·Joined moved server-side; an
      // old cached editor bundle still posting them must not double count.
      const ctx = f.makeTestRouteContext('POST', '/api/events', {
        body: {
          events: [
            { category: 'Session', action: 'SignedUp' },
            { category: 'Session', action: 'SignedIn' },
            { category: f.joined, action: 'Joined', type: 'Edit' },
            { category: 'Email', action: 'Sent', type: 'Welcome' },
            { category: 'Session', action: 'SignedOut' },
          ],
        },
        env: { TELEMETRY_ENABLED: 'true' },
      });
      await f.handleEvents(ctx);
      expect(f.reportServerEvents).toHaveBeenCalledWith(expect.anything(), [
        { category: 'Session', action: 'SignedOut', type: null },
      ]);
    });
  });

  describe('handleEvents with an odd body', () => {
    // The endpoint promises 204 whatever arrives; a JSON null used to 500.
    it('answers 204 to a JSON null body', async () => {
      const ctx = f.makeTestRouteContext('POST', '/api/events', {
        body: null,
        env: { TELEMETRY_ENABLED: 'true' },
      });
      expect((await f.handleEvents(ctx)).status).toBe(204);
      expect(f.reportServerEvents).not.toHaveBeenCalled();
    });
  });
}

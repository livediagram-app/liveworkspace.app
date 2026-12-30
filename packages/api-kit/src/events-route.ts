// /api/events: the relay for clients that can't reach the liveworkspace telemetry service themselves (each product's
// docs/specs/017-telemetry/telemetry.md "The relay").
//
// Telemetry is stored by the liveworkspace service (liveworkspace/docs/specs/008-telemetry/telemetry.md), which takes a
// batch only from one of the product's pages or from a Worker holding its key. The CLI is neither: it runs on
// somebody's machine and posts to its profile's api, so the api passes its anonymous counts on under its own key.
// Batched POST of { events }; no auth, no stored identity; only the closed vocabulary goes on. Off unless
// TELEMETRY_ENABLED. Always 204: telemetry must never surface an error to the caller.

import { TELEMETRY_BATCH_MAX } from '@liveworkspace/telemetry';
import { clientRateKey } from './client-ip';
import { isLocalhostPair } from './origin-check';

type EventsEnv = {
  TELEMETRY_ENABLED?: string;
  EVENTS_RATE_LIMITER?: { limit(o: { key: string }): Promise<{ success: boolean }> };
};
type WireEvent = { category: string; action: string; type?: string | null };

type EventsBinding<Env, Event extends WireEvent> = {
  /** The product's closed vocabulary, and the pairs its worker counts itself (its api-schema). */
  isValidEvent: (event: unknown) => event is Event;
  isServerEmittedEvent: (event: WireEvent) => boolean;
  /** Its own send (`server-telemetry`), which swallows a failure. */
  reportServerEvents: (
    env: Env,
    events: readonly { category: string; action: string; type: string | null }[],
  ) => Promise<void>;
  noContent: () => Response;
  notFound: () => Response;
};

export const createEventsRoute = <Env extends EventsEnv, Event extends WireEvent>(
  f: EventsBinding<Env, Event>,
) =>
  async function handleEvents(ctx: {
    request: Request;
    env: Env;
    url: URL;
    segments: string[];
  }): Promise<Response> {
    const { request, env, url, segments } = ctx;
    if (!(segments[1] === 'events' && segments.length === 2)) return f.notFound();
    if (request.method !== 'POST') return f.notFound();
    const noop = f.noContent();
    if (env.TELEMETRY_ENABLED !== 'true') return noop;
    // Abuse controls (each product's docs/specs/017-telemetry/telemetry.md). The endpoint is anonymous and
    // unauthenticated, so guard it WITHOUT identifying users:
    //   (1) Same origin only: drop a request whose Origin header is present and isn't this site. Stops casual
    //       cross-origin posting; spoofable by curl, which (2) then catches.
    //   (2) Per-IP rate limit keyed on CF-Connecting-IP (which the client can't forge, unlike X-Owner-Id). A SEPARATE
    //       limiter from the item write limiter, so it never touches real users; the IP is a transient key, never
    //       stored or passed on.
    // Both allow when unconfigured, so local dev and forks still work. Cloudflare's edge DDoS protection and an optional
    // WAF rule on /api/events sit in front of all this.
    const origin = request.headers.get('Origin');
    if (origin && origin !== url.origin && !isLocalhostPair(origin, url.origin)) return noop;
    if (env.EVENTS_RATE_LIMITER) {
      const { success } = await env.EVENTS_RATE_LIMITER.limit({ key: clientRateKey(request) });
      if (!success) return noop;
    }
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return noop;
    }
    // `?.`: a JSON `null` (or any non-object) body is still a no-op, never a 500.
    const raw = (body as { events?: unknown } | null)?.events;
    if (!Array.isArray(raw)) return noop;
    // Validate against the product's vocabulary and cap the batch, so one request can't bulk-insert: what it does not
    // hold is dropped, never passed on. So are the pairs the worker counts itself (Session·SignedUp and SignedIn, the
    // item's Joined, Email·Sent), so a stale editor bundle that still emits them can't double count.
    const valid = raw
      .filter(f.isValidEvent)
      .filter((e) => !f.isServerEmittedEvent(e))
      .slice(0, TELEMETRY_BATCH_MAX)
      .map((e) => ({ category: e.category, action: e.action, type: e.type ?? null }));
    // Swallows its own failure: the batch is lost either way, the 204 is not.
    await f.reportServerEvents(env, valid);
    return noop;
  };

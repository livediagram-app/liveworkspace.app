// GET /api/unfurl?url=<encoded>: server-side link "unfurl" for the link-card element (each product's
// docs/specs/009-elements/link-cards.md). The fetch, its SSRF guard and its bounds are unfurl.ts and unfurl-fetch.ts;
// this is the routing and the per-IP throttle. Always returns 200 with at least the resolved url (the card falls back
// to the bare URL on a miss).

import { clientRateKey } from './client-ip';
import { parsePublicHttpUrl } from './unfurl';
import { unfurl } from './unfurl-fetch';

type UnfurlBinding = {
  /** The product's name to the pages it reads: `<product>-unfurl/1.0 (+https://…)`. */
  userAgent: string;
  json: (body: unknown) => Response;
  badRequest: (reason: string) => Response;
  notFound: () => Response;
  rateLimited: () => Response;
};

type UnfurlContext = {
  request: Request;
  env: { UNFURL_RATE_LIMITER?: { limit(o: { key: string }): Promise<{ success: boolean }> } };
  url: URL;
  segments: string[];
};

export const createUnfurlRoute = (f: UnfurlBinding) =>
  async function handleUnfurl(ctx: UnfurlContext): Promise<Response> {
    const { request, env, url, segments } = ctx;
    if (segments.length !== 2 || request.method !== 'GET') return f.notFound();

    // Per-IP throttle: it's an unauthenticated outbound fetch, so bound abuse.
    if (env.UNFURL_RATE_LIMITER) {
      const ip = clientRateKey(request);
      if (!(await env.UNFURL_RATE_LIMITER.limit({ key: ip })).success) return f.rateLimited();
    }

    const target = url.searchParams.get('url');
    if (!target) return f.badRequest('missing url');
    const parsed = parsePublicHttpUrl(target);
    if (!parsed) return f.badRequest('invalid or disallowed url');

    const outcome = await unfurl(parsed, f.userAgent);
    if ('disallowed' in outcome) return f.badRequest('disallowed url');
    return f.json(outcome.result);
  };

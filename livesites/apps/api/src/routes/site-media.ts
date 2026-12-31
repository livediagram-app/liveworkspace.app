// GET /api/site-media?url=<encoded>: what a pasted link is, for Add a Video and Add an Embed
// (docs/specs/030-site/video-and-embeds.md "In the editor"). A person signed in or a guest, throttled as the unfurl is,
// as it reads an address someone typed. Nothing is stored.
import { badRequest, json, notFound, rateLimited } from '../responses';
import { lookUpMedia, type LookupOptions } from '../site-media/lookup';
import { requireOwner, type RouteContext } from './context';

export async function handleSiteMedia(
  ctx: RouteContext,
  options: LookupOptions = {},
): Promise<Response> {
  const { request, env, url, segments } = ctx;
  if (segments.length !== 2 || request.method !== 'GET') return notFound();
  const owner = requireOwner(ctx);
  if (owner instanceof Response) return owner;
  if (
    env.UNFURL_RATE_LIMITER &&
    !(await env.UNFURL_RATE_LIMITER.limit({ key: `site-media:${owner}` })).success
  )
    return rateLimited();
  const target = url.searchParams.get('url');
  if (!target) return badRequest('missing url');
  const out = await lookUpMedia(target, options);
  if ('found' in out)
    return json({ found: out.found }, { headers: { 'Cache-Control': 'no-store' } });
  return json({ error: out.error, message: out.message }, { status: out.status });
}

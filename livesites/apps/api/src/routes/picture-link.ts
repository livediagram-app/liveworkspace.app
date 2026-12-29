// GET /api/picture-link?url=<encoded>: a picture on another site, read for Remove Background
// (docs/specs/009-elements/images.md "A site's pictures", "Remove Background"). The editor cuts a picture out in the
// browser, and a picture from a link can't be read there (its site sends no CORS), so the api reads it for the
// person: signed in, throttled, and only through api-kit's SSRF-safe fetch (https on 443 to a public address, each
// redirect checked, a deadline and a byte cap). The answer is the picture's own bytes, judged by them alone (PNG,
// JPEG, WebP or GIF; never SVG), served as that type, never stored and never cached.

import { fetchPublicBytes, type PublicFetchOptions } from '@liveworkspace/api-kit/public-fetch';
import { MAX_IMAGE_BYTES, sniffImageType } from '@liveworkspace/media';
import { badRequest, CORS_HEADERS, json, notFound, rateLimited } from '../responses';
import { requireOwner, type RouteContext } from './context';

const USER_AGENT = 'livesites-picture/1.0 (+https://www.livesites.app)';

export async function handlePictureLink(
  ctx: RouteContext,
  fetchOptions: Partial<PublicFetchOptions> = {},
): Promise<Response> {
  const { request, env, url, segments } = ctx;
  if (segments.length !== 2 || request.method !== 'GET') return notFound();
  const owner = requireOwner(ctx);
  if (owner instanceof Response) return owner;

  // The unfurl's throttle, keyed by the person: an outbound fetch someone else chose.
  if (env.UNFURL_RATE_LIMITER) {
    if (!(await env.UNFURL_RATE_LIMITER.limit({ key: `picture-link:${owner}` })).success)
      return rateLimited();
  }

  const target = url.searchParams.get('url');
  if (!target) return badRequest('missing url');
  const got = await fetchPublicBytes(target, {
    maxBytes: MAX_IMAGE_BYTES,
    headers: {
      Accept: 'image/avif,image/webp,image/png,image/jpeg,image/gif;q=0.8',
      'User-Agent': USER_AGENT,
    },
    ...fetchOptions,
  });
  if (!got.ok) return json({ error: 'picture_unreadable', reason: got.reason }, { status: 422 });
  const type = sniffImageType(got.bytes);
  if (!type) return json({ error: 'picture_unreadable', reason: 'not_a_picture' }, { status: 422 });

  const headers = new Headers(CORS_HEADERS);
  headers.set('Content-Type', type);
  headers.set('Cache-Control', 'private, no-store');
  headers.set('X-Content-Type-Options', 'nosniff');
  return new Response(got.bytes, { headers });
}

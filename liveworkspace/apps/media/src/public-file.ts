// The media service's public files (liveworkspace/docs/specs/006-media/tours.md "The route", models.md "The route"): an
// object in the bucket whose name carries its version, answered with no key, cached for a year, whole or a range at a
// time. A tour's video and a model's weights are served this way.

import { notFound } from './http';
import { parseRange } from './walkthroughs';

export const IMMUTABLE_CACHE = 'public, max-age=31536000, immutable';

/** `GET` or `HEAD` of `key`: the whole object, or the range asked for; 404 when the bucket does not hold it. */
export async function servePublicFile(
  request: Request,
  bucket: R2Bucket,
  key: string,
  contentType: string,
): Promise<Response> {
  if (request.method !== 'GET' && request.method !== 'HEAD') return notFound();
  const head = await bucket.head(key);
  if (!head) return notFound();
  const size = head.size;
  const headers = new Headers({
    'Content-Type': contentType,
    'Accept-Ranges': 'bytes',
    ETag: head.httpEtag,
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': IMMUTABLE_CACHE,
  });
  // RFC 9110: a range ending past the file is clamped to its last byte; one starting past it is 416.
  const asked = parseRange(request.headers.get('Range'));
  if (asked && asked.offset >= size) {
    headers.set('Content-Range', `bytes */${size}`);
    return new Response(null, { status: 416, headers });
  }
  const range = asked
    ? { offset: asked.offset, length: Math.min(asked.length ?? size, size - asked.offset) }
    : null;
  if (request.method === 'HEAD') {
    headers.set('Content-Length', String(size));
    return new Response(null, { headers });
  }
  const object = await bucket.get(key, range ? { range } : {});
  if (!object) return notFound();
  if (range) {
    const { offset, length } = range;
    headers.set('Content-Range', `bytes ${offset}-${offset + length - 1}/${size}`);
    headers.set('Content-Length', String(length));
    return new Response(object.body, { status: 206, headers });
  }
  headers.set('Content-Length', String(size));
  return new Response(object.body, { headers });
}

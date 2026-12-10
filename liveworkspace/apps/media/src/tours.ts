// The apps' tours (liveworkspace/docs/specs/006-media/tours.md "The route"): `GET` and `HEAD /api/media/tours/<file>`,
// no key, the intro video each landing hero plays. A file's name carries its version, so the answer is cached for a
// year; a video element asks for it a range at a time, as a shared walkthrough's.

import { notFound } from './http';
import { parseRange } from './walkthroughs';

/** A tour's file name: lowercase words joined by hyphens, an `.mp4`. Never a path. */
export const TOUR_FILE = /^[a-z0-9]+(?:-[a-z0-9]+)*\.mp4$/;

export const tourKey = (file: string) => `tours/${file}`;

const CACHE = 'public, max-age=31536000, immutable';

export async function handleTour(
  request: Request,
  bucket: R2Bucket,
  file: string,
): Promise<Response> {
  if (request.method !== 'GET' && request.method !== 'HEAD') return notFound();
  if (!TOUR_FILE.test(file)) return notFound();
  const key = tourKey(file);
  const head = await bucket.head(key);
  if (!head) return notFound();
  const size = head.size;
  const headers = new Headers({
    'Content-Type': 'video/mp4',
    'Accept-Ranges': 'bytes',
    ETag: head.httpEtag,
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': CACHE,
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

// A site's background video (docs/specs/040-publishing/hosting.md "Videos"): its original from the site's media, never
// resized, answering a `Range` request with that part (`206`), as a browser asks for a video in parts and Safari
// plays none without. Immutable, like every `/_media/` file.

import { IMMUTABLE } from './serve';

export type ByteRange = { offset: number; length: number };

/** The one byte range a `Range` header asks of `size` bytes: null for none (the whole file), `bad` for one that
 *  can't be served (`416`). Several ranges are not served: a browser asks for one. */
export function byteRange(header: string | null, size: number): ByteRange | 'bad' | null {
  if (!header) return null;
  const m = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!m || (m[1] === '' && m[2] === '')) return 'bad';
  let start: number;
  let end: number;
  if (m[1] === '') {
    const suffix = Number(m[2]);
    if (suffix === 0) return 'bad';
    start = Math.max(0, size - suffix);
    end = size - 1;
  } else {
    start = Number(m[1]);
    end = m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1);
  }
  if (start >= size || start > end) return 'bad';
  return { offset: start, length: end - start + 1 };
}

/** A video's answer, whole or the part asked. Null when the site has no such file. */
export async function serveVideo(
  request: Request,
  bucket: R2Bucket,
  key: string,
  sha: string,
  contentType: string,
  security: Headers,
): Promise<Response | null> {
  const head = await bucket.head(key);
  if (!head) return null;
  const size = head.size;
  const etag = `"${sha.slice(0, 16)}-video"`;
  const headers = new Headers(security);
  headers.set('Content-Type', contentType);
  headers.set('Cache-Control', IMMUTABLE);
  headers.set('ETag', etag);
  headers.set('Accept-Ranges', 'bytes');
  if (request.headers.get('if-none-match')?.includes(etag))
    return new Response(null, { status: 304, headers });
  const range = byteRange(request.headers.get('range'), size);
  if (range === 'bad') {
    headers.set('Content-Range', `bytes */${size}`);
    return new Response(null, { status: 416, headers });
  }
  const head_ = request.method === 'HEAD';
  if (!range) {
    headers.set('Content-Length', String(size));
    const object = head_ ? null : await bucket.get(key);
    return new Response(object ? object.body : null, { status: 200, headers });
  }
  headers.set('Content-Range', `bytes ${range.offset}-${range.offset + range.length - 1}/${size}`);
  headers.set('Content-Length', String(range.length));
  const part = head_ ? null : await bucket.get(key, { range });
  return new Response(part ? part.body : null, { status: 206, headers });
}

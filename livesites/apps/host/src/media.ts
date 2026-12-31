// Pictures and fonts (docs/specs/040-publishing/hosting.md "Pictures", "Fonts"): a site's picture at the widths its
// pages name, resized and re-encoded by the Images binding when bound (AVIF or WebP by `Accept`, quality 80), else
// the original; the shared font files as they are. Both immutable and cached at the edge.

import { PICTURE_SHAPES, type PictureShape } from '@livesites/api-schema/publish';
import type { ImagesBinding } from './env';
import { answer, cacheKey, edgeCache, IMMUTABLE } from './serve';
import { serveVideo } from './video';

/** The widths a build names (site-build's PICTURE_WIDTHS); any other is a 404 so nobody can ask for arbitrary sizes. */
export const PICTURE_WIDTHS: readonly number[] = [480, 768, 1080, 1440, 1920];
export const PICTURE_QUALITY = 80;

/** The format to encode to for a request: AVIF, else WebP, else null (keep the original's). */
export function formatFor(accept: string | null, original: string): string | null {
  // An SVG or a GIF stays as it is: resizing would lose what it is.
  if (/svg|gif/.test(original)) return null;
  const a = accept ?? '';
  if (a.includes('image/avif')) return 'image/avif';
  if (a.includes('image/webp')) return 'image/webp';
  return null;
}

export async function serveMedia(
  request: Request,
  bucket: R2Bucket,
  images: ImagesBinding | undefined,
  siteId: string,
  sha: string,
  /** A width a build names, a shape (`icon`, `card`), or null for the original. */
  width: number | PictureShape | null,
  security: Headers,
  waitUntil: (p: Promise<unknown>) => void,
): Promise<Response | null> {
  const key = `sites/${siteId}/media/${sha}`;
  const head = await bucket.head(key);
  if (!head) return null;
  const original = head.httpMetadata?.contentType ?? 'application/octet-stream';
  // A background video is served whole or in the parts a browser asks for, never resized (video.ts).
  if (original.startsWith('video/'))
    return width === null
      ? serveVideo(request, bucket, key, sha, original, head.size, security)
      : null;
  const originalWidth = Number(head.customMetadata?.width) || null;
  const shape = typeof width === 'string' ? PICTURE_SHAPES[width] : null;
  if (typeof width === 'number' && !PICTURE_WIDTHS.includes(width) && width !== originalWidth)
    return null;
  // A shape has one format whoever asks: a browser's tab and every crawler read PNG and JPEG.
  const format =
    width === null || !images
      ? null
      : (shape?.format ?? formatFor(request.headers.get('accept'), original));
  const variant = format ? `${width}.${format.slice(6)}` : 'original';
  const cache = edgeCache();
  const ck = cacheKey(siteId, 'media', sha, variant);
  const hit = cache ? await cache.match(ck) : undefined;
  const vary = (r: Response) => {
    r.headers.set('Vary', 'Accept');
    return r;
  };
  if (hit) {
    return vary(
      answer(
        request,
        hit.body,
        {
          path: `_media/${sha}`,
          etag: hit.headers.get('ETag') ?? `"${sha.slice(0, 16)}-${variant}"`,
          size: Number(hit.headers.get('Content-Length')) || null,
          contentType: hit.headers.get('Content-Type') ?? original,
        },
        security,
      ),
    );
  }
  const object = await bucket.get(key);
  if (!object) return null;
  let body: ReadableStream = object.body;
  let contentType = original;
  let size: number | null = object.size;
  if (format && images && width !== null) {
    try {
      const out = await images
        .input(object.body)
        .transform(
          shape
            ? { width: shape.width, height: shape.height, fit: 'cover', ...shape.ground }
            : {
                width: Math.min(Number(width), originalWidth ?? Number(width)),
                fit: 'scale-down',
              },
        )
        .output({ format, quality: PICTURE_QUALITY });
      const res = out.response();
      body = res.body!;
      contentType = out.contentType();
      size = null;
    } catch (err) {
      // A picture Images can't read is served as it was uploaded, never as an error.
      console.warn('[host] resize failed', { siteId, reason: String(err) });
      const again = await bucket.get(key);
      if (!again) return null;
      // Not cached, and tagged as the original: a refusal (past the month's free transformations, say) must not
      // stand in for the resized picture for good. The next request asks Images again.
      return vary(
        answer(
          request,
          again.body,
          {
            path: `_media/${sha}`,
            etag: `"${sha.slice(0, 16)}-original"`,
            size: again.size,
            contentType: original,
          },
          security,
        ),
      );
    }
  }
  const etag = `"${sha.slice(0, 16)}-${variant}"`;
  if (cache) {
    const [a, b] = body.tee();
    waitUntil(
      cache.put(
        ck,
        new Response(a, {
          headers: { 'Content-Type': contentType, ETag: etag, 'Cache-Control': IMMUTABLE },
        }),
      ),
    );
    body = b;
  }
  return vary(answer(request, body, { path: `_media/${sha}`, etag, size, contentType }, security));
}

export async function serveFont(
  request: Request,
  bucket: R2Bucket,
  sha: string,
  security: Headers,
): Promise<Response | null> {
  const object = await bucket.get(`fonts/${sha}.woff2`);
  if (!object) return null;
  const r = answer(
    request,
    object.body,
    {
      path: `_fonts/${sha}.woff2`,
      etag: `"${sha.slice(0, 16)}"`,
      size: object.size,
      contentType: 'font/woff2',
    },
    security,
  );
  // Fonts are shared by every site and fetched with `crossorigin`.
  r.headers.set('Access-Control-Allow-Origin', '*');
  return r;
}

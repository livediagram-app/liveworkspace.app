// A build's file to a response (docs/specs/040-publishing/hosting.md "Caching"): its content type, ETag and 304,
// HEAD, the cache headers by kind of file, and the edge cache keyed by the build so a publish never waits for a purge.

import { contentTypeOf } from './content-types';
import { HOST_CSS } from './pages';

export const IMMUTABLE = 'public, max-age=31536000, immutable';
const REVALIDATE = 'public, max-age=0, must-revalidate';
/** How long the edge keeps a build's HTML: a build's files never change, so as long as it likes. */
const EDGE_HTML = 'public, max-age=0, s-maxage=31536000, must-revalidate';

/** Whether a path is one of the build's content-named files. */
function isImmutablePath(path: string): boolean {
  return /^_(assets|media|fonts|social)\//.test(path);
}

/** The edge cache, when the runtime has one (not in unit tests). */
export function edgeCache(): Cache | null {
  return typeof caches !== 'undefined' ? (caches as unknown as { default: Cache }).default : null;
}

export function cacheKey(...parts: string[]): Request {
  return new Request(`https://cache.livesites.invalid/${parts.map(encodeURIComponent).join('/')}`);
}

function etagMatches(request: Request, etag: string): boolean {
  const header = request.headers.get('if-none-match');
  if (!header) return false;
  return header
    .split(',')
    .map((t) => t.trim().replace(/^W\//, ''))
    .some((t) => t === etag || t === '*');
}

/** The answer for an object read from R2 (or the edge cache), with the security headers already made. */
export function answer(
  request: Request,
  body: ReadableStream | Uint8Array<ArrayBuffer> | string | null,
  meta: { path: string; etag: string; size: number | null; contentType?: string },
  security: Headers,
  status = 200,
): Response {
  const headers = new Headers(security);
  headers.set('Content-Type', meta.contentType ?? contentTypeOf(meta.path));
  headers.set(
    'Cache-Control',
    status === 200 ? (isImmutablePath(meta.path) ? IMMUTABLE : REVALIDATE) : 'no-store',
  );
  headers.set('ETag', meta.etag);
  if (status === 200 && etagMatches(request, meta.etag))
    return new Response(null, { status: 304, headers });
  if (meta.size !== null) headers.set('Content-Length', String(meta.size));
  return new Response(request.method === 'HEAD' ? null : body, { status, headers });
}

/** The host's own pages' stylesheet. */
export const hostCss = (request: Request, security: Headers): Response =>
  answer(
    request,
    HOST_CSS,
    { path: 'host.css', etag: '"host-3"', size: null, contentType: 'text/css; charset=utf-8' },
    security,
  );

/** Where the edge's copy of a page keeps its frame origins; never sent on. */
const FRAMES_HEADER = 'X-Livesites-Frames';

/** A build file: the edge cache first (keyed by site, build and path), then R2. Null when the build has no such file. */
export async function serveBuildFile(
  request: Request,
  bucket: R2Bucket,
  siteId: string,
  buildId: string,
  path: string,
  /** The answer's headers, for the frame origins kept beside the file (a page's own `frame-src`). */
  security: (frames: string | undefined) => Headers,
  waitUntil: (p: Promise<unknown>) => void,
  status = 200,
): Promise<Response | null> {
  const cache = edgeCache();
  const key = cacheKey(siteId, buildId, path);
  const hit = cache ? await cache.match(key) : undefined;
  if (hit) {
    const etag = hit.headers.get('ETag') ?? '""';
    return answer(
      request,
      hit.body,
      {
        path,
        etag,
        size: Number(hit.headers.get('Content-Length')) || null,
        contentType: hit.headers.get('Content-Type') ?? undefined,
      },
      security(hit.headers.get(FRAMES_HEADER) ?? undefined),
      status,
    );
  }
  const object = await bucket.get(`sites/${siteId}/${buildId}/${path}`);
  if (!object) return null;
  // The build's own hash names an HTML file's version; R2's ETag the rest.
  const etag = `"${object.customMetadata?.hash ?? object.etag}"`;
  const contentType = object.httpMetadata?.contentType ?? contentTypeOf(path);
  const frames = object.customMetadata?.frames;
  let body: ReadableStream = object.body;
  if (cache) {
    const [toCache, toVisitor] = body.tee();
    body = toVisitor;
    waitUntil(
      cache.put(
        key,
        new Response(toCache, {
          headers: {
            'Content-Type': contentType,
            'Content-Length': String(object.size),
            ETag: etag,
            ...(frames ? { [FRAMES_HEADER]: frames } : {}),
            'Cache-Control': isImmutablePath(path) ? IMMUTABLE : EDGE_HTML,
          },
        }),
      ),
    );
  }
  return answer(
    request,
    body,
    { path, etag, size: object.size, contentType },
    security(frames),
    status,
  );
}

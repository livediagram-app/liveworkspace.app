// One of our own files on a page (docs/specs/040-publishing/hosting.md "Our own files' names and pictures"): its name at
// `/_file/<code>` and its picture at `/_file/<code>/still`, asked of the api each time, on the site's own address so a
// page needs no other origin. The site asked for is always this one, so a code of another's opens nothing here. Nothing is
// kept at the edge, and an api that doesn't answer is never "gone".
import type { SiteFileAnswer } from '@livesites/api-schema/publish';
import { getFromApi } from './api';
import type { Env } from './env';

const NAME_TIMEOUT_MS = 10_000;
const STILL_TIMEOUT_MS = 25_000;
/** A drawing opened on its own is a page: it may run and ask for nothing. */
const STILL_POLICY = "default-src 'none'; style-src 'unsafe-inline'; img-src data:; sandbox";
/** No picture, as one: a browser draws an `<img>` with no body as broken, whatever its status. */
const NO_PICTURE = '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>';
const PICTURE = /^image\/(svg\+xml|png|jpeg|webp)\b/i;

export async function serveSiteFile(
  request: Request,
  env: Pick<Env, 'API' | 'API_ORIGIN'>,
  siteId: string,
  of: { code: string; still: boolean },
  tab: string | null,
  security: Headers,
): Promise<Response> {
  const query = tab ? `?tab=${encodeURIComponent(tab)}` : '';
  const path = `/api/site-file/${encodeURIComponent(siteId)}/${of.code}${of.still ? '/still' : ''}${query}`;
  let res: Response | null = null;
  try {
    res = await getFromApi(
      env,
      path,
      request.headers.get('CF-Connecting-IP'),
      of.still ? STILL_TIMEOUT_MS : NAME_TIMEOUT_MS,
    );
  } catch (err) {
    console.warn('[host] file not asked for', { siteId, reason: String(err) });
  }
  const headers = new Headers(security);
  headers.set('Cache-Control', 'no-store');
  if (of.still) {
    const type = res?.headers.get('Content-Type') ?? '';
    if (res?.status === 200 && PICTURE.test(type)) {
      headers.set('Content-Type', type);
      headers.set('Cache-Control', 'public, max-age=30');
      headers.set('Content-Security-Policy', STILL_POLICY);
      return new Response(request.method === 'HEAD' ? null : res.body, { headers });
    }
    await res?.body?.cancel();
    headers.set('Content-Type', 'image/svg+xml');
    return new Response(request.method === 'HEAD' ? null : NO_PICTURE, {
      status: res && res.status < 429 ? 404 : 503,
      headers,
    });
  }
  headers.set('Content-Type', 'application/json; charset=utf-8');
  const told = res?.status === 200 ? await readAnswer(res) : null;
  if (!told) await res?.body?.cancel().catch(() => {});
  return new Response(
    request.method === 'HEAD' ? null : JSON.stringify(told ?? { error: 'unavailable' }),
    { status: told ? 200 : 503, headers },
  );
}

/** Only what a page is ever told, whatever else came with it. */
async function readAnswer(res: Response): Promise<SiteFileAnswer | null> {
  const body = await res.json<Partial<{ name: unknown; gone: unknown }>>().catch(() => null);
  if (body?.gone === true) return { gone: true };
  return typeof body?.name === 'string' ? { name: body.name } : null;
}

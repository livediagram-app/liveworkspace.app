// What one of our own files' site link opens now (docs/specs/030-site/video-and-embeds.md "What the page carries of a
// file", blueprint publish-api.md): GET /api/site-file/:siteId/:code[/still][?tab=], public, from the host's
// `/_file/<code>` on the site's own address. A published page holds nothing of the file, so its name and picture are
// asked for here each time, and every reason it can't be shown is one answer. A failure is never that answer: the page
// keeps its cover unless the index itself says no.
import { accountsFetch } from '@liveworkspace/auth-client';
import { clientRateKey } from '@liveworkspace/api-kit/client-ip';
import { IndexError, type IndexClient } from '@liveworkspace/index-client';
import { previewSharePath } from '@liveworkspace/media';
import { isEmbedApp } from '@livesites/design/site';
import type { SiteFileAnswer } from '@livesites/api-schema/publish';
import { indexFor } from '../index-service';
import { CORS_HEADERS } from '../responses';
import type { Env } from '../types';

/** The heaviest drawing sent as it is; past it, the file's share card (a PNG of a page of photographs is far less). */
export const STILL_SVG_MAX = 500_000;
/** How long a browser may keep the picture: as long as a Community post's, so it goes soon after Stop Sharing. */
export const STILL_CACHE = 'public, max-age=30';

/** A first drawing of a large file can take a while; the page waits for its name far less. */
const STILL_TIMEOUT_MS = 20_000;
const TAB_TIMEOUT_MS = 5_000;

const ID = /^[A-Za-z0-9_-]{1,128}$/;
const TAB = /^[A-Za-z0-9_.:-]{1,128}$/;
const NO_STORE = { ...CORS_HEADERS, 'Cache-Control': 'no-store' };

type Deps = {
  index: Pick<IndexClient, 'resolveShare'> | null;
  /** The previews service, by path, over its binding when there is one. */
  previews: (path: string, timeoutMs: number) => Promise<Response>;
};
/** `unknown`: nobody could say just now. */
type Reach = { name: string } | 'gone' | 'unknown';

function depsOf(env: Env): Deps {
  const origin = new URL(env.MEDIA_URL || 'https://www.liveworkspace.app').origin;
  const ask = accountsFetch(env.MEDIA);
  return {
    // As nobody, and naming no visitor: a page with files that have gone would otherwise count its reader's network out
    // of the index's few wrong codes a minute. This door's own limit bounds them.
    index: indexFor(env, { kind: 'bearer', token: null, visitor: null }),
    previews: (path, timeoutMs) =>
      ask(`${origin}${path}`, { signal: AbortSignal.timeout(timeoutMs) }),
  };
}

async function reach(deps: Deps, siteId: string, code: string, tab: string | null): Promise<Reach> {
  if (!deps.index) return 'unknown';
  try {
    const to = await deps.index.resolveShare(code);
    if (to.siteId !== siteId || to.level !== 'view' || !isEmbedApp(to.item.app)) return 'gone';
    // Held to another tab since. One opened to every tab still reaches the one chosen.
    if (tab && to.tabId && to.tabId !== tab) return 'gone';
    if (to.tabId && (await tabGone(deps, code))) return 'gone';
    return { name: to.item.title };
  } catch (error) {
    if (error instanceof IndexError && [401, 403, 404, 410].includes(error.status)) return 'gone';
    console.warn('[site-file] index not reached', { reason: String(error) });
    return 'unknown';
  }
}

/** Whether the one tab a link holds has been deleted, which only the file's app knows: its picture is then missing
 *  rather than empty (previews.md "A site's link"). No answer says nothing. */
async function tabGone(deps: Deps, code: string): Promise<boolean> {
  try {
    const res = await deps.previews(previewSharePath(code, 'image.svg'), TAB_TIMEOUT_MS);
    await res.body?.cancel();
    return res.status === 404;
  } catch {
    return false;
  }
}

const answer = (status: number, body: SiteFileAnswer | { error: string }) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...NO_STORE, 'Content-Type': 'application/json' },
  });
const nothing = (status: 404 | 503) => new Response(null, { status, headers: NO_STORE });

async function still(deps: Deps, code: string): Promise<Response> {
  const picture = (body: BodyInit | null, type: string) =>
    new Response(body, {
      headers: {
        ...CORS_HEADERS,
        'Content-Type': type,
        'Cache-Control': STILL_CACHE,
        'X-Content-Type-Options': 'nosniff',
      },
    });
  try {
    const drawn = await deps.previews(previewSharePath(code, 'image.svg'), STILL_TIMEOUT_MS);
    if (drawn.status !== 200) {
      await drawn.body?.cancel();
      return nothing(drawn.status >= 500 || drawn.status === 429 ? 503 : 404);
    }
    const svg = await drawn.arrayBuffer();
    if (svg.byteLength <= STILL_SVG_MAX) return picture(svg, 'image/svg+xml; charset=utf-8');
    const card = await deps.previews(previewSharePath(code, 'image.png'), STILL_TIMEOUT_MS);
    if (card.status === 200) return picture(card.body, 'image/png');
    await card.body?.cancel();
    return nothing(card.status >= 500 ? 503 : 404);
  } catch (error) {
    console.warn('[site-file] picture not reached', { reason: String(error) });
    return nothing(503);
  }
}

export async function handleSiteFile(
  request: Request,
  env: Env,
  /** The address's parts as they came, after `/api/site-file/`. */
  of: { siteId?: string; code?: string; part?: string },
  deps: Deps = depsOf(env),
): Promise<Response> {
  if (request.method !== 'GET' && request.method !== 'HEAD')
    return new Response(null, { status: 405, headers: { ...NO_STORE, Allow: 'GET, HEAD' } });
  const { siteId = '', code = '', part } = of;
  const tab = new URL(request.url).searchParams.get('tab');
  if (part !== undefined && part !== 'still') return nothing(404);
  if (
    env.WRITE_RATE_LIMITER &&
    !(await env.WRITE_RATE_LIMITER.limit({ key: `site-file:${clientRateKey(request)}` })).success
  )
    return new Response(null, { status: 429, headers: { ...NO_STORE, 'Retry-After': '60' } });
  const to =
    ID.test(siteId) && ID.test(code) && (tab === null || TAB.test(tab))
      ? await reach(deps, siteId, code, tab)
      : 'gone';
  if (part === 'still')
    return typeof to === 'object' ? still(deps, code) : nothing(to === 'gone' ? 404 : 503);
  if (to === 'unknown') return answer(503, { error: 'unavailable' });
  return answer(200, to === 'gone' ? { gone: true } : to);
}

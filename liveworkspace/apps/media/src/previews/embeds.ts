// An embedded file's picture, for the app whose item embeds it (liveworkspace/docs/specs/006-media/previews.md
// "An embedded file's picture"): a published knowledgebase draws each embed it may show from the file's own vector
// preview, served under its public site. The app asks with its key, naming its item (the host) and the embedded file;
// the index says whether the file stands in the host's own scope (the same team, or the same owner's personal files),
// and only then is the file drawn, from the same store and export door as every other preview.
//
//   GET /api/media/app/embeds/<hostId>/<itemId>?appearance=light|dark
//
// 200 image/svg+xml with X-Preview-Version (the index's updatedAt the drawing is fresh for); 404 for a file outside
// the host's scope, no such file, or nothing to draw; 503 when the index or the file's app could not be asked.
import { INDEX_API_URL, isApp, type App } from '@liveworkspace/index-client';
import { EXPORT_DRAWING_RULES } from '@liveworkspace/index-app';
import { isPreviewAppearance, PREVIEW_VERSION_HEADER, type MediaApp } from '@liveworkspace/media';
import { withoutTrailingSlashes } from '@liveworkspace/api-schema/url-slashes';
import { indexAppOf, type Env } from '../env';
import { drawing, svgText, type Defer } from './store';

// How long the index may take before the picture gives up.
const INDEX_TIMEOUT_MS = 5_000;

type EmbedItem = { id: string; app: App; updatedAt: number; empty: boolean };

const json = (status: number, error: string) =>
  new Response(JSON.stringify({ error }), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });

// The index's word on the file: in the host's scope (with its last change), not ('denied'), or no answer.
async function askIndex(
  env: Env,
  host: { app: App; id: string },
  itemId: string,
): Promise<EmbedItem | 'denied' | 'unavailable'> {
  const key = env.INDEX_KEY_MEDIA?.trim();
  if (!key) return 'unavailable';
  const url = `${withoutTrailingSlashes(env.INDEX_URL || INDEX_API_URL)}/internal/embed-items`;
  const init: RequestInit = {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ app: host.app, host: host.id, id: itemId }),
    signal: AbortSignal.timeout(INDEX_TIMEOUT_MS),
  };
  let res: Response;
  try {
    res = await (env.INDEX ? env.INDEX.fetch(url, init) : fetch(url, init));
  } catch (err) {
    console.warn('[previews] embed index unreachable', String(err));
    return 'unavailable';
  }
  if (res.status === 404) {
    await res.body?.cancel();
    return 'denied';
  }
  if (!res.ok) {
    await res.body?.cancel();
    console.warn('[previews] embed index refused', { status: res.status });
    return 'unavailable';
  }
  const body = (await res.json().catch(() => null)) as { item?: Partial<EmbedItem> } | null;
  const item = body?.item;
  if (!item || item.id !== itemId || !isApp(item.app) || typeof item.updatedAt !== 'number')
    return 'unavailable';
  return { id: item.id, app: item.app, updatedAt: item.updatedAt, empty: item.empty === true };
}

/** GET /app/embeds/<hostId>/<itemId>, for `app` (its key already checked). */
export async function handleEmbedPreview(
  request: Request,
  env: Env,
  url: URL,
  app: MediaApp,
  hostId: string,
  itemId: string,
  defer: Defer,
): Promise<Response> {
  if (request.method !== 'GET') return json(404, 'not_found');
  const appearance = url.searchParams.get('appearance');
  if (appearance !== null && !isPreviewAppearance(appearance))
    return json(400, 'invalid_appearance');
  const item = await askIndex(env, { app: indexAppOf(app), id: hostId }, itemId);
  if (item === 'unavailable') return json(503, 'previews_unavailable');
  if (item === 'denied' || item.empty) return json(404, 'not_found');
  const d = await drawing(
    env,
    {
      app: item.app,
      itemId: item.id,
      version: item.updatedAt,
      tabId: null,
      code: null,
      site: false,
      appearance,
    },
    defer,
  );
  if (d.kind === 'unavailable') return json(503, 'previews_unavailable');
  if (d.kind !== 'svg') return json(404, 'not_found');
  // The asker keeps what it is given, so a drawing by earlier rules (its app not yet released) waits for the next ask.
  if (d.rules !== EXPORT_DRAWING_RULES) {
    await d.object?.body.cancel();
    return json(503, 'previews_unavailable');
  }
  return new Response(await svgText(d), {
    headers: {
      'Content-Type': 'image/svg+xml; charset=utf-8',
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
      [PREVIEW_VERSION_HEADER]: String(item.updatedAt),
    },
  });
}

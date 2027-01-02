// /api/previews (liveworkspace/docs/specs/006-media/previews.md "The addresses"): every app's item pictures, for browsers, on
// liveworkspace.app and (forwarded by each app's router) on every app's own origin.
//
//   GET /api/previews/items/:id?v=&appearance=&for=  the Explorer's preview, for whoever the index lets read the
//                                               item, in the reader's appearance; kept by the browser only when
//                                               `for` names the reader the request is (preview-reader.ts)
//   GET /api/previews/share/:code/image.svg     the live image, the code its only credential
//   GET /api/previews/share/:code/image.png     the share card
//   GET /api/previews/share/:code/card          { name }, for the app's share page head

import {
  BRAND_CARD_PATH,
  BRAND_CARD_REDIRECT_CACHE,
  isPreviewAppearance,
  isSharePreviewDoor,
  PREVIEW_DENIED_CACHE,
  PREVIEW_ITEM_CACHE,
  PREVIEW_PUBLIC_ITEM_CACHE,
  PREVIEW_UNNAMED_READER_CACHE,
  PUBLIC_LINK_CACHE,
  SHARE_CARD_CACHE,
  SHARE_IMAGE_CACHE,
  type PreviewAppearance,
  type SharePreviewCard,
  type SharePreviewDoor,
} from '@liveworkspace/media';
import { PREVIEW_READER_PARAM, previewReaderKey } from '@liveworkspace/media/preview-reader';
import { isApp, type App } from '@liveworkspace/index-client';
import type { Env } from '../env';
import { thumbnailOf } from '../files/routes';
import { isRefused, reachItem, reachLink, type PreviewItem, type Reach } from './access';
import { shareCardPng } from './share-card-png';
import {
  byTheRulesNow,
  cardKey,
  drawing,
  svgText,
  type Defer,
  type Drawing,
  type Subject,
} from './store';

// Served on liveworkspace's and every app's origin, so an SVG opened on its own is a document that could run script.
// The renderers escape everything they write; this keeps a slip there from becoming stored XSS. Fonts and inline
// data images (what a drawing uses) still load.
const SVG_CSP =
  "default-src 'none'; style-src 'unsafe-inline' https://fonts.googleapis.com; " +
  'font-src https://fonts.gstatic.com; img-src data:; sandbox';

// A public door answers any page that embeds it; an item's preview is same-origin only (it carries a token).
const PUBLIC_HEADERS = { 'Access-Control-Allow-Origin': '*', 'X-Content-Type-Options': 'nosniff' };

function answer(status: number, cache: string, headers: Record<string, string> = {}): Response {
  return new Response(status === 404 ? JSON.stringify({ error: 'not_found' }) : null, {
    status,
    headers: {
      'Cache-Control': cache,
      ...(status === 404 ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
    },
  });
}

const denied = (headers: Record<string, string> = {}) => answer(404, PREVIEW_DENIED_CACHE, headers);
const unavailable = () =>
  new Response(JSON.stringify({ error: 'previews_unavailable' }), {
    status: 503,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });

// Why there is no item to draw, as the caller hears it: missing, the index out of reach, or too many wrong tries.
function refusedAnswer(
  reach: Extract<Reach, string | { limited: true }>,
  headers: Record<string, string> = {},
): Response {
  if (reach === 'unavailable') return unavailable();
  if (reach === 'denied') return denied(headers);
  return new Response(JSON.stringify({ error: 'rate_limited' }), {
    status: 429,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      'Retry-After': reach.retryAfter,
      ...headers,
    },
  });
}

function svgResponse(
  d: Extract<Drawing, { kind: 'svg' }>,
  cache: string,
  extra: Record<string, string> = {},
): Response {
  return new Response(d.object ? d.object.body : (d.svg ?? ''), {
    headers: {
      'Content-Type': 'image/svg+xml; charset=utf-8',
      'Cache-Control': cache,
      'Content-Security-Policy': SVG_CSP,
      'X-Content-Type-Options': 'nosniff',
      ...extra,
    },
  });
}

const subjectOf = (
  item: AppPreviewItem,
  tabId: string | null,
  appearance: PreviewAppearance | null = null,
): Subject => ({
  app: item.app,
  itemId: item.id,
  version: item.updatedAt,
  tabId,
  code: item.publicCode,
  site: item.site,
  appearance,
});

// What an app draws: every item but an uploaded file.
type AppPreviewItem = PreviewItem & { app: App };
const isAppPreview = (item: PreviewItem): item is AppPreviewItem => isApp(item.app);

// ---------- The Explorer's preview -------------------------------------------------------------------------------

async function itemPreview(request: Request, env: Env, url: URL, id: string, defer: Defer) {
  // The reader's appearance (previews.md): anything but light or dark is refused before the index is asked.
  const asked = url.searchParams.get('appearance');
  if (asked !== null && !isPreviewAppearance(asked)) {
    console.warn('[previews] appearance refused', { itemId: id, appearance: asked.slice(0, 32) });
    return new Response(JSON.stringify({ error: 'invalid_appearance' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': PREVIEW_DENIED_CACHE },
    });
  }
  const appearance = asked;
  const item = await reachItem(env, request, id);
  if (isRefused(item)) return refusedAnswer(item);
  // What it shows depends on who asks, and a browser keeps it by its URL alone: kept only under a URL naming this
  // reader, else asked again every time (previews.md "Only for the reader it names"). A public link's picture must not
  // outlive its post in a browser: no day-long cache for it.
  const named =
    url.searchParams.get(PREVIEW_READER_PARAM) === (await previewReaderKey(request.headers));
  const cache = !named
    ? PREVIEW_UNNAMED_READER_CACHE
    : item.publicCode || item.site
      ? PREVIEW_PUBLIC_ITEM_CACHE
      : PREVIEW_ITEM_CACHE;
  // A file's picture is the thumbnail made as it was uploaded; without one its card draws its sign (files.md).
  if (!isAppPreview(item))
    return thumbnailOf(env, id, cache, () => answer(404, PREVIEW_DENIED_CACHE));
  // The summary already says the first tab has nothing to draw: no call at all.
  if (item.empty && item.tabId === null) return answer(404, cache);
  const d = await drawing(env, subjectOf(item, item.tabId, appearance), defer);
  if (d.kind === 'svg') return svgResponse(d, cache);
  if (d.kind === 'empty') return answer(404, cache);
  if (d.kind === 'missing') return denied();
  return unavailable();
}

// ---------- A share link's doors -----------------------------------------------------------------------------------

async function shareDoor(
  request: Request,
  url: URL,
  env: Env,
  code: string,
  door: SharePreviewDoor,
  defer: Defer,
): Promise<Response> {
  const item = await reachLink(env, request, code);
  if (isRefused(item)) return refusedAnswer(item, PUBLIC_HEADERS);
  const isPublic = item.publicCode !== null;
  // A file is drawn by no app: its link says its name, and its card is the brand's.
  if (!isAppPreview(item)) {
    if (door === 'card')
      return new Response(JSON.stringify({ name: item.title } satisfies SharePreviewCard), {
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': 'no-store',
          ...PUBLIC_HEADERS,
        },
      });
    return door === 'image.png' ? brandCard() : denied(PUBLIC_HEADERS);
  }
  // A website's link: its picture goes as soon as a post's does, and says whether its tab is still there.
  const nothing = () =>
    item.site
      ? new Response(null, {
          status: 204,
          headers: { 'Cache-Control': PREVIEW_DENIED_CACHE, ...PUBLIC_HEADERS },
        })
      : denied(PUBLIC_HEADERS);

  if (door === 'card') {
    // A public link's name shows only while its app still shows the link anything.
    if (isPublic) {
      const d = await drawing(env, subjectOf(item, item.tabId), defer);
      if (d.kind === 'svg') await d.object?.body.cancel();
      if (d.kind === 'missing') return denied(PUBLIC_HEADERS);
      if (d.kind === 'unavailable') return unavailable();
    }
    const body: SharePreviewCard = { name: item.title };
    return new Response(JSON.stringify(body), {
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
        ...PUBLIC_HEADERS,
      },
    });
  }

  if (door === 'image.svg') {
    // `?tab=` picks a tab; a link confined to one always draws its own, and another is a 404 before drawing.
    const asked = url.searchParams.get('tab');
    if (item.tabId !== null && asked !== null && asked !== item.tabId)
      return denied(PUBLIC_HEADERS);
    const tabId = item.tabId ?? (asked || null);
    if (item.empty && tabId === null) return nothing();
    const d = await drawing(env, subjectOf(item, tabId), defer);
    if (d.kind === 'svg') {
      const cache = isPublic || item.site ? PUBLIC_LINK_CACHE : SHARE_IMAGE_CACHE;
      return svgResponse(d, cache, PUBLIC_HEADERS);
    }
    if (d.kind === 'empty') return nothing();
    if (d.kind === 'unavailable') return unavailable();
    return denied(PUBLIC_HEADERS);
  }

  return shareCard(env, item, defer);
}

// The brand card, on the origin the crawler asked (a relative Location).
const brandCard = () =>
  new Response(null, {
    status: 302,
    headers: { Location: BRAND_CARD_PATH, 'Cache-Control': BRAND_CARD_REDIRECT_CACHE },
  });

async function shareCard(env: Env, item: AppPreviewItem, defer: Defer): Promise<Response> {
  const bucket = env.MEDIA;
  if (!bucket) return unavailable();
  const cache = item.publicCode !== null || item.site ? PUBLIC_LINK_CACHE : SHARE_CARD_CACHE;
  const png = (body: ReadableStream | Uint8Array) =>
    new Response(body, {
      headers: { 'Content-Type': 'image/png', 'Cache-Control': cache, ...PUBLIC_HEADERS },
    });
  if (item.empty && item.tabId === null) return brandCard();
  const subject = subjectOf(item, item.tabId);
  const d = await drawing(env, subject, defer);
  if (d.kind === 'missing') return denied(PUBLIC_HEADERS);
  if (d.kind === 'unavailable') return unavailable();
  if (d.kind === 'empty') return brandCard();
  // The card is drawn from the drawing beside it: fresh while it names that drawing's version.
  const key = cardKey(subject);
  const stored = await bucket.get(key);
  if (stored && stored.customMetadata?.av === d.av && byTheRulesNow(stored)) {
    await d.object?.body.cancel();
    return png(stored.body);
  }
  await stored?.body.cancel();
  let card: Uint8Array | null;
  try {
    card = await shareCardPng(await svgText(d));
  } catch (err) {
    console.warn('[previews] share card failed', { itemId: item.id, error: String(err) });
    return brandCard();
  }
  if (card === null) return brandCard();
  defer(
    bucket
      .put(key, card, {
        httpMetadata: { contentType: 'image/png' },
        customMetadata: { av: d.av, r: d.rules },
      })
      .catch((err: unknown) => {
        console.warn('[previews] card write failed', { key, error: String(err) });
      }),
  );
  return png(card);
}

// ---------- Routing ------------------------------------------------------------------------------------------------

/** Everything under /api/previews. `path` is what follows it. */
export async function handlePreviews(
  request: Request,
  env: Env,
  url: URL,
  path: string,
  defer: Defer,
): Promise<Response> {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });
  }
  let segments: string[];
  try {
    segments = path.split('/').filter(Boolean).map(decodeURIComponent);
  } catch {
    return denied();
  }
  const [head, key, door] = segments;
  if (head === 'items' && key && segments.length === 2)
    return itemPreview(request, env, url, key, defer);
  if (head === 'share' && key && segments.length === 3 && isSharePreviewDoor(door)) {
    return shareDoor(request, url, env, key, door, defer);
  }
  return denied();
}

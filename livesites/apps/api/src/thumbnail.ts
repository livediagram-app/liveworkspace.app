// A site drawn as an SVG, for its preview (liveworkspace/docs/specs/006-media/previews.md): the first tab, or one tab, with the shared
// DOM-free renderer (a Pages tab as its first page), its images inlined and its icons drawn as their glyphs. Drawn in
// the site's Durable Object, where the content is, when liveworkspace's previews service asks the export door
// (site-room.ts `exportImage`); the platform stores it, decides when it is stale and serves it, so nothing here
// caches or writes a picture. Rendering on request means a site nobody looks at never costs a render.

import { embedTabImages } from '@livesites/api-schema';
import {
  componentRefIds,
  drawnCount,
  elementsOnPage,
  expandInstances,
  libraryLookup,
  libraryOf,
  laidOutPagesOf,
  migrateStoredTab,
  pagesOf,
  renderElementsToSvg,
  renderPageToSvg,
  type Tab,
} from '@livesites/design';
// Static-import icon resolver (bundle size is fine in a Worker) so icon
// elements render their real glyph in the preview / live image instead of
// the renderer's box-with-label fallback.
import { resolveIconExportArt, resolveStickerArt } from '@liveworkspace/icons/resolve';
import {
  getTab,
  getTabBody,
  stampTabElementCount,
  type StoredTabBody,
  servableImageIds,
} from './db';
import { imageRefIds } from '@liveworkspace/api-kit/image-refs';
import { redactTabForCommunity } from '@liveworkspace/community/app';
import { readComponentsById } from './db/components';
import { resolvePage } from '@livesites/edit-operations';
import { setConceptDrawer, siteThumbnailSvg, type Site } from '@livesites/design/site';
import { drawConcept } from '@livesites/design/concept-draw';
import { pictureAddresses } from '@livesites/site-build';
import { bytesToBase64 } from '@livesites/api-schema';
import { parsePictureAddress } from '@liveworkspace/media';
import { mediaClient } from './media';
import type { SiteEnv } from './types';

// A Concept Graphic section's picture is drawn by the canvas export's renderer (section-library.md "Concept graphics").
setConceptDrawer(drawConcept);

// Ceiling on the raw image bytes inlined into one drawing. The renderer
// embeds each referenced image as a base64 data URL (so the SVG is
// self-contained for the Explorer preview + the public live image), which
// inflates the SVG by ~1.33×. Without a cap a site full
// of large photos would produce a multi-megabyte preview that is slow to
// store and stream in the Explorer grid; images that would push past the
// budget fall back to their placeholder instead.
const IMAGE_EMBED_BUDGET_BYTES = 3 * 1024 * 1024;

// The site fields a drawing needs.
type DrawSubject = { id: string; name: string };

// `defer` hands the count stamp (below) to a waitUntil, so the drawing goes out as soon as it is drawn.
// `community`: a Community visitor's drawing (docs/specs/025-community/community.md "Viewing a post's design"), from
// the redacted tab, so comment threads, their authors and action assignees never reach the public card image.
type DrawOptions = { defer?: (write: Promise<unknown>) => void; community?: boolean };

// The first tab (or `tabId`) drawn, or null when there is nothing to draw: no tab, an empty or unparseable one.
export async function drawSite(
  env: SiteEnv,
  doc: DrawSubject,
  tabId: string | null,
  opts: DrawOptions = {},
): Promise<string | null> {
  const body = tabId ? await getTabBody(env, doc.id, tabId) : await getTabBody(env, doc.id);
  return renderTabBodyToSvg(env, doc, body, opts);
}

// Something to show, for a Community post (docs/specs/025-community/community.md "Publishing"): the first tab's first
// page has at least one element, since that page is the post's card picture. Counted from the stored body,
// never rendered; a tab with no pages counts its elements.
export async function firstPageHasSomethingToShow(env: SiteEnv, siteId: string): Promise<boolean> {
  const body = await getTabBody(env, siteId);
  if (!body) return false;
  let parsed: Partial<Tab>;
  try {
    parsed = JSON.parse(body.data) as Partial<Tab>;
  } catch {
    return false;
  }
  const tab = migrateStoredTab({
    id: siteId,
    name: '',
    ...parsed,
    elements: Array.isArray(parsed.elements) ? parsed.elements : [],
  });
  const pages = laidOutPagesOf(tab);
  const firstPage = pages[0];
  if (!firstPage) return tab.elements.length > 0;
  return elementsOnPage(tab.elements, pages, firstPage.id).length > 0;
}

// One tab drawn by the shared renderer, for `GET .../tabs/:tabId/render.svg` (docs/specs/015-api/api.md): the
// CLI's pull --svg and tab render, and any script. Unlike a preview it draws an empty tab too, and with no image
// store its images keep their placeholders. `page` (an id, a place counted from 1, or a name, as read_site's) draws
// that page of a Pages tab alone, as an export draws it. Null when the tab is not in the site, its body does not
// parse, or it has no such page.
export async function renderTabSvg(
  env: SiteEnv,
  siteId: string,
  tabId: string,
  page?: string,
): Promise<string | null> {
  let stored: Awaited<ReturnType<typeof getTab>>;
  try {
    stored = await getTab(env, siteId, tabId);
  } catch (err) {
    console.warn('[render] tab unreadable', { siteId, tabId, error: String(err) });
    return null;
  }
  if (!stored) return null;
  const tab = await withInstancesExpanded(
    env,
    migrateStoredTab({ ...stored, elements: stored.elements ?? [] }),
  );
  const pages = page === undefined ? [] : laidOutPagesOf(tab);
  const named = page === undefined ? undefined : resolvePage(pages, page);
  const onePage = named && pages.find((p) => p.id === named.id);
  if (page !== undefined && !onePage) return null;
  const images = await loadEmbeddedImages(env, siteId, tab);
  const drawWith = {
    resolveImageHref: (id: string) => images.get(id),
    resolveIconArt: resolveIconExportArt,
    resolveStickerArt,
  };
  return onePage ? renderPageToSvg(tab, onePage, drawWith) : renderElementsToSvg(tab, drawWith);
}

// A tab with every instance drawn as its main (docs/specs/009-elements/components.md "Exports, thumbnails and
// agents"): the mains it uses read from the site's library, then expanded as every export expands them. A tab
// without an instance is returned as it is, with no read.
async function withInstancesExpanded(env: SiteEnv, tab: Tab): Promise<Tab> {
  const ids = componentRefIds(tab.elements);
  if (ids.length === 0) return tab;
  const library = libraryOf(await readComponentsById(env, ids));
  return expandInstances(tab, libraryLookup(library));
}

// The lazy backfill of tabs.element_count (the baseline migration): a tab stored before the count existed gets it
// from the parse a drawing does anyway, so the lists know an old empty site after one ask. Best effort:
// a failed stamp leaves the count unknown, which only means the row asks again.
function stampUnknownCount(
  env: SiteEnv,
  body: StoredTabBody,
  count: number,
  opts: DrawOptions,
): Promise<void> | undefined {
  if (body.elementCount !== null) return undefined;
  const stamp = stampTabElementCount(env, body.id, count).catch((error: unknown) => {
    console.warn('[thumbnail] count stamp failed', { tabId: body.id, error: String(error) });
  });
  if (opts.defer) {
    opts.defer(stamp);
    return undefined;
  }
  return stamp;
}

// Turn a stored tab body into an SVG, for the first tab or one tab. Null when the body is absent, unparseable, or has
// nothing to draw (an empty canvas has no meaningful preview; the row shows its icon instead).
async function renderTabBodyToSvg(
  env: SiteEnv,
  liveDoc: DrawSubject,
  body: StoredTabBody | null,
  opts: DrawOptions = {},
): Promise<string | null> {
  if (!body) return null;
  let parsed: Partial<Tab>;
  try {
    parsed = JSON.parse(body.data) as Partial<Tab>;
  } catch {
    return null;
  }
  // A site tab draws its home page, whatever elements (its comment hosts) it holds (site-snapshots.md "Site tabs").
  if (parsed.site && typeof parsed.site === 'object') {
    const site = parsed.site;
    try {
      const pictures = await loadSitePictures(env, liveDoc.id, site);
      return siteThumbnailSvg(site, { resolvePicture: (src) => pictures.get(src) });
    } catch (error) {
      // A stored site the renderer can't draw is nothing to draw: the Explorer shows the item's icon.
      console.warn('[thumbnail] site unreadable', { siteId: liveDoc.id, error: String(error) });
      return null;
    }
  }
  if (!Array.isArray(parsed.elements)) return null;
  await stampUnknownCount(env, body, drawnCount(parsed), opts);
  if (parsed.elements.length === 0) return null;
  // `tabs.data` is the tab body minus id + name (see db/tabs.ts
  // upsertTab); re-attach them so the value is a complete Tab. The
  // renderer only reads `elements` + `backgroundColor`, both already in
  // the parsed body.
  // Migrated like every other stored-tab read (docs/specs/011-theme/retired-schemes.md).
  const stored = await withInstancesExpanded(
    env,
    migrateStoredTab({ id: liveDoc.id, name: liveDoc.name, ...parsed } as Tab),
  );
  const tab = opts.community ? redactTabForCommunity(stored) : stored;
  // A Pages tab previews as its first page alone, drawn as an export draws it
  // (docs/specs/006-site/site-snapshots.md "Pages tabs"): every page side by
  // side on the canvas shrinks to a row of slivers nobody can read at thumbnail size.
  const pages = laidOutPagesOf(tab);
  const firstPage = pages[0];
  // Inline referenced image bitmaps (from the media service) so the preview / live
  // image renders the actual photos, matching the in-app PNG/SVG export.
  // A first-page preview reads only that page's images: its elements' and its picture background.
  const images = await loadEmbeddedImages(
    env,
    liveDoc.id,
    firstPage
      ? {
          ...tab,
          elements: elementsOnPage(tab.elements, pages, firstPage.id),
          // Read as the pages are laid out (pagesOf), so a malformed stored entry is skipped.
          pages: pagesOf(tab).filter((p) => p.id === firstPage.id),
        }
      : tab,
  );
  const drawWith = {
    resolveImageHref: (id: string) => images.get(id),
    resolveIconArt: resolveIconExportArt,
    resolveStickerArt,
  };
  return firstPage ? renderPageToSvg(tab, firstPage, drawWith) : renderElementsToSvg(tab, drawWith);
}

// A site's own uploaded pictures (`/api/images/<id>` addresses) as data URLs, keyed by address, for its picture: only
// those the site may serve, in the site's order, under the same budget as image elements. Any other address (the
// web's) is left out and draws as its art.
async function loadSitePictures(
  env: SiteEnv,
  siteId: string,
  site: Site,
): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  const media = mediaClient(env);
  if (!media) return out;
  let addresses: string[];
  try {
    addresses = pictureAddresses(site);
  } catch {
    return out;
  }
  const own = addresses
    .filter((a) => a.startsWith('/') && a.includes('/api/images/'))
    .map((address) => ({ address, id: parsePictureAddress(address)?.imageId ?? null }))
    .filter((p): p is { address: string; id: string } => !!p.id);
  if (own.length === 0) return out;
  const servable = await servableImageIds(env, siteId, [...new Set(own.map((p) => p.id))]);
  let spent = 0;
  for (const { address, id } of own) {
    if (!servable.has(id)) continue;
    const object = await media.bytes(id).catch(() => null);
    if (!object?.body) continue;
    const bytes = new Uint8Array(await new Response(object.body).arrayBuffer());
    if (spent + bytes.byteLength > IMAGE_EMBED_BUDGET_BYTES) break;
    spent += bytes.byteLength;
    out.set(address, `data:${object.contentType};base64,${bytesToBase64(bytes)}`);
  }
  return out;
}

// Read each image element's bytes from the media service and return them keyed by imageId
// as base64 data URLs, ready for the renderer to inline. The shared embedder
// (@livesites/api-schema embedTabImages) reads ids in document order until
// IMAGE_EMBED_BUDGET_BYTES is spent, after which (or on a missing object) the
// element keeps its placeholder. The service is the same store the authenticated image
// endpoint reads (src/media.ts), so a shared site's images embed without
// re-auth, and the same rule decides which: only an image the site may serve
// (docs/specs/009-elements/images.md, "Placement grants") is read, one query for the tab.
async function loadEmbeddedImages(
  env: SiteEnv,
  siteId: string,
  tab: Tab,
): Promise<Map<string, string>> {
  const media = mediaClient(env);
  if (!media) return new Map();
  // The elements' images and any page's picture background, as embedTabImages reads them.
  const ids = imageRefIds(tab.elements, tab.pages);
  const servable = await servableImageIds(env, siteId, ids);
  if (servable.size < ids.length) {
    console.warn('[images] not servable by design', {
      siteId,
      refused: ids.filter((id) => !servable.has(id)),
    });
  }
  return embedTabImages(
    tab,
    async (id) => {
      if (!servable.has(id)) return null;
      const object = await media.bytes(id);
      if (!object?.body) return null;
      return {
        bytes: await new Response(object.body).arrayBuffer(),
        contentType: object.contentType,
      };
    },
    { totalBudgetBytes: IMAGE_EMBED_BUDGET_BYTES },
  );
}

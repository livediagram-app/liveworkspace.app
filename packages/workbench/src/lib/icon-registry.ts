// Async loader + tiny subscription store for the two icon catalogues: the
// line-art glyphs (docs/specs/008-canvas/canvas-and-palette.md "Icons") and the Technology brand marks (docs/specs/010-palette/technology-icons.md),
// both living as data modules in @liveworkspace/icons (shared with the Workers'
// headless renders). Together they are ~60 kB of pure data that almost no
// first paint needs — a document with no icon elements never touches them — so
// they are dynamic-imported here into an async chunk instead of riding the
// editor's first-load JS.
//
// Shape of the module:
// - `ensureCoreIconCatalogs()` kicks (or joins) the one memoized load. The editor
//   page calls it on mount so the fetch overlaps hydration; every rendering /
//   picking surface also calls it via `useIconCatalogs()` as a belt-and-braces
//   fallback (e.g. a future surface that mounts outside the editor page).
// - `subscribeIconCatalogs` + `isIconCatalogsLoaded` are a
//   useSyncExternalStore-compatible pair, so components re-render exactly once
//   when the data arrives and can show a placeholder until then.
// - The `get*Loaded` lookups are SYNCHRONOUS and return undefined until the
//   chunk lands — callers fall back to a placeholder glyph / skeleton tile,
//   never a blank, and never block render on a promise.

import {
  iconPrimsMarkup,
  iconShapeArt,
  stickerArt,
  TECH_SUPERSEDED_BY_BRAND,
  techIconArtMarkup,
  type BrandIconDef,
  type ColouredMarkDef,
  type IconDef,
  type IconExportArt,
  type StickerArt,
  type StickerDef,
  type TechIconDef,
} from '@liveworkspace/icons';
import { createListeners } from './listeners';

// Everything derived from the loaded chunks, assembled once. Kept in one
// object (not four nullable module vars) so "loaded" is a single state flip —
// a subscriber can never observe icons without tech icons or vice versa.
type LoadedCatalogs = {
  icons: IconDef[];
  iconById: Map<string, IconDef>;
  techIcons: TechIconDef[];
  techIconById: Map<string, TechIconDef>;
  // Stickers (docs/specs/010-palette/stickers.md) ride the same chunk: they are a different element
  // kind, but the load timing and the "empty until it lands" contract are
  // identical, and a second loader would be a second thing to get wrong.
  stickers: StickerDef[];
  stickerById: Map<string, StickerDef>;
};

let loaded: LoadedCatalogs | null = null;
let loadPromise: Promise<void> | null = null;
const listeners = createListeners();

// Starts (or joins) the core catalogue load: line art, Technology and stickers, not the Brands marks (they load on
// their own, below). Memoized: every caller after the
// first gets the same in-flight promise, so the chunk is fetched once.
//
// Deliberately NEVER rejects: callers are fire-and-forget (`void
// ensureIconCatalogs()` from render effects), so a rejection would surface as
// an unhandled-rejection noise rather than anything actionable. On a failed
// chunk fetch (flaky network mid-session) we log, clear the memo, and resolve
// — placeholders stay up, and the NEXT call (opening the palette, another
// glyph mounting) retries the fetch instead of being locked out forever.
export function ensureCoreIconCatalogs(): Promise<void> {
  if (!loadPromise) {
    loadPromise = Promise.all([
      import('@liveworkspace/icons/icon-catalog-1'),
      import('@liveworkspace/icons/icon-catalog-2'),
      import('@liveworkspace/icons/icon-catalog-3'),
      import('@liveworkspace/icons/tech-icon-catalog'),
      import('@liveworkspace/icons/sticker-catalog'),
    ])
      .then(([part1, part2, part3, tech, stickers]) => {
        // Order matters for the line-art catalogue: part 1, part 2, then part 3, so
        // the first entry stays the default icon (same rule the old static
        // concatenation in icons.ts followed).
        const icons = [...part1.ICON_CATALOG_1, ...part2.ICON_CATALOG_2, ...part3.ICON_CATALOG_3];
        loaded = {
          icons,
          iconById: new Map(icons.map((i) => [i.id, i])),
          // A Technology mark a Brands mark stands for still draws (techIconById), but is offered as the Brands mark
          // only (docs/specs/010-palette/brand-icons.md "One mark per product").
          techIcons: tech.TECH_ICON_CATALOG.filter((i) => !TECH_SUPERSEDED_BY_BRAND[i.id]),
          techIconById: new Map(tech.TECH_ICON_CATALOG.map((i) => [i.id, i])),
          stickers: stickers.STICKER_CATALOG,
          stickerById: new Map(stickers.STICKER_CATALOG.map((s) => [s.id, s])),
        };
        // Snapshot the listener set: a notified component may unsubscribe /
        // resubscribe synchronously and Set iteration mid-mutation is fragile.
        listeners.notify();
      })
      .catch((err) => {
        console.error('icon-registry: failed to load the icon catalogues', err);
        loadPromise = null;
      });
  }
  return loadPromise;
}

// The Brands marks (docs/specs/010-palette/brand-icons.md): a chunk of their own, about 70 kB of paths, fetched only
// when something needs them: the Brands category or a Search opening (useBrandIcons), or a document holding a mark
// (TechIconArt). Same contract as the core load: memoized, never rejects, retried on the next call after a failure.
let brands: { list: BrandIconDef[]; byId: Map<string, BrandIconDef> } | null = null;
let brandPromise: Promise<void> | null = null;

export function ensureBrandIcons(): Promise<void> {
  if (!brandPromise) {
    brandPromise = import('@liveworkspace/icons/brand-icon-catalog')
      .then((mod) => {
        brands = {
          list: mod.BRAND_ICON_CATALOG,
          byId: new Map(mod.BRAND_ICON_CATALOG.map((b) => [b.id, b])),
        };
        listeners.notify();
      })
      .catch((err) => {
        console.error('icon-registry: failed to load the Brands marks', err);
        brandPromise = null;
      });
  }
  return brandPromise;
}

// Every catalogue, Brands included: what an export, a preview or a picture of a page awaits before it draws, since
// it may draw a mark no editor surface has shown yet.
export function ensureIconCatalogs(): Promise<void> {
  return Promise.all([ensureCoreIconCatalogs(), ensureBrandIcons()]).then(() => undefined);
}

// useSyncExternalStore snapshot for the Brands chunk: flips false → true once.
export function isBrandIconsLoaded(): boolean {
  return brands !== null;
}

// The Brands marks, for the Brands category and the Searches. Empty until the chunk lands.
export function getLoadedBrandIconCatalog(): BrandIconDef[] {
  return brands?.list ?? [];
}

// useSyncExternalStore snapshot: flips false → true exactly once per session
// (barring a failed load, which never flips it).
export function isIconCatalogsLoaded(): boolean {
  return loaded !== null;
}

// useSyncExternalStore subscribe: notifies when the catalogues arrive.
export const subscribeIconCatalogs = listeners.subscribe;

// Sync line-art lookup: undefined until the chunk lands (or for an unknown
// id). icons.ts's `getIcon` layers the placeholder fallback on top.
export function getIconLoaded(id: string | undefined): IconDef | undefined {
  return id ? loaded?.iconById.get(id) : undefined;
}

// Sync coloured-mark lookup (a Technology or a Brands mark): undefined until its chunk lands (or for an unknown
// id). Note `isTechIconId` (tech-icons.ts) stays truthful BEFORE load via its
// lightweight id sets — only the heavy colour/glyph data waits on the chunk.
export function getTechIconLoaded(id: string | undefined): ColouredMarkDef | undefined {
  return id ? (loaded?.techIconById.get(id) ?? brands?.byId.get(id)) : undefined;
}

// Whole-catalogue views for the pickers / search. Empty until loaded — the
// callers subscribe (useIconCatalogs) and re-run when the data lands, so an
// empty array only ever paints a brief loading state, not a dead end.
export function getLoadedIconCatalog(): IconDef[] {
  return loaded?.icons ?? [];
}

export function getLoadedTechIconCatalog(): TechIconDef[] {
  return loaded?.techIcons ?? [];
}

export function getLoadedStickerCatalog(): StickerDef[] {
  return loaded?.stickers ?? [];
}

// Sync sticker lookup: undefined until the chunk lands (or for an unknown
// id), at which point the canvas draws nothing for that element rather than
// guessing at art it doesn't have.
export function getStickerLoaded(id: string | undefined): StickerDef | undefined {
  return id ? loaded?.stickerById.get(id) : undefined;
}

// Export-art resolver over the loaded catalogues (the editor-side
// counterpart of @liveworkspace/icons/resolve, which static-imports the data
// for the Workers). Passed to the shared SVG renderer / export pipeline so
// icon elements export their real glyph. Undefined until the chunk lands
// (or for an unknown id) — the renderer then falls back to its historical
// box-with-label output. The export dialog awaits ensureIconCatalogs()
// before rendering, so in practice the data is always there.
export function resolveIconArtLoaded(iconId: string): IconExportArt | undefined {
  const tech = getTechIconLoaded(iconId);
  if (tech) return { markup: techIconArtMarkup(tech), colored: true };
  const line = loaded?.iconById.get(iconId);
  if (!line) return undefined;
  // Its Shape-mode drawing too (iconography.md "Acts as a shape"), cached per glyph by the icons package.
  const shape = iconShapeArt(line.prims);
  return { markup: iconPrimsMarkup(line.prims), colored: false, ...(shape ? { shape } : {}) };
}

// Sticker-art resolver for the export pipeline, the counterpart of
// resolveIconArtLoaded above. Returns the built art (viewBox + markup) so the
// exported sticker is pixel-identical to the on-canvas one — both call
// `stickerArt`.
export function resolveStickerArtLoaded(stickerId: string): StickerArt | undefined {
  const def = loaded?.stickerById.get(stickerId);
  return def ? stickerArt(def) : undefined;
}

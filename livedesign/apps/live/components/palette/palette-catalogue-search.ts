// The Toolbar strip's Search over the open-ended catalogues (docs/specs/007-editor/toolbar-layout.md
// "Search: every element type"): Icons, Stickers and Brands, each entry a dynamic tile
// (palette-dynamic-tiles) so it places as its category's own tile does. Only the catalogues the
// palette on screen offers are searched (paletteOffer: its mode's, and in Pages mode its kind's).
import type { EditorMode, Element } from '@livedesign/design';
import {
  isBrandIconId,
  isTechIconId,
  paletteRank,
  type BrandIconDef,
  type IconDef,
  type StickerDef,
  type TechIconDef,
} from '@liveworkspace/icons';
import {
  getLoadedBrandIconCatalog,
  getLoadedTechIconCatalog,
} from '@liveworkspace/workbench/lib/icon-registry';
import { brandSearchKeywords } from '@liveworkspace/workbench/lib/brand-icons';
import { getLineArtIconCatalog } from '@liveworkspace/workbench/lib/icons';
import { getStickerCatalog } from '@liveworkspace/workbench/lib/stickers';
import { paletteOffer, type PaletteCatalogueId } from './palette-layouts';
import type { PaletteKind } from '@/lib/palette-kind';
import { brandTileDef, iconTileDef, stickerTileDef, techTileDef } from './palette-dynamic-tiles';
import type { PaletteTileDef } from './palette-tile-defs';

// Matches shown per catalogue: five rows of the popover's three-wide grid. The catalogue's own
// category has the rest, with its browse.
export const CATALOGUE_MATCH_LIMIT = 15;

type Catalogue<T> = {
  // The PALETTE_CATEGORIES id: whether the palette offers it decides whether it is searched.
  category: PaletteCatalogueId;
  entries: () => readonly T[];
  id: (entry: T) => string;
  name: (entry: T) => string;
  keywords: (entry: T) => string;
  tile: (entry: T) => PaletteTileDef;
};

const ICONS: Catalogue<IconDef> = {
  category: 'icons',
  entries: getLineArtIconCatalog,
  id: (i) => i.id,
  name: (i) => i.label,
  keywords: (i) => `${i.keywords} ${i.id}`,
  tile: iconTileDef,
};
const STICKERS: Catalogue<StickerDef> = {
  category: 'stickers',
  entries: getStickerCatalog,
  id: (s) => s.id,
  name: (s) => s.label,
  // A badge also matches on the word on its pill, so "blocked" finds BLOCKED.
  keywords: (s) => `${s.keywords} ${s.id} ${s.kind === 'badge' ? s.text : ''}`,
  tile: stickerTileDef,
};
// Tech (docs/specs/010-palette/technology-icons.md), the Icons category's Tech side: by name, keywords and provider;
// "tech", "technology" and "tech icons" find its marks.
const TECH: Catalogue<TechIconDef> = {
  category: 'technology',
  entries: getLoadedTechIconCatalog,
  id: (t) => t.id,
  name: (t) => t.label,
  keywords: (t) => `${t.keywords} ${t.id} ${t.provider} tech technology tech icons`,
  tile: techTileDef,
};
// Brands (docs/specs/010-palette/brand-icons.md): by name, alias ("JIRA", "G Suite"), use and group.
const BRANDS: Catalogue<BrandIconDef> = {
  category: 'brands',
  entries: getLoadedBrandIconCatalog,
  id: (b) => b.id,
  name: (b) => b.label,
  keywords: brandSearchKeywords,
  tile: brandTileDef,
};

/** A catalogue's best matches for a non-empty query, ranked as the element tiles are, capped. */
function matchesIn<T>(cat: Catalogue<T>, query: string): PaletteTileDef[] {
  const q = query.trim();
  const ranked: { entry: T; rank: number; i: number }[] = [];
  cat.entries().forEach((entry, i) => {
    const rank = paletteRank(q, { name: cat.name(entry), keywords: cat.keywords(entry) });
    if (rank < 4) ranked.push({ entry, rank, i });
  });
  return ranked
    .sort((a, b) => a.rank - b.rank || a.i - b.i)
    .slice(0, CATALOGUE_MATCH_LIMIT)
    .map((r) => cat.tile(r.entry));
}

/** The catalogue entries on the tab, by catalogue: an icon, a Tech or a Brands mark is an icon shape carrying its id,
 *  a sticker a shape carrying its sticker id. */
function idsOnTab(elements: readonly Element[]) {
  const icons = new Set<string>();
  const tech = new Set<string>();
  const brands = new Set<string>();
  const stickers = new Set<string>();
  for (const el of elements) {
    if (el.type !== 'shape') continue;
    if (el.stickerId) stickers.add(el.stickerId);
    else if (el.shape === 'icon' && el.iconId)
      (isBrandIconId(el.iconId) ? brands : isTechIconId(el.iconId) ? tech : icons).add(el.iconId);
  }
  return { icons, tech, brands, stickers };
}

function onTab<T>(cat: Catalogue<T>, ids: Set<string>): PaletteTileDef[] {
  if (ids.size === 0) return [];
  return cat
    .entries()
    .filter((e) => ids.has(cat.id(e)))
    .map(cat.tile);
}

/** The catalogue tiles the Search lists: the query's matches, or before anything is typed, the
 *  entries already on the tab; from each catalogue the palette offers. */
export function searchCatalogueTiles({
  query,
  mode,
  pagesKind,
  tabElements = [],
  loaded = true,
  brands = false,
}: {
  query: string;
  mode: EditorMode;
  // Pages mode's palette kind (lib/palette-kind.ts): its layout decides whether Icons, and so its sides, are offered.
  pagesKind?: PaletteKind | undefined;
  tabElements?: readonly Element[];
  // Whether the catalogues have loaded (useIconCatalogs): a component passes the subscription's value so the React
  // Compiler re-runs this when they land. Before then they hold nothing to list.
  loaded?: boolean;
  // Whether the Brands marks have loaded (useBrandIcons), passed for the same reason; until then none are listed.
  brands?: boolean;
}): PaletteTileDef[] {
  if (!loaded) return [];
  const browsing = !query.trim();
  const ids = browsing ? idsOnTab(tabElements) : null;
  const offered = paletteOffer(mode, { pagesKind }).catalogues;
  const out: PaletteTileDef[] = [];
  const add = <T>(cat: Catalogue<T>, onTabIds: Set<string> | undefined) => {
    if (!offered.has(cat.category)) return;
    out.push(...(ids ? onTab(cat, onTabIds!) : matchesIn(cat, query)));
  };
  add(ICONS, ids?.icons);
  add(STICKERS, ids?.stickers);
  add(TECH, ids?.tech);
  if (brands) add(BRANDS, ids?.brands);
  return out;
}

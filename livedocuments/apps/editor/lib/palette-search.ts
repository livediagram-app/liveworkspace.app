// Assembles what the palette on screen offers (its tiles, and the icon, sticker, technology and brand catalogues it offers)
// into the flat, keyword-tagged list the global search surfaces as "Add to canvas" results
// (docs/specs/008-canvas/canvas-and-palette.md "Search panel"). Built here, not in lib/search.ts, so the
// search matcher stays catalogue-agnostic and the Explorer (which never adds
// elements) doesn't pull the icon data into its bundle.

import type { ShapeKind } from '@livedocuments/document';

import { tileKeywords } from '@/lib/palette-tile-keywords';
import type { PaletteSearchItem } from '@/lib/search';
import { tileDisplayName, type PaletteTileDef } from '@/components/palette/palette-tile-defs';
import type { PaletteCatalogueId, PaletteOffer } from '@/components/palette/palette-layouts';
import {
  getLoadedIconCatalog,
  getLoadedStickerCatalog,
  getLoadedTechIconCatalog,
  getLoadedBrandIconCatalog,
} from '@liveworkspace/workbench/lib/icon-registry';
import { brandSearchKeywords } from '@liveworkspace/workbench/lib/brand-icons';
import { isLegacyEmojiIconId } from '@liveworkspace/icons';

// What the Search panel can add is what the palette on screen offers (paletteOffer, palette-layouts.ts): the
// current page's kind's layout, never the whole catalogue, so the two can never drift apart. The shape-placing tiles
// first, in palette order. Icon / sticker tiles are excluded deliberately: those catalogues are enumerated in full
// below, so including their single "open the picker" tile would add a duplicate result.
function isShapeTile(t: PaletteTileDef): boolean {
  return t.action.type === 'shape' && t.action.kind !== 'icon' && t.action.kind !== 'sticker';
}

// One shape tile as a search item.
function shapeTileSearchItem(tile: PaletteTileDef) {
  const action = tile.action as {
    type: 'shape';
    kind: ShapeKind;
    plan?: string;
    variant?: string;
  };
  const kind = action.kind;
  // Keyed on the CHOICE where there is one, not just the kind: a kind's variant
  // tiles all place the same shape, so keying on kind alone gave them one id
  // and the panel silently dropped the duplicates.
  const choice = action.plan ?? action.variant;
  return {
    id: choice ? `shape:${kind}:${choice}` : `shape:${kind}`,
    name: tileDisplayName(tile),
    // The tile's own description joins the keywords, so the sentence the
    // palette already writes about an element ("a titled band that carries
    // its contents") is searchable without being written twice.
    keywords: tileKeywords(tile),
    add: {
      type: 'shape' as const,
      shapeKind: kind,
      ...(action.variant ? { variant: action.variant } : {}),
      ...(action.plan ? { plan: action.plan } : {}),
    },
  } satisfies PaletteSearchItem;
}

// Every offered tile that is NOT a shape: Text, Arrow, Sticky note, Table, Image, embeds, web components. They are
// keyed on the tile id and run through the tile's own handler (tileHandler), which is what keeps a search add
// identical to clicking the tile. Dynamic icon / sticker / technology tiles are left to the catalogue enumeration
// below. Image tiles only when the editor takes images.
function otherTileItems(tiles: readonly PaletteTileDef[], hasImage: boolean): PaletteSearchItem[] {
  return tiles
    .filter(
      (t) =>
        t.action.type !== 'shape' &&
        t.action.type !== 'icon' &&
        t.action.type !== 'tech-icon' &&
        t.action.type !== 'sticker' &&
        (!t.needsImage || hasImage),
    )
    .map((tile) => ({
      id: `tile:${tile.id}`,
      name: tileDisplayName(tile),
      keywords: tileKeywords(tile),
      add: { type: 'tile' as const, tileId: tile.id },
    }));
}

// A function, not a module-load constant: the icon catalogues load as an
// async chunk (lib/icon-registry.ts), so the list must be rebuilt once they
// land. The shape entries are always present; icon / tech entries appear as
// soon as the chunk does. The caller (EditorSearchPanel) subscribes via
// useIconCatalogs and passes its value as `catalogues`, so it rebuilds this list
// on load (a re-render alone would not: the React Compiler memoises the call on
// its arguments); the build is a few hundred tiny objects, cheap enough to run
// per open-panel render without memoisation.
// `offer` is the palette on screen's (paletteOffer): only its tiles, and only the catalogues it offers (Icons, the
// Icons category's Stickers side, Technology). `hasImage` hides the tiles that need image uploads (Image, Avatar,
// Hero) when the editor has none, as the palette's own grids do (visibleTiles).
export function buildPaletteSearchItems({
  offer,
  hasImage = true,
  catalogues = true,
  brands = false,
}: {
  offer: PaletteOffer;
  hasImage?: boolean;
  // Whether the icon catalogues have loaded (useIconCatalogs): a component passes the subscription's value so the
  // React Compiler re-runs this when they land. Before then they hold nothing to add.
  catalogues?: boolean;
  // Whether the Brands marks have loaded (useBrandIcons), for the same reason (docs/specs/010-palette/brand-icons.md).
  brands?: boolean;
}): PaletteSearchItem[] {
  const tiles = [
    ...offer.tiles.filter(isShapeTile).map(shapeTileSearchItem),
    ...otherTileItems(offer.tiles, hasImage),
  ];
  if (!catalogues) return tiles;
  const offers = (id: PaletteCatalogueId) => offer.catalogues.has(id);
  return [
    ...tiles,
    // Line art only. The catalogue still carries the legacy emoji entries so
    // elements from before docs/specs/010-palette/stickers.md keep rendering, but offering them here would add
    // a second way to place something that is a sticker now.
    ...(offers('icons') ? getLoadedIconCatalog() : [])
      .filter((i) => !isLegacyEmojiIconId(i.id))
      .map((i) => ({
        id: `icon:${i.id}`,
        name: i.label,
        keywords: `icon ${i.keywords}`,
        add: { type: 'icon' as const, iconId: i.id },
      })),
    // Stickers (docs/specs/010-palette/stickers.md), added through their own path. A badge also
    // matches on the word on its pill, so "blocked" finds BLOCKED.
    ...(offers('stickers') ? getLoadedStickerCatalog() : []).map((s) => ({
      id: `sticker:${s.id}`,
      name: s.label,
      keywords: `sticker ${s.kind === 'badge' ? `${s.text.toLowerCase()} badge ` : 'emoji '}${s.keywords}`,
      add: { type: 'sticker' as const, stickerId: s.id },
    })),
    // Technology marks (docs/specs/010-palette/technology-icons.md), where the palette has a Technology category.
    ...(offers('technology') ? getLoadedTechIconCatalog() : []).map((t) => ({
      id: `tech:${t.id}`,
      name: t.label,
      keywords: `technology ${t.keywords}`,
      add: { type: 'tech' as const, iconId: t.id },
    })),
    // Brands marks (docs/specs/010-palette/brand-icons.md), where the palette has a Brands category: each places as a
    // Technology mark does.
    ...(brands && offers('brands') ? getLoadedBrandIconCatalog() : []).map((b) => ({
      id: `brand:${b.id}`,
      name: b.label,
      keywords: brandSearchKeywords(b),
      add: { type: 'tech' as const, iconId: b.id },
    })),
  ];
}

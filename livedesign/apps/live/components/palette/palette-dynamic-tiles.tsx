import { headlineCase } from '@livedesign/api-schema';
import type { BrandIconDef, IconDef, StickerDef, TechIconDef } from '@liveworkspace/icons';
import { TechIconArt } from '@liveworkspace/workbench/components/primitives/tech-icon-glyph';
import { StickerArt } from '@liveworkspace/workbench/components/canvas/StickerView';
import { CatalogIconThumb } from '@liveworkspace/workbench/components/primitives/icon-glyph';
import { brandTileLabel } from '@liveworkspace/workbench/lib/brand-icons';
import type { PaletteTileDef } from './palette-tile-defs';

// Dynamic tiles: individual Icons / Stickers catalogue entries as palette tiles, for
// the Toolbar layout's strip (toolbar-strip-tiles). Unlike the fixed creation tiles these aren't
// listed in PALETTE_TILES: the catalogues are open-ended and load async (lib/icon-registry), so a
// tile is built from its catalogue entry at render time, under a PREFIXED id (`icon:<iconId>`,
// `sticker:<stickerId>`). A catalogue name reads in sentence case, so a tile
// Title Cases it (docs/specs/004-interface-design/menus.md "Item labels").

const ICON_TILE_PREFIX = 'icon:';
const STICKER_TILE_PREFIX = 'sticker:';
const BRAND_TILE_PREFIX = 'brand:';
const TECH_TILE_PREFIX = 'tech:';
// Rendered tile size; TechIconArt weights its glyph for it.
const BRAND_TILE_PX = 18;

export function iconTileDef(icon: IconDef): PaletteTileDef {
  return {
    id: `${ICON_TILE_PREFIX}${icon.id}`,
    section: 'icons',
    label: `Add ${headlineCase(icon.label)}`,
    description: 'Drops this icon at the viewport centre, tinted by the element stroke.',
    action: { type: 'icon', iconId: icon.id },
    icon: <CatalogIconThumb iconId={icon.id} />,
  };
}

// A Tech mark (docs/specs/010-palette/technology-icons.md), the Icons category's Tech side, as a tile. It places as a
// Brands mark does: through the icon action, whose add keeps a coloured mark standalone.
export function techTileDef(icon: TechIconDef): PaletteTileDef {
  return {
    id: `${TECH_TILE_PREFIX}${icon.id}`,
    section: 'technology',
    label: `Add ${headlineCase(icon.label)}`,
    caption: icon.short ?? icon.label,
    description: 'Drops this technology icon on the canvas.',
    // Full-colour brand art keeps its own colours under any theme.
    noTint: true,
    action: { type: 'icon', iconId: icon.id },
    icon: (
      <svg width={BRAND_TILE_PX} height={BRAND_TILE_PX} viewBox="0 0 24 24" aria-hidden>
        <TechIconArt iconId={icon.id} sizePx={BRAND_TILE_PX} />
      </svg>
    ),
  };
}

// A Brands mark (docs/specs/010-palette/brand-icons.md) as a tile. It places through the icon action, whose add
// keeps a coloured mark standalone and whose drag rides the coloured-mark type.
export function brandTileDef(icon: BrandIconDef): PaletteTileDef {
  return {
    id: `${BRAND_TILE_PREFIX}${icon.id}`,
    section: 'brands',
    label: brandTileLabel(headlineCase(icon.label)),
    caption: icon.short ?? icon.label,
    description: 'Drops this brand icon on the canvas.',
    // Full-colour brand art keeps its own colours under any theme.
    noTint: true,
    action: { type: 'icon', iconId: icon.id },
    icon: (
      <svg width={BRAND_TILE_PX} height={BRAND_TILE_PX} viewBox="0 0 24 24" aria-hidden>
        <TechIconArt iconId={icon.id} sizePx={BRAND_TILE_PX} />
      </svg>
    ),
  };
}

export function stickerTileDef(sticker: StickerDef): PaletteTileDef {
  return {
    id: `${STICKER_TILE_PREFIX}${sticker.id}`,
    section: 'stickers',
    label: `Add ${headlineCase(sticker.label)}`,
    description: 'Drops this sticker at the viewport centre.',
    action: { type: 'sticker', stickerId: sticker.id },
    icon: <StickerArt def={sticker} className="h-[18px] w-[18px]" />,
  };
}

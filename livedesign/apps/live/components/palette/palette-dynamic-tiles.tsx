import { headlineCase } from '@livedesign/api-schema';
import type { IconDef, StickerDef } from '@liveworkspace/icons';
import { StickerArt } from '@liveworkspace/workbench/components/canvas/StickerView';
import { CatalogIconThumb } from '@liveworkspace/workbench/components/primitives/icon-glyph';
import type { PaletteTileDef } from './palette-tile-defs';

// Dynamic tiles: individual Icons / Stickers catalogue entries as palette tiles, for
// the Toolbar layout's strip (toolbar-strip-tiles). Unlike the fixed creation tiles these aren't
// listed in PALETTE_TILES: the catalogues are open-ended and load async (lib/icon-registry), so a
// tile is built from its catalogue entry at render time, under a PREFIXED id (`icon:<iconId>`,
// `sticker:<stickerId>`). A catalogue name reads in sentence case, so a tile
// Title Cases it (docs/specs/004-interface-design/menus.md "Item labels").

const ICON_TILE_PREFIX = 'icon:';
const STICKER_TILE_PREFIX = 'sticker:';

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

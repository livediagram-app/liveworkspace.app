import { tileCaption } from '@liveworkspace/workbench/components/palette/tile-caption';
import { TOOL_GROUPS, type PaletteTileDef } from './tile-defs/types';
import { SHAPE_TILES } from './tile-defs/shape-tiles';
import { TOOL_TILES } from './tile-defs/tool-tiles';
import { CONCEPT_TILES } from './tile-defs/concept-tiles';

export { TILE_GLYPH_PX, TOOL_GROUPS } from './tile-defs/types';
export type { PaletteTileDef } from './tile-defs/types';

// The shared palette tile catalogue: every creation tile across the categories as one data
// entry — label, glyph, tinting flags, and an action descriptor that PaletteTileGrid maps to the
// editor's add-handlers. Every category body, the Toolbar strip and the Search panel
// render from this one catalogue (arranged per mode by palette-layouts.ts), so a tile is defined
// once and can never drift between the places it shows.
//
// Pure data, kept as one module per palette section in tile-defs/ (no god files): PALETTE_TILES
// joins them in catalogue order, so a new tile goes in its section's module.

export const PALETTE_TILES: PaletteTileDef[] = [...SHAPE_TILES, ...TOOL_TILES, ...CONCEPT_TILES];

// The tile's short human name: the explicit caption where one is set,
// otherwise derived from the action label the same way IconButton derives
// its tile caption ("Add Sticky Note" → "Sticky Note"). Used by the category flyouts' search.
export function tileDisplayName(def: PaletteTileDef): string {
  return tileCaption(def.label, def.caption);
}

/**
 * The tiles a palette CATEGORY holds, which is not the same thing as a section id: Write is a tool GROUP inside the
 * tools section (docs/specs/010-palette/palette-top-level-categories.md). Returns [] for the open-ended catalogue
 * (Icons), whose contents are async data rather than fixed tiles.
 */
export function tilesForCategory(categoryId: string): PaletteTileDef[] {
  if (TOOL_GROUPS.some((g) => g.id === categoryId)) {
    return PALETTE_TILES.filter((t) => t.section === 'tools' && t.toolGroup === categoryId);
  }
  return PALETTE_TILES.filter((t) => t.section === categoryId);
}

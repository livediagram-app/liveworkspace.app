// The palette's layout (docs/specs/007-editor/toolbar-layout.md): which categories the strip offers, in order, and
// which tiles each holds. A category's identity (its glyph, and the label, blurb and band it wears) lives in
// PALETTE_CATEGORIES; a tile's identity in PALETTE_TILES. The layout only arranges them.
//
// Each category holds its own tiles (tilesForCategory). The catalogue categories (Icons, Brands) are bodies with its own content
// and take no tile list.
import { PALETTE_CATEGORIES } from './palette-categories';
import { tilesForCategory, type PaletteTileDef } from './palette-tile-defs';

type PaletteLayoutEntry = {
  // A PALETTE_CATEGORIES id: the glyph, and the label, blurb and band.
  id: string;
  description?: string;
  // Icons only: whether it offers the stickers too, as its Stickers side (IconsCategoryTab).
  stickers?: true;
};

type PaletteLayout = {
  categories: readonly PaletteLayoutEntry[];
};

// Icons where a layout offers the stickers too: its line under the flyout's name says so.
const ICONS_WITH_STICKERS =
  'Single-colour glyphs for any idea, and colour stickers to react, mark status and celebrate.';

// The categories whose body is its own content rather than a list of tiles.
export const CATALOGUE_CATEGORIES: ReadonlySet<string> = new Set(['icons', 'brands']);

// What a drawing on a knowledgebase page is drawn with (docs/specs/030-knowledgebase/page-surface.md): shapes, words,
// the concept graphics with the Sankey, and the glyphs with their stickers. Pictures, charts, tables and embeds are
// the writing's own, added from Insert and the slash menu.
export const PALETTE_LAYOUT: PaletteLayout = {
  categories: [
    { id: 'shapes' },
    { id: 'write' },
    { id: 'concepts' },
    { id: 'icons', stickers: true, description: ICONS_WITH_STICKERS },
    // The tools a team works in (docs/specs/010-palette/brand-icons.md).
    { id: 'brands' },
  ],
};

export type ResolvedPaletteCategory = (typeof PALETTE_CATEGORIES)[number] & {
  // The tiles it holds, in order; null for a catalogue category, whose body is its own.
  tiles: PaletteTileDef[] | null;
  // Icons: whether it offers the stickers too (its Stickers side).
  stickers?: boolean;
};

const IDENTITY = new Map(PALETTE_CATEGORIES.map((c) => [c.id, c]));

function resolve(entry: PaletteLayoutEntry): ResolvedPaletteCategory {
  const identity = IDENTITY.get(entry.id);
  if (!identity) throw new Error(`palette layout names an unknown category: ${entry.id}`);
  return {
    ...identity,
    ...(entry.description ? { description: entry.description } : null),
    ...(entry.stickers ? { stickers: true } : null),
    tiles: CATALOGUE_CATEGORIES.has(entry.id) ? null : tilesForCategory(entry.id),
  };
}

/** The categories the palette offers, in order, with their tiles. */
export function paletteCategoriesFor(): ResolvedPaletteCategory[] {
  return PALETTE_LAYOUT.categories.map(resolve);
}

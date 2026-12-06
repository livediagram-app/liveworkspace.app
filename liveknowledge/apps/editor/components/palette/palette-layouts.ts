// The palette's layout (docs/specs/007-editor/toolbar-layout.md): which categories the strip offers, in order, what
// each is called there, and which tiles it holds. A category's identity (its glyph, and the label, blurb and band it
// wears by default) lives in PALETTE_CATEGORIES; a tile's identity in PALETTE_TILES. The layout only arranges them.
//
// An entry with no `tiles` holds its category's own tiles (tilesForCategory), so the layout spells out only where it
// differs. The catalogue category (Icons) is a body with its own content and takes no tile list.
import { PALETTE_CATEGORIES } from './palette-categories';
import { tileById, tilesForCategory, type PaletteTileDef } from './palette-tile-defs';

type PaletteLayoutEntry = {
  // A PALETTE_CATEGORIES id: the glyph, and the default label, blurb and band.
  id: string;
  label?: string;
  description?: string;
  band?: number;
  // The tiles, in order, by tile id. `DIVIDE` between two puts a fixed divider there
  // for this layout alone (a tile's own `dividerAfter` follows it everywhere). Absent = the category's own tiles.
  tiles?: readonly string[];
  // Icons only: whether it offers the stickers too, as its Stickers side (IconsCategoryTab). A layout without them
  // (a diagram, a logo) shows the icons alone.
  stickers?: true;
};

// A layout's own fixed divider, between the tiles either side of it (docs/specs/007-editor/toolbar-layout.md "Fixed
// dividers").
export const DIVIDE = '|';

type PaletteLayout = {
  categories: readonly PaletteLayoutEntry[];
};

// Icons where a layout offers the stickers too: its line under the flyout's name says so.
const ICONS_WITH_STICKERS =
  'Single-colour glyphs for any idea, and colour stickers to react, mark status and celebrate.';

// The categories whose body is its own content rather than a list of tiles.
export const CATALOGUE_CATEGORIES: ReadonlySet<string> = new Set(['icons', 'technology']);

// The concept graphics, then the Sankey.
const CONCEPTS_WITH_SANKEY = [...tilesForCategory('concepts').map((t) => t.id), 'tools:sankey'];

// What a drawing on a knowledgebase page is drawn with (docs/specs/030-knowledgebase/page-surface.md): shapes, words,
// the concept graphics and the glyphs with their stickers. Pictures, charts, tables and embeds are the writing's own,
// added from Insert and the slash menu.
export const PALETTE_LAYOUT: PaletteLayout = {
  categories: [
    { id: 'shapes' },
    { id: 'write', tiles: tilesForCategory('write').map((t) => t.id) },
    { id: 'concepts', tiles: CONCEPTS_WITH_SANKEY },
    { id: 'icons', stickers: true, description: ICONS_WITH_STICKERS },
  ],
};

export type ResolvedPaletteCategory = (typeof PALETTE_CATEGORIES)[number] & {
  // The tiles it holds, in order; null for a catalogue category, whose body is its own.
  tiles: PaletteTileDef[] | null;
  // Icons: whether it offers the stickers too (its Stickers side).
  stickers?: boolean;
};

const IDENTITY = new Map(PALETTE_CATEGORIES.map((c) => [c.id, c]));

// The listed tiles and openers; a DIVIDE marks the tile before it as ending a group, in this list only.
function resolveTiles(ids: readonly string[]): PaletteTileDef[] {
  const out: PaletteTileDef[] = [];
  for (const id of ids) {
    if (id === DIVIDE) {
      const last = out.at(-1);
      if (last) out[out.length - 1] = { ...last, dividerAfter: true };
      continue;
    }
    const def = tileById(id);
    if (def) out.push(def);
  }
  return out;
}

function resolve(entry: PaletteLayoutEntry): ResolvedPaletteCategory {
  const identity = IDENTITY.get(entry.id);
  if (!identity) throw new Error(`palette layout names an unknown category: ${entry.id}`);
  const tiles = CATALOGUE_CATEGORIES.has(entry.id)
    ? null
    : entry.tiles
      ? resolveTiles(entry.tiles)
      : tilesForCategory(entry.id);
  return {
    ...identity,
    ...(entry.label ? { label: entry.label } : null),
    ...(entry.description ? { description: entry.description } : null),
    ...(entry.band !== undefined ? { group: entry.band } : null),
    ...(entry.stickers ? { stickers: true } : null),
    tiles,
  };
}

/** The categories the palette offers, in order, with their tiles. */
export function paletteCategoriesFor(): ResolvedPaletteCategory[] {
  return PALETTE_LAYOUT.categories.map(resolve);
}

/** Whether the palette offers category `id`. */
export function paletteCategoryOffered(id: string): boolean {
  // Stickers are the Icons category's Stickers side, where a layout offers them.
  if (id === 'stickers')
    return PALETTE_LAYOUT.categories.some((e) => e.id === 'icons' && e.stickers);
  return PALETTE_LAYOUT.categories.some((e) => e.id === id);
}

import type { ShapeKind } from '@liveplanner/project';
import { lucideStickyNote } from '@liveworkspace/icons/lucide';
import { Glyph } from '@liveplanner/ui';
import { PLAN_TILES } from './palette-plan-tiles';

// Every palette tile glyph is drawn at this size (docs/specs/004-interface-design/iconography.md), so a strip of
// tiles reads as one set.
export const TILE_GLYPH_PX = 18;

// Lucide's sticky-note as its two paths: the note body takes the paper fill, the corner fold does not.
const pathD = (i: number) => {
  const p = lucideStickyNote[i];
  if (p?.t !== 'path') throw new Error('lucideStickyNote: expected a path');
  return p.d;
};
const lucideStickyNotePaths = { body: pathD(0), fold: pathD(1) };

// The tile catalogue: every tile a Plan surface offers as one data entry (label, glyph, tinting flags, and the
// action that places it). Plan shows no palette (docs/specs/026-plan/plan-mode.md "No palette"): a Dashboard slot's
// Add to Slot (SlotFillPicker) renders these tiles, so a tile is defined once and never drifts between the places it
// shows.
//
// Pure data: a flat catalogue, exempt from the file-size target (see
// AGENTS.md) — extend it in place rather than splitting it.

export type PaletteTileSection =
  // A board per preset (docs/specs/026-plan/plan-mode.md "Starting a board").
  | 'plan-boards'
  // Plan views (docs/specs/026-plan/plan-views.md): metrics and visualisations.
  | 'plan-metrics'
  | 'plan-visualisations'
  // A Dashboard's Embed File and Title (docs/specs/026-plan/plan-tabs.md), on a Dashboard tab alone.
  | 'dashboard-layout'
  | 'dashboard-tabs'
  // A Dashboard's written cards (Status, Checklist, Key Date, Links), on a Dashboard tab alone.
  | 'dashboard-cards'
  | 'plan-sheets'
  // The sticky note, a Dashboard slot's Utilities.
  | 'tools';

// What clicking (or drag-dropping) the tile does. 'shape' descriptors also
// drive the tile's drag-to-place payload + pending-draw highlight; the
// singleton tools map one-to-one onto the editor's add-handlers.
type PaletteTileAction =
  | {
      type: 'shape';
      kind: ShapeKind;
      // Plan board preset, or a Dashboard choice (a view, a sheet, a tab, a card).
      plan?: string;
    }
  | { type: 'sticky' };

export type PaletteTileDef = {
  // Stable id: the Search panel and the dashboard's slot picker address tiles by it, so renaming one means renaming
  // it there too.
  id: string;
  section: PaletteTileSection;
  label: string;
  // Overrides the caption derived from `label` where that runs too long
  // for the tile (see IconButton).
  caption?: string;
  description: string;
  // A short line rendered UNDER the tile in list layouts (the Tools tab).
  // Separate from `description`, which is the fuller hover card / search text:
  // this one has to fit a palette-width row, so it is a clause, not a
  // sentence, and it says what the tool IS rather than how to use it.
  blurb?: string;
  icon: React.ReactNode;
  shortcut?: string;
  // IconButton flags (docs/specs/008-canvas/canvas-and-palette.md theme tinting): `filled` tiles preview the
  // theme's element fill; `noTint` tiles keep fixed colours.
  filled?: boolean;
  noTint?: boolean;
  // Greyed out with its reason (no press, no drag, the reason in its hover card).
  disabled?: { reason: string };
  action: PaletteTileAction;
};

export const PALETTE_TILES: PaletteTileDef[] = [
  {
    id: 'tools:sticky',
    blurb: 'A coloured note card',
    section: 'tools',
    label: 'Add Sticky Note',
    caption: 'Note',
    description: 'Sticky note for short annotations.',
    shortcut: 'N',
    noTint: true,
    action: { type: 'sticky' },
    icon: (
      // The note keeps its paper colour (noTint): Lucide sticky-note, body filled.
      <Glyph size={TILE_GLYPH_PX} units={24}>
        <path d={lucideStickyNotePaths.body} fill="rgb(254 243 199)" />
        <path d={lucideStickyNotePaths.fold} />
      </Glyph>
    ),
  },
  // Plan (docs/specs/026-plan/plan-mode.md): boards by preset, cards by item type.
  ...PLAN_TILES,
];

export function tileById(id: string): PaletteTileDef | undefined {
  return PALETTE_TILES.find((t) => t.id === id);
}

/** A Plan category's tiles: the ones of that section, in catalogue order. */
export function tilesForCategory(categoryId: PaletteTileSection): PaletteTileDef[] {
  return PALETTE_TILES.filter((t) => t.section === categoryId);
}

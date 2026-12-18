'use client';

import type { PendingDraw } from '@/lib/draw-mode';
import { PaletteTileGrid, type PaletteTileActions } from './PaletteTileGrid';
import { ShapesCategoryTab } from './ShapesCategoryTab';
import { PaletteToolRows } from './PaletteToolRows';
import type { PaletteTileDef } from './palette-tile-defs';

// The palette's creation-category tab bodies. Every tile is
// a data entry in the shared catalogue (palette-tile-defs.tsx) rendered
// through PaletteTileGrid. Each body is how its category is PRESENTED (a grid, or rows with a
// blurb); which tiles it holds is the palette layout's call (palette-layouts.ts), handed in
// as `tiles`. The search-driven Icons category has its own file since it owns its search state.

type TabProps = {
  pendingDraw: PendingDraw | null | undefined;
  actions: PaletteTileActions;
  // The category's tiles, in order (palette-layouts).
  tiles: PaletteTileDef[];
};

// Shapes as a gallery (docs/specs/008-canvas/canvas-and-palette.md "Shapes category"): a side switch beside its
// search, the side's shapes in a grid as wide as its host, and one search over every side.
export function PaletteShapesTab({ pendingDraw, actions, tiles }: TabProps) {
  return (
    <ShapesCategoryTab
      tiles={tiles}
      renderTiles={(shown) => (
        <PaletteTileGrid tiles={shown} actions={actions} pendingDraw={pendingDraw} fill />
      )}
    />
  );
}

// The wordy elements (docs/specs/010-palette/palette-top-level-categories.md): Text, Sticky Note, Pointer Note.
export function PaletteWriteTab({ pendingDraw, actions, tiles }: TabProps) {
  return <PaletteToolRows tiles={tiles} actions={actions} pendingDraw={pendingDraw} />;
}

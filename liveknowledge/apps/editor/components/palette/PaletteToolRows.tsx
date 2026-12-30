'use client';

import { createPaletteToolRows } from '@liveworkspace/workbench/components/palette/PaletteToolRows';
import { setPaletteDragPreview } from '@liveworkspace/document-editor/lib/palette-drag-preview';
import type { PendingDraw } from '@/lib/draw-mode';
import type { PaletteTileDef } from './palette-tile-defs';
import { tileDragStart } from './palette-tile-drag';
import { tileActive, tileHandler, type PaletteTileActions } from './PaletteTileGrid';

// The Tools tab's list layout (docs/specs/008-canvas/canvas-and-palette.md), shared by the editors and bound to this
// one's tiles (it hides none).
export const { PaletteToolRows } = createPaletteToolRows<
  PaletteTileDef,
  PaletteTileActions & { hasImage?: boolean },
  PendingDraw
>({
  tileActive,
  tileHandler,
  visibleTiles: (tiles) => tiles,
  tileDragStart,
  setPaletteDragPreview,
});

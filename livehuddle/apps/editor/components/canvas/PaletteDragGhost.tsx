'use client';

import { createPaletteDragGhost } from '@liveworkspace/workbench/components/canvas/PaletteDragGhost';
import { ShapeGlyph } from '@/components/primitives/shape-icon';
import { previewsItself } from '@/components/canvas/collab/PlacementPreview';
import { usePaletteDragPreview, usePaletteDragSnap } from '@/lib/palette-drag-preview';

// A placed piece, or a sized one with art (a Room), previews itself (PlacementPreview,
// docs/specs/010-palette/palette-drag-ghost.md "Placed pieces preview themselves"), so it has no ghost.
function useGhostedPreview() {
  const preview = usePaletteDragPreview();
  return preview && !previewsItself(preview.kind) ? preview : null;
}

// Drag-to-add ghost (docs/specs/010-palette/palette-drag-ghost.md), shared by the editors and bound to this one's
// drag preview and shape glyphs.
export const PaletteDragGhost = createPaletteDragGhost({
  usePaletteDragPreview: useGhostedPreview,
  usePaletteDragSnap,
  ShapeGlyph,
});

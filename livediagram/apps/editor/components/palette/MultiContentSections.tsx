import type { TextSize } from '@livediagram/document';
import type { ColourPalette } from '@/components/palette/context-menu-input-rows';
import { ColourRow, TextToggle } from '@/components/palette/context-menu-rows';
import { createMultiContentSections } from '@liveworkspace/workbench/components/palette/MultiContentSections';
import { useCanvasSurface } from '@liveworkspace/workbench/components/canvas/CanvasSurfaceContext';

// The menu for several's Line, Pointer, Text and Table (docs/specs/008-canvas/canvas-and-palette.md), shared by the
// editors and bound to this one's rows.
export const MultiContentSections = createMultiContentSections<ColourPalette>({
  ColourRow,
  TextToggle,
  useSurface: useCanvasSurface,
  drawnSize: (el: { textSize?: TextSize }) => el.textSize ?? 'sm',
});

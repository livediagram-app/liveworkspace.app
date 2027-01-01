import {
  defaultFillColor,
  defaultStrokeColor,
  defaultTextColor,
  supportsShadow,
} from '@liveplanner/project';
import { createElementColourBorderSections } from '@liveworkspace/workbench/components/palette/ElementColourBorderSections';
import { BorderControls } from '@/components/palette/BorderControls';
import type { ColourPalette } from '@/components/palette/context-menu-input-rows';
import { ColourRow } from '@/components/palette/context-menu-rows';
import { FinishSection } from '@liveworkspace/workbench/components/palette/FinishSection';
import { useCanvasSurface } from '@/components/canvas/CanvasSurfaceContext';
import { useNoTextContrast } from '@liveworkspace/workbench/components/palette/style-section-parts';
import { useCoversCanvas } from '@/hooks/plan/plan-cover-store';

// The element menu's Colours, Border, Shadow and Finish (docs/specs/008-canvas/canvas-and-palette.md), shared by the
// editors and bound to this one's rows and colours.
export const ElementColourBorderSections = createElementColourBorderSections<
  ColourPalette,
  undefined
>({
  ColourRow,
  BorderControls,
  FinishSection,
  useSurface: useCanvasSurface,
  useTextContrast: useNoTextContrast,
  defaultFillColor,
  defaultStrokeColor,
  defaultTextColor,
  supportsShadow,
  // A board, view or Sheet covering the canvas casts no shadow anyone sees: none offered (plan-board.md "Maximised board").
  useShadowUnseen: useCoversCanvas,
});

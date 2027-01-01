import {
  defaultFillColor,
  defaultStrokeColor,
  defaultTextColor,
  supportsShadow,
} from '@livedocuments/document';
import { createElementColourBorderSections } from '@liveworkspace/workbench/components/palette/ElementColourBorderSections';
import { BorderControls } from '@liveworkspace/document-editor/components/palette/BorderControls';
import type { ColourPalette } from '@/components/palette/context-menu-input-rows';
import { ColourRow } from '@/components/palette/context-menu-rows';
import { FinishSection } from '@liveworkspace/workbench/components/palette/FinishSection';
import { useCanvasSurface } from '@liveworkspace/workbench/components/canvas/CanvasSurfaceContext';
import type { TextContrastProbe } from '@/lib/text-contrast-probe';
import { useTextContrast } from '@/hooks/ui/useTextContrast';

// The element menu's Colours, Border, Shadow and Finish (docs/specs/008-canvas/canvas-and-palette.md), shared by the
// editors and bound to this one's rows and colours.
export const ElementColourBorderSections = createElementColourBorderSections<
  ColourPalette,
  TextContrastProbe[]
>({
  ColourRow,
  BorderControls,
  FinishSection,
  useSurface: useCanvasSurface,
  useTextContrast,
  defaultFillColor,
  defaultStrokeColor,
  defaultTextColor,
  supportsShadow,
});

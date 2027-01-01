import {
  defaultFillColor,
  defaultStrokeColor,
  defaultTextColor,
  supportsShadow,
} from '@liveplanner/project';
import { createMultiStyleSections } from '@liveworkspace/workbench/components/palette/MultiStyleSections';
import { AnimationSections } from '@/components/palette/AnimationSections';
import { IconSizeTiles, IconWeightTiles } from '@/components/palette/context-menu-tiles';
import { BorderControls } from '@/components/palette/BorderControls';
import type { ColourPalette } from '@/components/palette/context-menu-input-rows';
import type { EditorContextMenuProps } from '@/components/palette/EditorContextMenu.types';
import { ColourRow } from '@/components/palette/context-menu-rows';
import { FinishSection } from '@liveworkspace/workbench/components/palette/FinishSection';
import { useCanvasSurface } from '@/components/canvas/CanvasSurfaceContext';
import { useNoTextContrast } from '@liveworkspace/workbench/components/palette/style-section-parts';

// The menu for several: its Colours, Border, looks and motion (docs/specs/008-canvas/canvas-and-palette.md), shared by
// the editors and bound to this one's rows and colours.
export const MultiStyleSections = createMultiStyleSections<
  ColourPalette,
  undefined,
  EditorContextMenuProps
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
  AnimationSections,
  IconSizeTiles,
  IconWeightTiles,
  drawsAsIcon: (el) => el.shape === 'icon',
});

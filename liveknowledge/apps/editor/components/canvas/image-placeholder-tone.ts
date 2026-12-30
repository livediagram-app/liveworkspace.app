import type { CanvasSurface } from '@liveworkspace/element-model/colour-math';
import {
  neutralPlaceholderTones,
  themedPlaceholderTone,
  type PlaceholderThemeInk,
  type PlaceholderTone,
} from '@liveworkspace/workbench/components/canvas/image-placeholder-look';
import { BRAND_RAMP } from '@liveknowledge/ui';

// The empty image placeholder in this app's brand (the look itself is every editor's one copy,
// @liveworkspace/workbench/components/canvas/image-placeholder-look).
export const IMAGE_PLACEHOLDER_TONE = neutralPlaceholderTones(BRAND_RAMP);

/** The empty placeholder's colours on `surface` paper: the theme's where it has some, else slate. */
export function imagePlaceholderTone(
  surface: CanvasSurface,
  theme: PlaceholderThemeInk | null,
): PlaceholderTone {
  return theme ? themedPlaceholderTone(surface, theme) : IMAGE_PLACEHOLDER_TONE[surface];
}

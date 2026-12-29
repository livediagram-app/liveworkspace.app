'use client';

import { createPreviewLook } from '@liveworkspace/workbench/components/palette/preview-look';
import type { PreviewLook } from '@/lib/diagram-previews';

// The look the Concepts gallery's previews are drawn in (lib/diagram-previews, docs/specs/010-palette/
// palette-top-level-categories.md "Concepts is a gallery of previews"), so a card shows what lands on THIS tab.
// Given by the canvas host, which holds the tab; only the look's own fields, kept while they are unchanged, so an edit to the tab's
// elements never reaches the palette (the shared preview-look). Outside an editor it is a Default tab.
/** The fields a look is drawn in, and so its identity (lib/diagram-previews keys its cache on them). Here, not with
 *  the pictures, so the look stays in the first load while the renderer does not. */
export const PREVIEW_LOOK_FIELDS = [
  'theme',
  'backgroundColor',
  'backgroundPattern',
  'patternColor',
  'backgroundOpacity',
  'font',
  'finish',
  'defaultTextSize',
] as const satisfies readonly (keyof PreviewLook)[];

export const {
  PreviewLookProvider: DiagramPreviewLookProvider,
  usePreviewLook: useDiagramPreviewLook,
} = createPreviewLook<PreviewLook>(PREVIEW_LOOK_FIELDS);

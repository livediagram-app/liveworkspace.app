'use client';

import { createPreviewLook } from '@liveworkspace/workbench/components/palette/preview-look';
import type { PreviewLook } from '@/lib/diagram-previews';

// The active tab's look, for the Diagrams gallery's previews (lib/diagram-previews, docs/specs/010-palette/
// palette-top-level-categories.md "Diagrams"): its scheme, canvas and type, so a card shows what lands on THIS tab.
// Given by the canvas host, which holds the tab; only the look's own fields, kept while they are unchanged, so an edit
// to the tab's elements never reaches the palette (the shared preview-look). Outside an editor it is a Default tab.
export const {
  PreviewLookProvider: DiagramPreviewLookProvider,
  usePreviewLook: useDiagramPreviewLook,
} = createPreviewLook<PreviewLook>([
  'theme',
  'backgroundColor',
  'backgroundPattern',
  'patternColor',
  'backgroundOpacity',
  'font',
  'finish',
  'defaultTextSize',
]);

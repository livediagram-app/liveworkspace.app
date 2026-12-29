'use client';

import { createPreviewLook } from '@liveworkspace/workbench/components/palette/preview-look';
import { PREVIEW_LOOK_FIELDS, type PreviewLook } from '@/lib/diagram-previews';

// The look the Concepts gallery's previews are drawn in (lib/diagram-previews, docs/specs/010-palette/
// palette-top-level-categories.md "Concepts is a gallery of previews"), so a card shows what lands on THIS tab.
// Given by the canvas host, which holds the tab and the knowledgebase's theme; only the look's own fields, kept while they are unchanged, so an edit to the tab's
// elements never reaches the palette (the shared preview-look). Outside an editor it is a Default tab.
export const {
  PreviewLookProvider: DiagramPreviewLookProvider,
  usePreviewLook: useDiagramPreviewLook,
} = createPreviewLook<PreviewLook>(PREVIEW_LOOK_FIELDS);

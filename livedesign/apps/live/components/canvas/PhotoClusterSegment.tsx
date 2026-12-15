'use client';

import { lucideImage } from '@liveworkspace/icons/lucide';
import { lucideGlyph } from '@livedesign/ui';
import {
  CORNER_ORDER,
  type ClusterTool,
} from '@liveworkspace/workbench/components/chrome/cluster-tools';

const PhotoIcon = lucideGlyph(lucideImage, 16);
const LINE = "The photo's layers, adjustments and history.";

// The Photo panel (docs/specs/031-photo/photo-pages.md "The Photo panel"): a corner tool
// (liveworkspace/docs/specs/004-index/footer-tools-menu.md "The corner's buttons are tools"), offered and pinned by
// default while a photo page is in focus, right of Contents in the pinned bar; its press opens the panel (Layers, Adjust, History) over it.
export function photoClusterTool(panel: {
  open: boolean;
  onToggle: (button: HTMLElement) => void;
}): ClusterTool {
  return {
    id: 'photo-panel',
    label: 'Photo',
    description: LINE,
    icon: <PhotoIcon />,
    cornerOrder: CORNER_ORDER.pages + 1,
    // One frame with the other page tools, no hairline between them, as the pages strip was.
    seam: 'pages',
    ...panel,
    segment: {
      label: 'Photo',
      name: 'Photo',
      hoverTitle: 'Photo',
      hoverDescription: LINE,
      dataTourId: 'photo-panel-button',
    },
  };
}

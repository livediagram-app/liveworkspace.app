'use client';

import { lucideSquareDashedMousePointer } from '@liveworkspace/icons/lucide';
import { lucideGlyph } from '@livedesign/ui';
import {
  CORNER_ORDER,
  type ClusterTool,
} from '@liveworkspace/workbench/components/chrome/cluster-tools';

const InspectIcon = lucideGlyph(lucideSquareDashedMousePointer, 16);
const LINE =
  'Click any element to see its size, spacing, colours and type, copy them as CSS, and export it.';

// Inspect (docs/specs/007-editor/wireframe-pages.md "Inspect"): a corner tool
// (liveworkspace/docs/specs/004-index/footer-tools-menu.md "The corner's buttons are tools"), offered and pinned by default on a wireframe tab, for every
// role. Pressed, it holds the canvas in the Inspect tool and opens its panel; pressed again, it goes back to Select.
export function inspectClusterTool({
  active,
  onToggle,
}: {
  active: boolean;
  onToggle: () => void;
}): ClusterTool {
  return {
    id: 'inspect',
    label: 'Inspect',
    description: LINE,
    icon: <InspectIcon />,
    cornerOrder: CORNER_ORDER.pages + 2,
    // One frame with the other page tools, no hairline between them, as the pages strip was.
    seam: 'pages',
    open: active,
    onToggle: () => onToggle(),
    segment: {
      label: 'Inspect',
      name: 'Inspect',
      hoverTitle: 'Inspect',
      hoverDescription: LINE,
      dataTourId: 'inspect-button',
    },
  };
}

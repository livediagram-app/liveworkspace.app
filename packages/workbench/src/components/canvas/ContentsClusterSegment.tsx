'use client';

import { lucideListOrdered } from '@liveworkspace/icons/lucide';
import { lucideGlyph } from '@liveworkspace/ui';
import { CORNER_ORDER, type ClusterTool } from '../chrome/cluster-tools';

const ContentsIcon = lucideGlyph(lucideListOrdered, 16);
const LINE = 'Every page of this tab: jump to one, or add a page.';

// Contents, in Pages mode (docs/specs/007-editor/pages-mode.md "Contents"): every page of the tab one press away, for
// every role. A corner tool (liveworkspace/docs/specs/004-index/footer-tools-menu.md "The corner's buttons are tools";
// Work Tracker 1845): in Tools' Canvas group, pinned by default while it is not docked, so its button leads the pinned
// bar's page tools as it led the pages strip. Named beside its icon on a wide desktop; its icon alone on a phone.
export function contentsClusterTool(panel: {
  open: boolean;
  onToggle: (button: HTMLElement) => void;
}): ClusterTool {
  return {
    id: 'contents',
    label: 'Contents',
    description: LINE,
    icon: <ContentsIcon />,
    cornerOrder: CORNER_ORDER.pages,
    // One frame with the other page tools, no hairline between them, as the pages strip was.
    seam: 'pages',
    ...panel,
    segment: {
      label: 'Contents',
      name: 'Contents',
      hoverTitle: 'Contents',
      hoverDescription: LINE,
      dataTourId: 'contents',
    },
  };
}

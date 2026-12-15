'use client';

import { lucideWorkflow } from '@liveworkspace/icons/lucide';
import { lucideGlyph } from '@livedesign/ui';
import {
  CORNER_ORDER,
  type ClusterTool,
} from '@liveworkspace/workbench/components/chrome/cluster-tools';
import { toggleFlowView, useFlowView } from '@/lib/flow-view-store';

const FlowIcon = lucideGlyph(lucideWorkflow, 16);
const LINE = 'Draw an arrow from each linked element to the screen it goes to.';

// The Flow view's switch (docs/specs/007-editor/wireframe-pages.md "Flow view"): a corner tool
// (liveworkspace/docs/specs/004-index/footer-tools-menu.md "The corner's buttons are tools"), offered and pinned by
// default on a wireframe tab, for every role and on a phone, after Inspect. Pressed while the canvas draws an arrow from each linked element to
// its screen. Null where the tab offers none.
export function useFlowClusterTool(offered: boolean): ClusterTool | null {
  const on = useFlowView();
  if (!offered) return null;
  return {
    id: 'flow-view',
    label: 'Flow View',
    shortLabel: 'Flow',
    description: LINE,
    icon: <FlowIcon />,
    cornerOrder: CORNER_ORDER.pages + 3,
    // One frame with the other page tools, no hairline between them, as the pages strip was.
    seam: 'pages',
    open: on,
    onToggle: () => toggleFlowView(),
    segment: {
      label: 'Flow View',
      name: 'Flow',
      hoverTitle: 'Flow View',
      hoverDescription: LINE,
      dataTourId: 'flow-view-button',
      toggle: true,
    },
  };
}

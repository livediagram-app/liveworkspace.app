'use client';

import { useSyncExternalStore } from 'react';
import { TidyUpIcon } from '@livediagram/ui';
import { LayersStackIcon } from '@liveworkspace/workbench/components/panels/layers-panel-icons';
import { MagnifierIcon } from '@/components/palette/palette-icons';
import { formatMagnification } from '@/lib/magnifier-config';
import { magnifierStore, type MagnifierStore } from '@/lib/magnifier-store';
import {
  CORNER_ORDER,
  type ClusterTool,
} from '@liveworkspace/workbench/components/chrome/cluster-tools';

// livediagram's corner buttons as tools (liveworkspace/docs/specs/004-index/footer-tools-menu.md "The corner's buttons
// are tools"; Work Tracker 1845): Tidy Up, Layers and the Magnifier's control are in Tools, pinnable, and start pinned
// where and when their buttons showed, so the corner looks as it did until someone unpins one. Each keeps its segment
// (its name, hover card and tour anchor) as its pinned button. Tidy Up and Layers open inside Tools, as every tool does
// (footer-tools-menu.md "A tool drawn by its editor"): the canvas chrome draws their bodies there (ToolViewPortal).

type Panel = { open: boolean; onToggle: (button: HTMLElement) => void };

const TIDY_LINE = 'Lay this tab out again in one press.';
const LAYERS_LINE = "Show this tab's layers.";
const MAGNIFIER_LINE = "Change the lens's magnification, size and shape.";

/** Tidy Up (docs/specs/008-canvas/layout-cleanup.md "The Tidy Up button"): Diagram mode's, an Editor's. */
export function tidyUpClusterTool(): ClusterTool {
  return {
    id: 'tidy-up',
    label: 'Tidy Up',
    shortLabel: 'Tidy',
    description: TIDY_LINE,
    icon: <TidyUpIcon />,
    cornerOrder: CORNER_ORDER.tidyUp,
    inTools: true,
    segment: {
      label: 'Tidy',
      name: 'Tidy',
      hoverTitle: 'Tidy',
      hoverDescription: TIDY_LINE,
      dataTourId: 'tidy-up',
    },
  };
}

/** Layers (docs/specs/006-document/layers.md): every mode's, an Editor's. */
export function layersClusterTool(): ClusterTool {
  return {
    id: 'layers',
    label: 'Layers',
    description: LAYERS_LINE,
    icon: <LayersStackIcon />,
    cornerOrder: CORNER_ORDER.layers,
    inTools: true,
    segment: {
      label: 'Open Layers',
      name: 'Layers',
      hoverTitle: 'Open Layers',
      hoverDescription: LAYERS_LINE,
    },
  };
}

/** The Magnifier's control (docs/specs/008-canvas/magnifier.md "The settings popover"): while the Magnifier is on, its
 *  glyph and, on a wide desktop, the current magnification. Null while it is off. */
export function useMagnifierClusterTool(
  panel: Panel | null,
  store: MagnifierStore = magnifierStore,
): ClusterTool | null {
  const { zoom } = useSyncExternalStore(store.subscribe, store.get, store.get);
  if (!panel) return null;
  const shown = formatMagnification(zoom);
  return {
    id: 'magnifier',
    label: 'Magnifier',
    description: MAGNIFIER_LINE,
    icon: <MagnifierIcon size={18} />,
    cornerOrder: CORNER_ORDER.magnifier,
    ...panel,
    segment: {
      label: `Magnifier settings, ${shown}`,
      name: shown,
      hoverTitle: 'Magnifier',
      hoverDescription: MAGNIFIER_LINE,
      dataTourId: 'magnifier-settings',
    },
  };
}

// The chrome's props (CanvasChrome): Canvas's own, plus the dock, zoom and marquee state the Canvas keeps.
import type { Dispatch, SetStateAction } from 'react';
import type { MarqueeState } from '@liveworkspace/workbench/components/canvas/MarqueeRect';
import type { ReadableStore } from '@liveworkspace/workbench/lib/state-store';
import type { CanvasProps } from '@/components/canvas/Canvas.types';
import type { DockAnchor, DockPanel } from '@/hooks/canvas/useDockPopovers';

export type CanvasChromeProps = CanvasProps & {
  // The sweep's rect, read only by the marquee rectangle (docs/specs/008-canvas/canvas-performance.md).
  marquee: ReadableStore<MarqueeState | null>;
  activeDockPanel: DockPanel | null;
  setActiveDockPanel: Dispatch<SetStateAction<DockPanel | null>>;
  activeDockAnchor: DockAnchor | null;
  setActiveDockAnchor: Dispatch<SetStateAction<DockAnchor | null>>;
  handleDockButtonClick: (id: DockPanel, button: HTMLElement, above?: boolean) => void;
  handleZoomIn: () => void;
  handleZoomOut: () => void;
  handleSetZoom: (zoom: number) => void;
};

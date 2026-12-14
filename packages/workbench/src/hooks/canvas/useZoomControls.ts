'use client';

// The discrete zoom-button handlers (the +/- steps and the preset levels
// in the canvas corner chrome), lifted out of Canvas. Pinch + wheel zoom
// are handled separately (useCanvasPinchZoom / the wheel listener); this
// is just the buttons, clamped to the shared zoom bounds. Given the editor's
// viewport store, a press eases to its step (liveworkspace/docs/specs/011-workbench/smooth-zoom.md).

import { useMemo, type Dispatch, type SetStateAction } from 'react';
import { workbench } from '../../bindings';
import { zoomSmoothly } from '../../lib/smooth-zoom';
import type { ViewportStore } from '../../lib/viewport-store';
import { ZOOM_MIN } from '../../lib/zoom-range';

const ZOOM_STEP = 0.1;
// Up to the canvas's zoom ceiling now (the `zoomMax` binding).
const clampZoom = (z: number) => Math.max(ZOOM_MIN, Math.min(workbench.zoomMax(), z));

// Steps are updaters, applied to the zoom as it is when pressed: the handlers depend on no zoom value,
// so they keep their identity across zooms (docs/specs/008-canvas/blueprints/viewport-store.md).
// With the store, a step is taken from the zoom an ease is heading to, so quick presses land where they always did.
export function useZoomControls(
  setZoomNow: Dispatch<SetStateAction<number>>,
  store?: ViewportStore | null,
) {
  return useMemo(() => {
    const setZoom = store
      ? (next: SetStateAction<number>) => zoomSmoothly(store, next)
      : setZoomNow;
    return {
      zoomIn: () => {
        setZoom((z) => clampZoom(z + ZOOM_STEP));
        workbench.track('Canvas', 'Zoomed', 'In');
      },
      zoomOut: () => {
        setZoom((z) => clampZoom(z - ZOOM_STEP));
        workbench.track('Canvas', 'Zoomed', 'Out');
      },
      // Jump straight to a preset level (the hover popover on the zoom
      // percentage button: 25% … 150%).
      setZoomTo: (z: number) => {
        setZoom(clampZoom(z));
        workbench.track('Canvas', 'Zoomed', 'Preset');
      },
    };
  }, [setZoomNow, store]);
}

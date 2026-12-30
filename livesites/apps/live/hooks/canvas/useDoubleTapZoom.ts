'use client';

import { useCallback, useEffect, useRef, type Ref } from 'react';
import { doubleTapFitsTab, doubleTapZoomView } from '@liveworkspace/workbench/lib/double-tap-zoom';
import { glideViewport, type ViewPose } from '@liveworkspace/workbench/lib/viewport-glide';
import type { ViewportStore } from '@liveworkspace/workbench/lib/viewport-store';
import { track } from '@/lib/telemetry';
import { useLatest } from '@liveworkspace/workbench/hooks/ui/useLatest';

// The canvas's own view: its origin at 100%.
const EMPTY_TAB_VIEW: ViewPose = { zoom: 1, offset: { x: 0, y: 0 } };

// A finger's double-tap on the empty canvas at `at` (canvas coords): zooms in on it, or right after a double-tap
// zoomed in, goes back out to the tab's opening view.
type DoubleTapZoom = (at: { x: number; y: number }) => void;

// Double-tap to zoom (docs/specs/008-canvas/canvas-and-palette.md "Double-tap to zoom"): glides the view so the
// double-tapped canvas point sits in the middle of the canvas at the next zoom (lib/double-tap-zoom), then out again
// on the next double-tap. A double-tap mid-glide takes over from wherever the last has got to.
export function useDoubleTapZoom(
  mainRef: Ref<HTMLElement>,
  viewport: ViewportStore,
  tabId: string | undefined,
): DoubleTapZoom {
  const cancel = useRef<(() => void) | null>(null);
  // The tab the last double-tap zoomed in on, if the double-tap after it has not fitted back out yet: a new tab
  // starts afresh.
  const zoomedInOn = useRef<string | undefined | null>(null);
  const latest = useLatest(tabId);
  // Gone with the canvas: no frame writes to the view after it.
  useEffect(() => () => cancel.current?.(), []);
  const glide = useCallback(
    (to: ViewPose) => {
      cancel.current?.();
      cancel.current = glideViewport(viewport.get(), to, {
        zoom: viewport.setZoom,
        offset: viewport.setOffset,
      });
    },
    [viewport],
  );
  const onCanvas = useCallback(
    (at: { x: number; y: number }) => {
      const node = mainRef && 'current' in mainRef ? mainRef.current : null;
      if (!node) return;
      const id = latest.current;
      const zoom = viewport.get().zoom;
      const fit = zoomedInOn.current === id ? EMPTY_TAB_VIEW : null;
      if (doubleTapFitsTab(zoomedInOn.current === id, zoom, fit)) {
        glide(fit!);
        zoomedInOn.current = null;
        track('Canvas', 'Zoomed', 'DoubleTapFit');
        return;
      }
      // offsetWidth/Height, the canvas's own size, as centreOn reads it (hooks/canvas/useEditorViewport).
      glide(doubleTapZoomView(at, zoom, { width: node.offsetWidth, height: node.offsetHeight }));
      zoomedInOn.current = id;
      track('Canvas', 'Zoomed', 'DoubleTap');
    },
    [mainRef, viewport, glide, latest],
  );
  return onCanvas;
}

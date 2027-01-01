// Viewport state for the canvas: the workbench's view and moves (hooks/canvas/useCanvasView), with a Space's own fits:
// at once, or glided to from the walk.
import type { Selection } from '@liveworkspace/workbench/lib/selection-store';
import { useCallback, useRef } from 'react';
import { isBoxed, type Element, type Tab } from '@livehuddle/document';
import { viewIsCentredOn } from '@/lib/focus-audience';
import { tabFitView } from '@/lib/tab-fit-view';
import {
  useCanvasView,
  useCanvasViewReaders,
  useCentredView,
  useFitToBounds,
  useScrollIntoView,
  type CanvasView,
} from '@liveworkspace/workbench/hooks/canvas/useCanvasView';
import { useRevealNewElement } from '@liveworkspace/workbench/hooks/canvas/useRevealNewElement';
import { useLatest } from '@liveworkspace/workbench/hooks/ui/useLatest';
import { glideViewport, VIEW_GLIDE_MS } from '@liveworkspace/workbench/lib/viewport-glide';

type EditorViewportDeps = {
  activeTab: Tab;
  // The selection, read when the board changes: a freshly added element scrolls into view on mobile
  // (the add handlers select what they create, in the same event, so the store already holds it).
  readSelection: () => Selection;
};

type EditorViewportApi = CanvasView & {
  // Canvas-coord position of the viewport centre, used as the drop
  // point for "add a shape from the palette".
  getViewportCenter: () => { x: number; y: number };
  // Canvas-coord rectangle on screen now; null before the canvas mounts. A paste
  // whose usual spot is off-screen lands in the middle of it.
  getViewportCanvasRect: () => { x: number; y: number; width: number; height: number } | null;
  // Re-fit every boxed element on the active tab into the
  // viewport. Idempotent (the lastFittedTabRef gate in
  // editor-page.tsx still controls WHEN this runs).
  fitToScreen: () => void;
  // The same fit, glided to over `ms` from wherever the view is (an Editor switching from Walk to Edit,
  // docs/specs/008-canvas/avatar-mode.md "The Edit | Walk toggle"); lands at once under reduced motion.
  glideToFit: (ms?: number) => void;
  // Frame an ARBITRARY rectangle (a room, a selection) rather than the whole tab.
  fitToBounds: (
    bbox: { x: number; y: number; w: number; h: number },
    opts?: { maxZoom?: number; padding?: number },
  ) => void;
  // Pan (and zoom out if needed) until the given canvas-coord bounds
  // are fully on screen. Used by the mobile add-element reveal and the
  // keyboard traversal's focus-follows-selection (docs/specs/004-interface-design/canvas-accessibility.md). With
  // `center: true` it always centres the bounds in the visible band
  // instead of the minimal edge-pull pan.
  scrollIntoView: (
    bx: number,
    by: number,
    bw: number,
    bh: number,
    // `sideMargin` (screen px) widens the side band to clear the floating
    // panels, for reveals that should land in the open canvas. Capped at a quarter of the
    // canvas so a narrow window still has a band to reveal into.
    opts?: { center?: boolean; sideMargin?: number },
  ) => void;
  // Centre a canvas point, keeping our own zoom (docs/specs/012-collaboration/bring-focus.md).
  centreOn: (at: { x: number; y: number }) => void;
  // Is that point already in the middle of this view?
  isCentredOn: (at: { x: number; y: number }) => boolean;
};

const boxToReveal = (el: Element) => (isBoxed(el) ? el : null);

export function useEditorViewport(deps: EditorViewportDeps): EditorViewportApi {
  const view = useCanvasView();
  const { setViewportOffset, setViewportZoom, zoomRef, viewportOffsetRef, canvasMainRef } = view;
  // The helpers below are stable across renders and always read the latest tab.
  const depsRef = useLatest(deps);
  const { getViewportCenter, getViewportCanvasRect } = useCanvasViewReaders(view);
  const scrollIntoView = useScrollIntoView(view);
  useRevealNewElement(deps, scrollIntoView, boxToReveal);

  // The glide to a fit still on its way (Walk to Edit's), held until its last frame has drawn: a fit that lands at
  // once stops it, or a late frame of it would put back the view it was heading to.
  const fitGlideRef = useRef<{ cancel: () => void } | null>(null);
  const fitToScreen = useCallback(() => {
    const { activeTab } = depsRef.current;
    const view = tabFitView(canvasMainRef.current, activeTab.elements);
    if (!view) return;
    // A fit lands at once, so a glide still on its way stops here: its last frames would put back the older view
    // it was heading to.
    fitGlideRef.current?.cancel();
    fitGlideRef.current = null;
    setViewportZoom(view.zoom);
    setViewportOffset(view.offset);
  }, [canvasMainRef, depsRef, setViewportOffset, setViewportZoom]);
  const glideToFit = useCallback(
    (ms: number = VIEW_GLIDE_MS) => {
      const { activeTab } = depsRef.current;
      const view = tabFitView(canvasMainRef.current, activeTab.elements);
      if (!view) return;
      fitGlideRef.current?.cancel();
      // In flight from here until its last frame lands (at once for a glide of no time, or under reduced motion).
      const glide = { cancel: () => {} };
      fitGlideRef.current = glide;
      glide.cancel = glideViewport(
        { zoom: zoomRef.current, offset: viewportOffsetRef.current },
        view,
        {
          zoom: setViewportZoom,
          offset: setViewportOffset,
          // A glide that is stopped never lands, and every new fit stops the one before it: this is the current one.
          landed: () => {
            fitGlideRef.current = null;
          },
        },
        ms,
      );
    },
    [canvasMainRef, depsRef, setViewportOffset, setViewportZoom, viewportOffsetRef, zoomRef],
  );

  const { centreOn, isCentredOn } = useCentredView(view, viewIsCentredOn);
  const fitToBounds = useFitToBounds(view);

  return {
    ...view,
    getViewportCenter,
    getViewportCanvasRect,
    fitToScreen,
    glideToFit,
    fitToBounds,
    centreOn,
    isCentredOn,
    scrollIntoView,
  };
}

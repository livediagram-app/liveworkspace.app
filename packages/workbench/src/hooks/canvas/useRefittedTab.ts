// Fits of the open tab (docs/specs/008-canvas/minimap.md "Fit leaves the Map clear"): the view a fit lands on is
// remembered, so the Map showing up after it fits again.
import { useCallback, useEffect, useRef, type RefObject } from 'react';
import { sameView } from '../../lib/editor-viewport-defaults';
import { onMapShown } from '../../lib/fit-clear-of-panel';
import type { ViewPose } from '../../lib/viewport-glide';
import type { CanvasView } from './useCanvasView';

type OpenTab<E> = { activeTab: { id: string; elements: E[] } };

/** The view each kind of fit lands on, or null with nothing to fit; the same object every render. */
export type FitViews<K extends string, E> = Readonly<
  Record<K, (canvas: HTMLElement | null, elements: E[]) => ViewPose | null>
>;

/** Applies a fit of a kind the editor names, and leaves it there: a canvas whose fits no Map moves. */
export function useFittedTab<K extends string, E>(
  { canvasMainRef, setViewportOffset, setViewportZoom }: CanvasView,
  depsRef: RefObject<OpenTab<E>>,
  views: FitViews<K, E>,
): (kind: K) => void {
  return useCallback(
    (kind: K) => {
      const view = views[kind](canvasMainRef.current, depsRef.current.activeTab.elements);
      if (!view) return;
      setViewportZoom(view.zoom);
      setViewportOffset(view.offset);
    },
    [canvasMainRef, depsRef, setViewportOffset, setViewportZoom, views],
  );
}

/** Applies a fit of a kind the editor names, and again when the Map shows up while the view is still that fit's. */
export function useRefittedTab<K extends string, E>(
  { canvasMainRef, setViewportOffset, setViewportZoom, viewportOffsetRef, zoomRef }: CanvasView,
  depsRef: RefObject<OpenTab<E>>,
  views: FitViews<K, E>,
): (kind: K) => void {
  // The view the last fit landed on, and what it fitted: the Map showing up later fits again only while the view is
  // still this one and the tab still holds what it did (a Map that shows as the fourth element lands moves nothing).
  // `kind` says which view it was, so the refit lands on the same kind.
  const lastFitRef = useRef<{ view: ViewPose; tabId: string; count: number; kind: K } | null>(null);
  const applyFit = useCallback(
    (kind: K) => {
      const { activeTab } = depsRef.current;
      const view = views[kind](canvasMainRef.current, activeTab.elements);
      if (!view) return;
      lastFitRef.current = { view, tabId: activeTab.id, count: activeTab.elements.length, kind };
      setViewportZoom(view.zoom);
      setViewportOffset(view.offset);
    },
    [canvasMainRef, depsRef, setViewportOffset, setViewportZoom, views],
  );
  // docs/specs/008-canvas/minimap.md "Fit leaves the Map clear": a template's fit runs before the Map has a box.
  useEffect(
    () =>
      onMapShown(() => {
        // Looked at a frame later, so a fit on its way in the same frame has landed.
        requestAnimationFrame(() => {
          const last = lastFitRef.current;
          const { activeTab } = depsRef.current;
          const now = { zoom: zoomRef.current, offset: viewportOffsetRef.current };
          if (
            last &&
            last.tabId === activeTab.id &&
            last.count === activeTab.elements.length &&
            sameView(last.view, now)
          )
            applyFit(last.kind);
        });
      }),
    [depsRef, applyFit, zoomRef, viewportOffsetRef],
  );
  return applyFit;
}

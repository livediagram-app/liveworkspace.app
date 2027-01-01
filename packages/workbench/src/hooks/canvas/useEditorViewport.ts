// Viewport state for the canvas: pan offset, zoom level, the element every measurement reads through, and the moves
// that aim it (fit, frame, reveal, focus). The parts are hooks of their own (useCanvasView, useRefittedTab,
// useRevealNewElement, useFocusGlide), which livediagram's, livehuddle's and livesites' own useEditorViewport put
// together their way; this is the one the pages editors and liveplanner share.
import { useCallback, type RefObject } from 'react';
import type { Selection } from '../../lib/selection-store';
import type { ViewPose } from '../../lib/viewport-glide';
import type { ViewportStore } from '../../lib/viewport-store';
import { useLatest } from '../ui/useLatest';
import {
  openingViewportStore,
  useCanvasView,
  useCanvasViewReaders,
  useFitToBounds,
  useScrollIntoView,
  type CanvasView,
  type FitToBounds,
  type ScrollIntoView,
} from './useCanvasView';
import { useFocusGlide } from './useFocusGlide';
import type { FitViews } from './useRefittedTab';
import { useRevealNewElement } from './useRevealNewElement';

type Box = { x: number; y: number; width: number; height: number };

type EditorViewportDeps<E> = {
  activeTab: { id: string; elements: E[] };
  // The selection, read when the board changes: a freshly added element scrolls into view on mobile.
  readSelection: () => Selection;
};

export type EditorViewportApi = CanvasView & {
  getViewportCenter: () => { x: number; y: number };
  getViewportCanvasRect: () => Box | null;
  // Re-fit every boxed element on the active tab into the viewport. Idempotent (the lastFittedTabRef gate in
  // editor-page.tsx still controls WHEN this runs).
  fitToScreen: () => void;
  // Focus: glide to fit an element, or out to the whole tab when it is already fitted.
  focusOn: (bbox: { x: number; y: number; w: number; h: number }, maxZoom?: number) => void;
  // Frame an ARBITRARY rectangle rather than the whole tab: what someone we follow sees, a slide, a changeset.
  fitToBounds: FitToBounds;
  // Pan (and zoom out if needed) until the given canvas-coord bounds are fully on screen. Used by the mobile
  // add-element reveal and the keyboard traversal's focus-follows-selection
  // (docs/specs/004-interface-design/canvas-accessibility.md).
  scrollIntoView: ScrollIntoView;
};

export type EditorViewportConfig<E> = {
  /** The view that fits a tab's elements in the canvas, or null with nothing to fit. */
  tabFitView: (canvas: HTMLElement | null, elements: E[]) => ViewPose | null;
  /** How a fit is applied: useRefittedTab where the Map can cover one, else useFittedTab. */
  useTabFit: (
    view: CanvasView,
    depsRef: RefObject<EditorViewportDeps<E>>,
    views: FitViews<'fit', E>,
  ) => (kind: 'fit') => void;
  /** The box to bring into view for an element just added on a phone; null leaves the view alone. */
  boxToReveal: (element: E) => Box | null;
  /** The box round everything on the tab, or null with nothing on it. */
  boundsOf: (elements: E[]) => Box | null;
  /** The view's store, where it is not a free canvas's: handed the selection as it is when read. */
  createStore?: (readSelection: () => Selection) => ViewportStore;
};

/** The viewport hook, made once per editor at module scope. */
export function createEditorViewport<E extends { id: string }>({
  tabFitView,
  useTabFit,
  boxToReveal,
  boundsOf,
  createStore = openingViewportStore,
}: EditorViewportConfig<E>) {
  const fitViews: FitViews<'fit', E> = { fit: tabFitView };
  function useEditorViewport(deps: EditorViewportDeps<E>): EditorViewportApi {
    // The helpers below are stable across renders and always read the latest tab.
    const depsRef = useLatest(deps);
    const view = useCanvasView(() => createStore(() => depsRef.current.readSelection()));
    const { getViewportCenter, getViewportCanvasRect } = useCanvasViewReaders(view);
    const scrollIntoView = useScrollIntoView(view);
    useRevealNewElement(deps, scrollIntoView, boxToReveal);
    const applyFit = useTabFit(view, depsRef, fitViews);
    const fitToScreen = useCallback(() => applyFit('fit'), [applyFit]);
    const { focusOn, stopGlide } = useFocusGlide(view, depsRef, boundsOf);
    const fitToBounds = useFitToBounds(view, stopGlide);
    return {
      ...view,
      focusOn,
      getViewportCenter,
      getViewportCanvasRect,
      fitToScreen,
      fitToBounds,
      scrollIntoView,
    };
  }
  return useEditorViewport;
}

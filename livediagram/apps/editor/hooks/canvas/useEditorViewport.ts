// Viewport state for the canvas: the workbench's view and moves (hooks/canvas/useCanvasView), with this editor's own
// landing views, its structures' starters and its frames clear of a panel.
import type { Selection } from '@liveworkspace/workbench/lib/selection-store';
import { useCallback, useEffect, useEffectEvent, useRef } from 'react';
import { isBoxed, type Element, type Tab } from '@livediagram/document';
import { viewIsCentredOn } from '@/lib/focus-audience';
import { revealFrame } from '@/lib/reveal-frame';
import { landedStarterRoot, takeLandedStarter } from '@/lib/starter-landing';
import { tabFitView } from '@/lib/tab-fit-view';
import { tabOpeningView, templateOpeningView } from '@/lib/tab-opening-view';
import { bandBeside, type ScreenBand } from '@/lib/view-band';
import {
  useCanvasView,
  useCanvasViewReaders,
  useCentredView,
  useScrollIntoView,
  type CanvasView,
} from '@liveworkspace/workbench/hooks/canvas/useCanvasView';
import { useRefittedTab } from '@liveworkspace/workbench/hooks/canvas/useRefittedTab';
import { useLatest } from '@liveworkspace/workbench/hooks/ui/useLatest';
import { OVERVIEW_ZOOM_BREAKPOINT_PX } from '@liveworkspace/workbench/lib/editor-viewport-defaults';
import type { ScreenBox } from '@liveworkspace/workbench/lib/fit-clear-of-panel';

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
  // The view a tab lands on by itself (a tab entry, a template, an import): Fit to Screen, except on a phone, where
  // it focuses on the main element (docs/specs/008-canvas/canvas-and-palette.md "On a phone the opening view focuses
  // on the main element"). Explicit fits stay `fitToScreen`.
  landOnTab: () => void;
  // The view a template lands on: Fit to Screen, except on a phone, where a template too big to read fitted opens
  // fitted to its width, title first (canvas-and-palette.md "On a phone a template opens fitted").
  landOnTemplate: () => void;
  // Frame an ARBITRARY rectangle. Presenting a slide (docs/specs/012-collaboration/presentation-mode.md) needs this:
  // the deck decides what is on screen, so the box to fit is the slide's
  // rather than the whole tab's.
  fitToBounds: (
    bbox: { x: number; y: number; w: number; h: number },
    opts?: { maxZoom?: number; padding?: number; clearOf?: ScreenBox | null },
  ) => void;
  // Pan (and zoom out if needed) until the given canvas-coord bounds
  // are fully on screen. Used by the mobile add-element reveal and the
  // keyboard traversal's focus-follows-selection (docs/specs/004-interface-design/canvas-accessibility.md). With
  // `center: true` it always centres the bounds in the visible band
  // instead of the minimal edge-pull pan; the vote-results walkthrough
  // (docs/specs/012-collaboration/session-tools.md) uses that so every reviewed pick lands mid-screen.
  scrollIntoView: (
    bx: number,
    by: number,
    bw: number,
    bh: number,
    // `sideMargin` (screen px) widens the side band to clear the floating
    // panels, for reveals that should land in the open canvas (a grown mind
    // node, docs/specs/009-elements/mind-node.md "Following the growth"). Capped at a quarter of the
    // canvas so a narrow window still has a band to reveal into. `avoid` (screen px) is a panel over the canvas
    // (Diagram Check's Tools): the band becomes the largest strip it leaves free (lib/view-band.ts).
    opts?: { center?: boolean; sideMargin?: number; avoid?: ScreenBand },
  ) => void;
  // Centre a canvas point, keeping our own zoom (docs/specs/012-collaboration/bring-focus.md).
  centreOn: (at: { x: number; y: number }) => void;
  // Is that point already in the middle of this view?
  isCentredOn: (at: { x: number; y: number }) => boolean;
};

// The views a fit lands on: Fit to Screen, a tab's landing, a template's landing.
const FIT_VIEWS = {
  fit: tabFitView,
  landing: tabOpeningView,
  template: templateOpeningView,
} as const;

export function useEditorViewport(deps: EditorViewportDeps): EditorViewportApi {
  const view = useCanvasView();
  const { setViewportOffset, setViewportZoom, canvasMainRef } = view;
  // The helpers below are stable across renders and always read the latest tab.
  const depsRef = useLatest(deps);
  const { getViewportCenter, getViewportCanvasRect } = useCanvasViewReaders(view);
  const revealInBand = useScrollIntoView(view);
  // A panel over the canvas (Diagram Check's Tools): the band is the largest strip it leaves free.
  const scrollIntoView = useCallback<EditorViewportApi['scrollIntoView']>(
    (bx, by, bw, bh, opts) => {
      const avoid = opts?.avoid;
      revealInBand(bx, by, bw, bh, {
        ...opts,
        ...(avoid ? { narrow: (band) => bandBeside(band, avoid) } : {}),
      });
    },
    [revealInBand],
  );

  // Mobile: when a new element is added (the add handlers select it),
  // scroll it into view if it isn't fully visible. Tracks the id set so a
  // move / resize / remote change doesn't trigger it.
  const prevIdsRef = useRef<Set<string>>(new Set());
  const offFirstRunRef = useRef(true);
  // The scroll is the response, not a trigger: an effect event.
  const scrollToNew = useEffectEvent((x: number, y: number, w: number, h: number) =>
    scrollIntoView(x, y, w, h),
  );
  useEffect(() => {
    const els = deps.activeTab.elements;
    const ids = new Set(els.map((el) => el.id));
    const prev = prevIdsRef.current;
    prevIdsRef.current = ids;
    // Seed on the first run (tab load) without scrolling.
    if (offFirstRunRef.current) {
      offFirstRunRef.current = false;
      return;
    }
    // A landed starter is selected whole (Work Tracker 1984): its first node stands for it in the multi-selection.
    const { selectedId, multiSelectedIds } = deps.readSelection();
    const root = landedStarterRoot();
    const sel = selectedId ?? (root && multiSelectedIds.has(root) ? root : null);
    if (!sel || prev.has(sel) || !ids.has(sel)) return;
    // A structure's starter (lib/starter-landing, Work Tracker 1978): the whole of it, on every screen, so no report
    // or branch lands clipped at the edge.
    const starter = takeLandedStarter(sel);
    if (starter) {
      const box = boxAround(els.filter((e) => starter.has(e.id)));
      if (box) scrollToNew(box.x, box.y, box.width, box.height);
      return;
    }
    if (window.innerWidth > OVERVIEW_ZOOM_BREAKPOINT_PX) return;
    const el = els.find((e) => e.id === sel);
    if (!el || !isBoxed(el)) return;
    scrollToNew(el.x, el.y, el.width, el.height);
  }, [deps.activeTab.elements, deps]);

  const applyFit = useRefittedTab(view, depsRef, FIT_VIEWS);
  const fitToScreen = useCallback(() => applyFit('fit'), [applyFit]);
  const landOnTab = useCallback(() => applyFit('landing'), [applyFit]);
  const landOnTemplate = useCallback(() => applyFit('template'), [applyFit]);
  const { centreOn, isCentredOn } = useCentredView(view, viewIsCentredOn);

  // Frame an ARBITRARY rectangle, which is what presenting a slide needs
  // (docs/specs/012-collaboration/presentation-mode.md): the deck decides what is on screen, so the box to fit is the
  // slide's, not the tab's. Same maths as fitToScreen, which is now the
  // special case "fit everything on this tab".
  const fitToBounds = useCallback(
    (
      bbox: { x: number; y: number; w: number; h: number },
      // `clearOf`: a panel over the canvas (screen px from its top-left) the frame keeps clear of, beside or
      // above it (lib/reveal-frame.ts).
      opts?: { maxZoom?: number; padding?: number; clearOf?: ScreenBox | null },
    ) => {
      const node = canvasMainRef.current;
      if (!node || bbox.w <= 0 || bbox.h <= 0) return;
      // offsetWidth/Height, NOT getBoundingClientRect: the latter reports the
      // TRANSFORMED box, and presenting (docs/specs/012-collaboration/presentation-mode.md) animates the canvas surface
      // with a scale on entry. Measuring mid-animation therefore fitted the
      // slide to a shrunken viewport, and it painted off-centre by exactly the
      // difference once the animation finished. The layout size is what the
      // slide will actually occupy.
      const rect = { width: node.offsetWidth, height: node.offsetHeight };
      const { zoom, offset } = revealFrame(
        rect,
        { x: bbox.x, y: bbox.y, width: bbox.w, height: bbox.h },
        opts?.clearOf ?? null,
        opts,
      );
      setViewportZoom(zoom);
      setViewportOffset(offset);
    },
    [canvasMainRef, setViewportOffset, setViewportZoom],
  );

  return {
    ...view,
    getViewportCenter,
    getViewportCanvasRect,
    fitToScreen,
    landOnTab,
    landOnTemplate,
    fitToBounds,
    centreOn,
    isCentredOn,
    scrollIntoView,
  };
}

// The box around the boxed elements among `els` (a starter's arrows are pinned between its nodes); null for none.
function boxAround(
  els: readonly Element[],
): { x: number; y: number; width: number; height: number } | null {
  const boxes = els.filter(isBoxed);
  if (boxes.length === 0) return null;
  const left = Math.min(...boxes.map((b) => b.x));
  const top = Math.min(...boxes.map((b) => b.y));
  const right = Math.max(...boxes.map((b) => b.x + b.width));
  const bottom = Math.max(...boxes.map((b) => b.y + b.height));
  return { x: left, y: top, width: right - left, height: bottom - top };
}

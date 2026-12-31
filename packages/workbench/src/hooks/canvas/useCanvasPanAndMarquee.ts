'use client';

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type RefObject,
  type SetStateAction,
} from 'react';
import { isPressableControl } from '@liveworkspace/ui';
import { beginCanvasGesture } from '../../lib/canvas-gesture';
import { anyModalOpen } from '../../lib/modal-guard';
import { landZoomEase } from '../../lib/smooth-zoom';
import { createStateStore, type ReadableStore } from '../../lib/state-store';
import { isTypingTarget } from '../../lib/typing-target';
import { useLatest } from '../ui/useLatest';
import { useViewportStoreIfAny } from './useViewportStore';

// Pan + marquee gesture machinery, each product's docs/specs/008-canvas/canvas-and-palette.md. The
// three concerns this hook owns:
//
//   - Pan state. The pointerdown handler in Canvas writes `pan`
//     with the gesture start coords; this hook's effect attaches
//     window-level move + up listeners that translate the cursor
//     delta into a viewport-offset update + signal "moved" via the
//     supplied ref so the Canvas pointerdown can distinguish
//     click-to-deselect from real pan.
//
//   - Marquee state. Stored in client (screen) coords; the
//     pointerup effect runs the rect-vs-element intersection in
//     canvas-coords and reports the hit set up via
//     `onSelectMarquee`. Sub-4-pixel marquees collapse to a plain
//     deselect (matches the user's expectation that a tiny stray
//     drag isn't a selection gesture).
//
//   - Space-held modifier. Document-level keydown / keyup listener
//     flips a ref that the Canvas's pointerdown handler reads to
//     decide pan vs marquee when the canvas tool is otherwise
//     "select" (mirrors Figma / Excalidraw's hold-space-to-pan).

/** Whether an event is the gesture's own pointer's. One with no id (a synthetic mouse event) is taken as its own. */
const isOwnPointer = (e: PointerEvent, pointerId: number | undefined): boolean =>
  pointerId === undefined || e.pointerId === undefined || e.pointerId === pointerId;

export type PanState = {
  startClientX: number;
  startClientY: number;
  startOffsetX: number;
  startOffsetY: number;
  movedRef: { current: boolean };
  // What a press that never moved does instead of deselecting: it selects an element too big to drag on a phone
  // (docs/specs/008-canvas/canvas-and-palette.md "Touch (iOS / iPad)").
  onTap?: () => void;
  // The pointer that started the pan: only its moves pan and only its release or cancel ends it, never another finger
  // resting on a panel. Unset follows any pointer.
  pointerId?: number;
};

export type MarqueeState = {
  startX: number;
  startY: number;
  currentX: number;
  currentY: number;
  // Shift with Select on a whiteboard (livediagram's docs/specs/023-draw-mode/draw-mode.md "Selecting"): the box adds
  // to the selection, and a click toggles `clickTarget` (the element pressed) instead of deselecting.
  additive?: boolean;
  clickTarget?: string | null;
  // The pointer that sweeps it, as a pan's.
  pointerId?: number;
};

type Point = { x: number; y: number };

/** What a pan and a sweep read of the canvas they are on. A canvas with nothing to sweep up leaves out the last four:
 *  its sweep lets go of the selection, as a plain press does. */
export type PanAndMarqueeInput<E> = {
  viewportZoom: number;
  setViewportOffset: (offset: { x: number; y: number }) => void;
  elements?: readonly E[];
  // Canvas wrapper ref (the panned + zoomed transform target). Used
  // at marquee-up time to compute the intersection rect in
  // canvas-coords via getBoundingClientRect.
  wrapperRef?: RefObject<HTMLDivElement | null>;
  // Called when a pan ended without movement (a plain click) and
  // when a marquee was too small to count as a selection. Drives
  // the canvas-empty deselect path.
  onDeselect: () => void;
  onSelectMarquee?: (hits: Set<string>) => void;
  // For an additive marquee: toggle one element, and read what is selected now.
  onShiftSelect?: (id: string) => void;
  currentSelection?: () => Set<string>;
  // Suppresses pointer-driven pan updates while a 2-finger pinch is
  // active so the pan and pinch hooks don't fight over viewportOffset.
  isPinchingRef?: RefObject<boolean>;
  // Whether held Space is a pan here at all. A knowledgebase page has no view to pan
  // (docs/specs/030-knowledgebase/page-surface.md "No zoom and no panning"): Space is left to the page, which
  // scrolls on it, except while a drawing zone is being edited. Absent, it is on.
  spacePan?: boolean;
};

type Api = {
  pan: PanState | null;
  setPan: (next: PanState | null) => void;
  // Whether a sweep is on. Its rect, which changes on every frame of it, is in `marqueeStore`, read only by the
  // marquee rectangle (docs/specs/008-canvas/canvas-performance.md "A sweep moves one layer").
  marquee: boolean;
  marqueeStore: ReadableStore<MarqueeState | null>;
  setMarquee: (next: SetStateAction<MarqueeState | null>) => void;
  // `spaceHeldRef.current === true` while the user holds Space and
  // the document focus isn't in an input. Canvas's pointerdown
  // reads this to decide pan vs marquee.
  spaceHeldRef: RefObject<boolean>;
  // The same, as state, for what render shows (the canvas cursor).
  spaceHeld: boolean;
};

/** The box round a straight arrow, from end to end. */
export const segmentBounds = (from: Point, to: Point) => ({
  x: Math.min(from.x, to.x),
  y: Math.min(from.y, to.y),
  width: Math.abs(to.x - from.x),
  height: Math.abs(to.y - from.y),
});

export type PanAndMarqueeDeps<E> = {
  /** Each element's box in canvas coords, for a sweep to hold whole: a segment's own bounds, a turned element's drawn
   *  ones; null for one a sweep never takes. Made once per sweep. */
  sweptBounds: (
    elements: readonly E[],
  ) => (element: E) => (Point & { width: number; height: number }) | null;
  /** A client point in canvas coords, inside the canvas's drawn box. */
  pointerToCanvas: (clientX: number, clientY: number, rect: DOMRect, zoom: number) => Point;
  /** Turns a screen move, over the zoom, into the pan's, where the canvas can be seen at an angle. */
  panMove?: (move: Point) => Point;
  /** Whether a pan started as a zoom still eases lands the zoom first. */
  landsZoomEase: boolean;
};

/** The pan and marquee hook, made once per editor at module scope. */
export function createCanvasPanAndMarquee<E extends { id: string }>({
  sweptBounds,
  pointerToCanvas,
  panMove = (move) => move,
  landsZoomEase,
}: PanAndMarqueeDeps<E>) {
  function useCanvasPanAndMarquee(deps: PanAndMarqueeInput<E>): Api {
    const [pan, setPanState] = useState<PanState | null>(null);
    // A zoom still easing lands on its step first, and the pan starts from the landed view
    // (liveworkspace/docs/specs/011-workbench/smooth-zoom.md).
    const viewportStore = useViewportStoreIfAny();
    const setPan = useCallback(
      (next: PanState | null) => {
        const shift = landsZoomEase && next && viewportStore ? landZoomEase(viewportStore) : null;
        setPanState(
          next && shift
            ? {
                ...next,
                startOffsetX: next.startOffsetX + shift.x,
                startOffsetY: next.startOffsetY + shift.y,
              }
            : next,
        );
      },
      [viewportStore],
    );
    // The sweep's rect lives outside React (docs/specs/008-canvas/canvas-performance.md "A sweep moves one layer"): a
    // frame of the sweep writes it and renders only the marquee rectangle, never the canvas. React holds only whether
    // a sweep is on, which changes twice a sweep.
    const [marqueeStore] = useState(() => createStateStore<MarqueeState | null>(null));
    const [marqueeing, setMarqueeing] = useState(false);
    const setMarquee = useCallback(
      (next: SetStateAction<MarqueeState | null>) => {
        marqueeStore.set(next);
        setMarqueeing(marqueeStore.get() !== null);
      },
      [marqueeStore],
    );
    // The caller passes a fresh `deps` object literal every render. Keep it
    // in a ref (refreshed each render) so the pan / marquee effects can
    // depend ONLY on the gesture state (`pan` / `marquee`) and still read
    // the latest deps. Depending on `deps` directly re-ran the effects on
    // every render; paired with the move handler's setViewportOffset that
    // tripped React's "Maximum update depth exceeded" loop (re-subscribe →
    // setState → re-render → re-subscribe).
    const depsRef = useLatest(deps);

    // The canvas gestures (docs/specs/008-canvas/canvas-performance.md): open while a pan or a
    // marquee is held, keyed on presence so a marquee's per-frame updates open nothing new.
    const panning = pan !== null;
    useEffect(() => (panning ? beginCanvasGesture('pan') : undefined), [panning]);
    useEffect(() => (marqueeing ? beginCanvasGesture('marquee') : undefined), [marqueeing]);

    // Held-Space modifier turns canvas drag into a pan instead of a
    // marquee. Tracked via a ref so the pointerdown handler always
    // sees the current value without re-binding when state changes,
    // and mirrored in state for the cursor render reads.
    const spaceHeldRef = useRef(false);
    const [spaceHeld, setSpaceHeld] = useState(false);
    useEffect(() => {
      const down = (e: KeyboardEvent) => {
        if (e.code !== 'Space') return;
        // Read when the key comes (the ref holds the latest), so the listener is bound once.
        const { spacePan } = depsRef.current;
        if (spacePan === false) return;
        if (isTypingTarget(e.target, { select: false })) return;
        // Space presses a focused button or ticks a box (and belongs to an open dialog): never taken for
        // the pan, which would also stop the control from working.
        if (isPressableControl(e.target) || anyModalOpen()) return;
        // Stop the page from scroll-jumping while space is held over
        // the canvas. Doesn't affect inputs because we return above
        // for those.
        e.preventDefault();
        spaceHeldRef.current = true;
        setSpaceHeld(true);
      };
      const up = (e: KeyboardEvent) => {
        if (e.code !== 'Space') return;
        spaceHeldRef.current = false;
        setSpaceHeld(false);
      };
      // Space released while the window was not focused never reaches `up`: let go on blur, or pan mode
      // would stay stuck on.
      const release = () => {
        spaceHeldRef.current = false;
        setSpaceHeld(false);
      };
      document.addEventListener('keydown', down);
      document.addEventListener('keyup', up);
      window.addEventListener('blur', release);
      return () => {
        document.removeEventListener('keydown', down);
        document.removeEventListener('keyup', up);
        window.removeEventListener('blur', release);
      };
    }, [depsRef]);

    useEffect(() => {
      if (!pan) return;
      // Coalesce offset commits to one per animation frame. pointermove
      // fires faster than React can paint, and committing viewportOffset
      // synchronously on every event drove a re-render storm that, with
      // the canvas's layout-effect-positioned overlays re-measuring each
      // time, tripped React's "Maximum update depth exceeded". Writing
      // the latest target to a ref and flushing it from a single rAF
      // commits at most once per frame, OUTSIDE the pointermove handler's
      // synchronous flush, which breaks the cascade and smooths panning.
      let rafId: number | null = null;
      let pending: { x: number; y: number } | null = null;
      const flush = () => {
        rafId = null;
        if (pending) depsRef.current.setViewportOffset(pending);
      };
      // A second finger made it a pinch, which owns the view from there
      // (docs/specs/008-canvas/canvas-and-palette.md "Touch (iOS / iPad)"): the pan ends, never a tap,
      // and never writes the view it had worked out before the pinch.
      const endedByPinch = () => {
        if (!depsRef.current.isPinchingRef?.current) return false;
        setPanState(null);
        return true;
      };
      const onMove = (e: PointerEvent) => {
        if (endedByPinch()) return;
        if (!isOwnPointer(e, pan.pointerId)) return;
        const d = depsRef.current;
        // The click-vs-pan judgment is a HAND-motion question, so it uses
        // raw screen px (like the marquee's click test below) — judging
        // the zoom-divided delta made jitter read as a pan at low zoom
        // (click-to-deselect broke) and small real pans read as clicks at
        // high zoom (deliberate pans deselected).
        const rawDx = e.clientX - pan.startClientX;
        const rawDy = e.clientY - pan.startClientY;
        if (Math.abs(rawDx) > 3 || Math.abs(rawDy) > 3) pan.movedRef.current = true;
        // Pan offset is stored in canvas-coords; mouse delta is
        // screen-coords. Divide by zoom so a 100px screen drag
        // produces 100/zoom canvas-pixels of pan.
        const move = panMove({ x: rawDx / d.viewportZoom, y: rawDy / d.viewportZoom });
        pending = { x: pan.startOffsetX + move.x, y: pan.startOffsetY + move.y };
        if (rafId === null) rafId = requestAnimationFrame(flush);
      };
      const onUp = (e: PointerEvent) => {
        if (endedByPinch()) return;
        if (!isOwnPointer(e, pan.pointerId)) return;
        // Land on the final pointer position even if it arrived in the
        // same frame as a pending rAF (which the cleanup cancels).
        if (pending) depsRef.current.setViewportOffset(pending);
        if (!pan.movedRef.current) (pan.onTap ?? depsRef.current.onDeselect)();
        setPanState(null);
      };
      // A pointer the system took back (a touch interrupted) ends with `pointercancel` and no `pointerup`: the pan
      // stops where it got to and is no tap, rather than following a pointer with no button held.
      const onCancel = (e: PointerEvent) => {
        if (!isOwnPointer(e, pan.pointerId)) return;
        if (pending) depsRef.current.setViewportOffset(pending);
        setPanState(null);
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onCancel);
      return () => {
        if (rafId !== null) cancelAnimationFrame(rafId);
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onCancel);
      };
    }, [depsRef, pan]);

    // Marquee drag: track the current pointer position and, on
    // release, convert the screen-coord rect to canvas coords and
    // test each element's bounding box for intersection. Sub-4-pixel
    // marquees are treated as plain clicks (just deselect).
    useEffect(() => {
      if (!marqueeing) return;
      // Coalesce marquee updates to one commit per animation frame, same
      // as the pan handler above: a synchronous setMarquee per pointermove
      // re-rendered the whole canvas layer per event, which pointer
      // hardware fires faster than paint.
      let rafId: number | null = null;
      let pending: { x: number; y: number } | null = null;
      const flush = () => {
        rafId = null;
        const pos = pending;
        if (pos) marqueeStore.set((m) => (m ? { ...m, currentX: pos.x, currentY: pos.y } : null));
      };
      // A pinch ends the marquee too, with the selection as it was.
      const endedByPinch = () => {
        if (!depsRef.current.isPinchingRef?.current) return false;
        setMarquee(null);
        return true;
      };
      const onMove = (e: PointerEvent) => {
        if (endedByPinch()) return;
        if (!isOwnPointer(e, marqueeStore.get()?.pointerId)) return;
        pending = { x: e.clientX, y: e.clientY };
        if (rafId === null) rafId = requestAnimationFrame(flush);
      };
      const onUp = (e: PointerEvent) => {
        if (endedByPinch()) return;
        if (!isOwnPointer(e, marqueeStore.get()?.pointerId)) return;
        const base = marqueeStore.get();
        if (!base) return;
        // Land on the final pointer position even if it's still pending
        // in an uncommitted rAF (which the cleanup cancels).
        const m = pending ? { ...base, currentX: pending.x, currentY: pending.y } : base;
        const d = depsRef.current;
        if (!d.onSelectMarquee) {
          d.onDeselect();
          setMarquee(null);
          return;
        }
        const dragWidth = Math.abs(m.currentX - m.startX);
        const dragHeight = Math.abs(m.currentY - m.startY);
        if (dragWidth < 4 && dragHeight < 4) {
          if (m.additive) {
            if (m.clickTarget) d.onShiftSelect?.(m.clickTarget);
          } else d.onDeselect();
          setMarquee(null);
          return;
        }
        const wrapper = d.wrapperRef?.current;
        if (wrapper) {
          const rect = wrapper.getBoundingClientRect();
          // Wrapper has `transform: scale(z) translate(ox, oy)` with
          // origin: center. getBoundingClientRect returns the
          // post-transform box, which ALREADY accounts for the
          // translate. Working through the matrix:
          //   screen.x = rect.left + z * cx
          // so the inverse is (screen.x - rect.left) / z (no extra
          // `- ox`). The old version subtracted the offset on top of
          // the rect that already had it baked in, throwing
          // intersection bounds off by the pan amount and making the
          // marquee silently miss every element on a panned canvas.
          // Marquee start + current are two screen points; convert both with the
          // shared transform (same one Canvas.tsx's pointer handlers use), then
          // take their bounding box.
          const start = pointerToCanvas(m.startX, m.startY, rect, d.viewportZoom);
          const current = pointerToCanvas(m.currentX, m.currentY, rect, d.viewportZoom);
          const minX = Math.min(start.x, current.x);
          const maxX = Math.max(start.x, current.x);
          const minY = Math.min(start.y, current.y);
          const maxY = Math.max(start.y, current.y);
          const hits = new Set<string>();
          const boundsOf = sweptBounds(d.elements ?? []);
          // Containment, not intersection: the element must be FULLY
          // enclosed by the marquee to be selected (the user has to
          // sweep right over it, not just clip an edge).
          for (const el of d.elements ?? []) {
            const b = boundsOf(el);
            if (!b) continue;
            if (b.x >= minX && b.x + b.width <= maxX && b.y >= minY && b.y + b.height <= maxY) {
              hits.add(el.id);
            }
          }
          if (m.additive) for (const id of d.currentSelection?.() ?? []) hits.add(id);
          d.onSelectMarquee(hits);
        }
        setMarquee(null);
      };
      // Taken back by the system (`pointercancel`): the marquee ends there and the selection stays as it was.
      const onCancel = (e: PointerEvent) => {
        if (!isOwnPointer(e, marqueeStore.get()?.pointerId)) return;
        setMarquee(null);
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onCancel);
      return () => {
        if (rafId !== null) cancelAnimationFrame(rafId);
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onCancel);
      };
    }, [depsRef, marqueeing, marqueeStore, setMarquee]);

    return {
      pan,
      setPan,
      marquee: marqueeing,
      marqueeStore,
      setMarquee,
      spaceHeldRef,
      spaceHeld,
    };
  }

  return useCanvasPanAndMarquee;
}

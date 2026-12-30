'use client';

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type RefObject,
  type SetStateAction,
} from 'react';
import { landZoomEase } from '@liveworkspace/workbench/lib/smooth-zoom';
import { useViewportStoreIfAny } from '@liveworkspace/workbench/hooks/canvas/useViewportStore';
import { beginCanvasGesture } from '@liveworkspace/workbench/lib/canvas-gesture';
import { useLatest } from '@liveworkspace/workbench/hooks/ui/useLatest';
import { createStateStore, type ReadableStore } from '@liveworkspace/workbench/lib/state-store';
import { isPressableControl } from '@livesites/ui';
import { anyModalOpen } from '@liveworkspace/workbench/lib/modal-guard';
import { isTypingTarget } from '@liveworkspace/workbench/lib/typing-target';

// Pan + marquee gesture machinery lifted out of Canvas.tsx so the
// component file stays focused on JSX + per-element wiring. The
// three concerns this hook owns:
//
//   - Pan state. The pointerdown handler in Canvas writes `pan`
//     with the gesture start coords; this hook's effect attaches
//     window-level move + up listeners that translate the cursor
//     delta into a viewport-offset update + signal "moved" via the
//     supplied ref so the Canvas pointerdown can distinguish
//     click-to-deselect from real pan.
//
//   - Marquee state. Stored in client (screen) coords; its release
//     lets go of the selection, however far it swept.
//
//   - Space-held modifier. Design-level keydown / keyup listener
//     flips a ref that the Canvas's pointerdown handler reads to
//     decide pan vs marquee when the canvas tool is otherwise
//     "select" (mirrors Figma / Excalidraw's hold-space-to-pan).

/** Whether an event is the gesture's own pointer's. One with no id (a synthetic mouse event) is taken as its own. */
const isOwnPointer = (e: PointerEvent, pointerId: number | undefined): boolean =>
  pointerId === undefined || e.pointerId === undefined || e.pointerId === pointerId;

type PanState = {
  startClientX: number;
  startClientY: number;
  startOffsetX: number;
  startOffsetY: number;
  movedRef: { current: boolean };
  // What a press that never moved does instead of deselecting: selects an element too big to drag on a
  // phone (docs/specs/008-canvas/canvas-and-palette.md "Touch (iOS / iPad)").
  onTap?: () => void;
  // The pointer that started the pan: only its moves pan and only its release or cancel ends it, never another finger
  // resting on a panel. Unset follows any pointer.
  pointerId?: number;
};

type MarqueeState = {
  startX: number;
  startY: number;
  currentX: number;
  currentY: number;
  // The pointer that sweeps it, as a pan's.
  pointerId?: number;
};

type Deps = {
  viewportZoom: number;
  setViewportOffset: (offset: { x: number; y: number }) => void;
  // Called when a pan ended without movement (a plain click) and when a marquee ends.
  onDeselect: () => void;
  // Suppresses pointer-driven pan updates while a 2-finger pinch is
  // active so the pan and pinch hooks don't fight over viewportOffset.
  isPinchingRef?: RefObject<boolean>;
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
  // the site focus isn't in an input. Canvas's pointerdown
  // reads this to decide pan vs marquee.
  spaceHeldRef: RefObject<boolean>;
};

export function useCanvasPanAndMarquee(deps: Deps): Api {
  const [pan, setPanState] = useState<PanState | null>(null);
  // A zoom still easing lands on its step first, and the pan starts from the landed view
  // (liveworkspace/docs/specs/011-workbench/smooth-zoom.md).
  const viewportStore = useViewportStoreIfAny();
  const setPan = useCallback(
    (next: PanState | null) => {
      const shift = next && viewportStore ? landZoomEase(viewportStore) : null;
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
  // sees the current value without re-binding when state changes.
  const spaceHeldRef = useRef(false);
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.code !== 'Space') return;
      if (isTypingTarget(e.target, { select: false })) return;
      // Space presses a focused button or ticks a box (and belongs to an open dialog): never taken for
      // the pan, which would also stop the control from working.
      if (isPressableControl(e.target) || anyModalOpen()) return;
      // Stop the page from scroll-jumping while space is held over
      // the canvas. Doesn't affect inputs because we return above
      // for those.
      e.preventDefault();
      spaceHeldRef.current = true;
    };
    const up = (e: KeyboardEvent) => {
      if (e.code !== 'Space') return;
      spaceHeldRef.current = false;
    };
    // Space released while the window was not focused never reaches `up`: let go on blur, or pan mode
    // would stay stuck on.
    const release = () => {
      spaceHeldRef.current = false;
    };
    document.addEventListener('keydown', down);
    document.addEventListener('keyup', up);
    window.addEventListener('blur', release);
    return () => {
      document.removeEventListener('keydown', down);
      document.removeEventListener('keyup', up);
      window.removeEventListener('blur', release);
    };
  }, []);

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
      // raw screen px (like the marquee's click test below): judging
      // the zoom-divided delta made jitter read as a pan at low zoom
      // (click-to-deselect broke) and small real pans read as clicks at
      // high zoom (deliberate pans deselected).
      const rawDx = e.clientX - pan.startClientX;
      const rawDy = e.clientY - pan.startClientY;
      if (Math.abs(rawDx) > 3 || Math.abs(rawDy) > 3) pan.movedRef.current = true;
      // Pan offset is stored in canvas-coords; mouse delta is
      // screen-coords. Divide by zoom so a 100px screen drag
      // produces 100/zoom canvas-pixels of pan.
      const dx = rawDx / d.viewportZoom;
      const dy = rawDy / d.viewportZoom;
      pending = { x: pan.startOffsetX + dx, y: pan.startOffsetY + dy };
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

  // Marquee drag: track the current pointer position until its release.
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
      // A site has nothing to sweep up: a sweep of any size, like a plain press, lets go of the selection.
      depsRef.current.onDeselect();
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
  };
}

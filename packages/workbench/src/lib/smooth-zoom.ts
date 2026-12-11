// Smooth zoom (liveworkspace/docs/specs/011-workbench/smooth-zoom.md): a mouse wheel's notch, a zoom button and a
// zoom key ease from the zoom on screen to the new step instead of jumping, keeping a point of the canvas still.
// One easer per viewport store, so the wheel, the buttons and the keys retarget the same ease. Each frame is one
// change of the store, as a pinch frame is: no React state, nothing else rendered.

import type { SetStateAction } from 'react';
import { beginCanvasGesture } from './canvas-gesture';
import { prefersReducedMotion } from './motion-preference';
import type { Point, View, ViewportStore } from './viewport-store';

/** How long an ease takes from its latest retarget. */
export const SMOOTH_ZOOM_MS = 180;

/** The wheel's zoom rate: a scroll of this many pixels zooms by e. A notch of 100 px is a step of about 65%. */
export const WHEEL_ZOOM_PX = 200;
// A line and a page in pixels, for a wheel that scrolls in lines (Firefox when asked first) or pages.
const LINE_PX = 100 / 3;
const PAGE_PX = 800;

const CENTRE: Point = { x: 0, y: 0 };

/** What a wheel event carries that tells a mouse's wheel from a trackpad; `wheelDeltaY` is the legacy field. */
export type WheelLike = {
  deltaMode: number;
  deltaX: number;
  deltaY: number;
  wheelDeltaY?: number;
};

// Chromium's legacy delta for a mouse notch is 1.2 times its pixel delta, which it divides by the screen's scale: a
// notch reads 100 px and 120 at 100%, 50 and 60 at 200%, 66.7 and 80 at 150%. Below this many px it could be a
// trackpad's small step, so only a notch this big or bigger is taken by that ratio.
const SCALED_NOTCH_MIN_PX = 25;

/**
 * Whether a wheel event comes from a mouse's wheel rather than a trackpad. A wheel scrolls in lines (Firefox), in
 * notches of 120 on the legacy field, or (Chromium on a scaled screen) a legacy delta of -1.2 times a pixel delta of
 * at least SCALED_NOTCH_MIN_PX; a trackpad scrolls in pixels, often sideways too, and its legacy delta is exactly -3
 * times its pixel delta. Unsure answers false, so a trackpad is never taken for a wheel.
 */
export function isMouseWheel(e: WheelLike): boolean {
  if (e.deltaMode !== 0) return true;
  if (e.deltaX !== 0 || e.deltaY === 0) return false;
  const legacy = e.wheelDeltaY;
  if (typeof legacy !== 'number' || legacy === 0) return false;
  if (legacy === -3 * e.deltaY) return false;
  if (Math.abs(legacy) % 120 === 0) return true;
  return Math.abs(e.deltaY) >= SCALED_NOTCH_MIN_PX && Math.abs(legacy + 1.2 * e.deltaY) <= 1;
}

/**
 * A Ctrl or Cmd wheel's zoom: the factor it asks for (the step it always was) and whether it is a mouse's notch, which
 * eases, rather than a trackpad pinch, which follows the fingers at once. `deltaY` is read before `deltaMode`: read
 * the other way round, Firefox reports the scroll in lines.
 */
export function wheelZoom(e: WheelEvent | WheelLike): { factor: number; notch: boolean } {
  const deltaY = e.deltaY;
  const { deltaMode, deltaX } = e;
  const wheelDeltaY = (e as { wheelDeltaY?: unknown }).wheelDeltaY;
  const px = deltaMode === 1 ? deltaY * LINE_PX : deltaMode === 2 ? deltaY * PAGE_PX : deltaY;
  return {
    factor: Math.exp(-px / WHEEL_ZOOM_PX),
    notch: isMouseWheel({
      deltaMode,
      deltaX,
      deltaY,
      wheelDeltaY: typeof wheelDeltaY === 'number' ? wheelDeltaY : undefined,
    }),
  };
}

/** Ease-out: fast at first, settling into the new zoom. */
export function easeOutCubic(t: number): number {
  const u = 1 - t;
  return 1 - u * u * u;
}

/** The zoom a fraction `t` of the way from `from` to `to`, eased and in log scale (a step in and out feel alike). */
export function zoomBetween(from: number, to: number, t: number): number {
  if (t >= 1) return to;
  if (t <= 0) return from;
  return from * Math.pow(to / from, easeOutCubic(t));
}

/**
 * The view at `zoom` that keeps the canvas point shown at `anchor` in `from` shown there still. `anchor` is in screen
 * px from the canvas wrapper's centre: the transform is `scale(z) translate(t)` about that centre, so a screen point
 * s shows canvas point s / z - t, and holding it gives t2 = s * (1 / z2 - 1 / z1) + t1. The centre (0, 0) keeps the
 * offset as it is.
 */
export function viewAt(from: View, anchor: Point, zoom: number): View {
  const k = 1 / zoom - 1 / from.zoom;
  return {
    zoom,
    offset: { x: anchor.x * k + from.offset.x, y: anchor.y * k + from.offset.y },
  };
}

export type SmoothZoom = {
  /** The zoom the view is heading to: the running ease's target, else the zoom on screen. Steps start from it. */
  target: () => number;
  /**
   * Zooms to `zoom`, keeping the canvas point at `anchor` (screen px from the wrapper's centre; the centre when left
   * out) still. Eased, retargeting a running ease from the view as it stands; at once when `instant` or when the
   * screen asks for less motion, landing a running ease first.
   */
  zoomTo: (zoom: number, anchor?: Point, instant?: boolean) => void;
  /** Lands a running ease on its target now. */
  finish: () => void;
  /** Stops a running ease where it is. */
  stop: () => void;
  running: () => boolean;
};

export type SmoothZoomOptions = {
  durationMs?: number;
  now?: () => number;
  reducedMotion?: () => boolean;
  requestFrame?: (cb: () => void) => number;
  cancelFrame?: (id: number) => void;
};

type Run = {
  from: View;
  to: number;
  anchor: Point;
  start: number;
  // The view this ease wrote last: any other view in the store means something else moved it.
  last: View;
  frame: number | null;
  endGesture: () => void;
};

export function createSmoothZoom(
  store: ViewportStore,
  options: SmoothZoomOptions = {},
): SmoothZoom {
  const durationMs = options.durationMs ?? SMOOTH_ZOOM_MS;
  const now = options.now ?? (() => performance.now());
  const reducedMotion = options.reducedMotion ?? prefersReducedMotion;
  const requestFrame = options.requestFrame ?? ((cb: () => void) => requestAnimationFrame(cb));
  const cancelFrame = options.cancelFrame ?? ((id: number) => cancelAnimationFrame(id));
  let run: Run | null = null;

  const end = () => {
    if (!run) return;
    if (run.frame !== null) cancelFrame(run.frame);
    run.endGesture();
    run = null;
  };
  // The run, unless something else has moved the view since its last frame: then it is over.
  const live = (): Run | null => {
    if (run && store.get() !== run.last) end();
    return run;
  };
  const write = (view: View) => {
    store.setView(view);
    if (run) run.last = store.get();
  };
  const land = () => {
    const r = live();
    if (!r) return;
    write(viewAt(r.from, r.anchor, r.to));
    end();
  };
  const frame = () => {
    const r = run;
    if (!r) return;
    r.frame = null;
    if (live() !== r) return;
    const t = Math.min(1, (now() - r.start) / durationMs);
    write(viewAt(r.from, r.anchor, zoomBetween(r.from.zoom, r.to, t)));
    if (t >= 1) end();
    else r.frame = requestFrame(frame);
  };

  return {
    target: () => live()?.to ?? store.get().zoom,
    zoomTo(zoom, anchor = CENTRE, instant = false) {
      if (instant || reducedMotion() || durationMs <= 0) {
        land();
        write(viewAt(store.get(), anchor, zoom));
        return;
      }
      const from = store.get();
      const r = live();
      if (from.zoom === zoom) {
        // Already there: an ease heading elsewhere stops here.
        end();
        return;
      }
      if (r) {
        r.from = from;
        r.to = zoom;
        r.anchor = anchor;
        r.start = now();
        return;
      }
      run = {
        from,
        to: zoom,
        anchor,
        start: now(),
        last: from,
        frame: null,
        endGesture: beginCanvasGesture('zoom'),
      };
      run.frame = requestFrame(frame);
    },
    finish: land,
    stop: end,
    running: () => live() !== null,
  };
}

// One easer per editor's store, made on first use.
const easers = new WeakMap<ViewportStore, SmoothZoom>();

export function smoothZoomFor(store: ViewportStore): SmoothZoom {
  let easer = easers.get(store);
  if (!easer) {
    easer = createSmoothZoom(store);
    easers.set(store, easer);
  }
  return easer;
}

/**
 * A zoom button's or key's change, eased about the canvas's centre: a value, or an updater applied to the zoom the
 * view is heading to, so quick presses land on the same steps as before.
 */
export function zoomSmoothly(store: ViewportStore, next: SetStateAction<number>): void {
  const easer = smoothZoomFor(store);
  easer.zoomTo(typeof next === 'function' ? next(easer.target()) : next);
}

/**
 * Lands a running ease on its step before a pointer pan starts, returning how far that moved the offset, so a pan
 * whose start offset was read before can start from the landed view instead ({0, 0} when nothing was easing).
 */
export function landZoomEase(store: ViewportStore): Point {
  const before = store.get().offset;
  smoothZoomFor(store).finish();
  const after = store.get().offset;
  return { x: after.x - before.x, y: after.y - before.y };
}

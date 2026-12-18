// The image viewer's sums (liveworkspace/docs/specs/006-media/image-viewer.md "Zoom and pan"): the picture's fitted box,
// the zoom range and steps, zooming about a point, holding the pan inside the stage, and reading a swipe. Pure, so
// every rule is tested without a browser. Points and pans are in CSS pixels from the stage's centre.

/** Fit: never smaller than the screen. */
export const ZOOM_MIN = 1;
/** 800% of fit: enough to read a screenshot's small text on a phone. */
export const ZOOM_MAX = 8;
/** Zoom In and Zoom Out, and the + and - keys. */
export const ZOOM_STEP = 1.5;
/** A double-click's or double-tap's zoom. */
export const ZOOM_DOUBLE = 2.5;
/** A Control-wheel (a trackpad pinch): a deltaY of 100 is about x2.7. */
export const WHEEL_ZOOM_RATE = 0.01;
/** A horizontal swipe that moves to the next picture; shorter is a press. */
export const SWIPE_MIN_PX = 48;
/** A swipe down past this closes the viewer (defaults ledger IMV1). */
export const SWIPE_CLOSE_PX = 96;
/** A swipe down quicker than this closes however short (past half of SWIPE_MIN_PX). */
export const SWIPE_FLICK_PX_PER_MS = 0.5;
/** Two presses within this, DOUBLE_PRESS_SLOP_PX apart at most, are a double-press. */
export const DOUBLE_PRESS_MS = 300;
export const DOUBLE_PRESS_SLOP_PX = 24;
/** A press that travels less than this is a press, not a drag. */
export const PRESS_SLOP_PX = 6;
/** The top bar's room above the fitted picture. */
export const STAGE_INSET_TOP_PX = 56;
/** The room on the other sides: a phone's, then from `sm` up (where the arrows sit beside the picture). */
export const STAGE_INSET_PX = 16;
export const STAGE_INSET_WIDE_PX = 64;

export type Size = { width: number; height: number };
export type Point = { x: number; y: number };
/** How the picture is drawn: its zoom (1 is fit) and its pan from the centre. */
export type View = { scale: number; x: number; y: number };

export const FIT: View = { scale: 1, x: 0, y: 0 };

/** The picture's box fitted inside `room` (contained, centred), never larger than its own pixels. */
export function fitSize(natural: Size, room: Size): Size {
  if (natural.width <= 0 || natural.height <= 0 || room.width <= 0 || room.height <= 0)
    return { width: 0, height: 0 };
  const k = Math.min(1, room.width / natural.width, room.height / natural.height);
  return { width: natural.width * k, height: natural.height * k };
}

export function clampScale(scale: number): number {
  if (!Number.isFinite(scale)) return ZOOM_MIN;
  return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, scale));
}

// `v` held to ±`max`; a side with no room is exactly 0 (never -0).
const within = (v: number, max: number) => (max === 0 ? 0 : Math.min(max, Math.max(-max, v)));

/** The pan held so the picture's edges never come inside the stage's on a side where it is larger, and centred on a
 *  side where it is smaller. */
export function clampPan(view: View, box: Size, stage: Size): View {
  const maxX = Math.max(0, (box.width * view.scale - stage.width) / 2);
  const maxY = Math.max(0, (box.height * view.scale - stage.height) / 2);
  return { scale: view.scale, x: within(view.x, maxX), y: within(view.y, maxY) };
}

/** The view zoomed to `next` keeping `point` (from the stage's centre) where it is, then held inside the stage. Back
 *  at fit, the pan is none. */
export function zoomAbout(view: View, next: number, point: Point, box: Size, stage: Size): View {
  const scale = clampScale(next);
  if (scale === ZOOM_MIN) return FIT;
  const k = scale / view.scale;
  return clampPan(
    { scale, x: point.x - (point.x - view.x) * k, y: point.y - (point.y - view.y) * k },
    box,
    stage,
  );
}

/** Zoom In (`dir` 1) or Zoom Out (-1) one step. */
export function stepScale(scale: number, dir: 1 | -1): number {
  return clampScale(dir > 0 ? scale * ZOOM_STEP : scale / ZOOM_STEP);
}

/** The zoom as the top bar says it: a whole percentage of fit. */
export function zoomPercent(scale: number): number {
  return Math.round(scale * 100);
}

/** What a one-finger travel on a fitted picture did once lifted: moved to the next or previous picture, closed, or
 *  nothing (a press, or a swipe down that springs back). `ms` is how long it took. */
export type Swipe = 'next' | 'previous' | 'close' | null;

export function swipeOf(dx: number, dy: number, ms: number): Swipe {
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  if (ax >= SWIPE_MIN_PX && ax > ay) return dx < 0 ? 'next' : 'previous';
  if (dy > 0 && dy > ax) {
    if (dy >= SWIPE_CLOSE_PX) return 'close';
    if (dy >= SWIPE_MIN_PX / 2 && ms > 0 && dy / ms >= SWIPE_FLICK_PX_PER_MS) return 'close';
  }
  return null;
}

/** Whether `point` (from the stage's centre) lands on the picture as drawn. */
export function onPicture(point: Point, view: View, box: Size): boolean {
  // Not drawn yet (loading, or it can't be shown): nothing to land on.
  if (box.width <= 0 || box.height <= 0) return false;
  const halfW = (box.width * view.scale) / 2;
  const halfH = (box.height * view.scale) / 2;
  return Math.abs(point.x - view.x) <= halfW && Math.abs(point.y - view.y) <= halfH;
}

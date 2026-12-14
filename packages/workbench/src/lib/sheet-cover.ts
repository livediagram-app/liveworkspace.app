// A menu sheet keeps its element in view (docs/specs/007-editor/editor-app.md "A menu sheet keeps its element in
// view"): on a phone an element's menu is a sheet over the bottom of the canvas, and it covered the element it was
// about, so a preview played and an edit landed out of sight. The sheet says where its top is and what it is about
// (setSheetCover); the editor's canvas (hooks/canvas/useSheetAvoidance.ts) moves its view so that sits above it.
// Pure apart from the one module slot: viewClearOfSheet is the maths.

import type { ViewPose } from './viewport-glide';

/** A box in screen px. */
export type ScreenRect = { left: number; top: number; right: number; bottom: number };

export type SheetCover = {
  // The sheet's top edge on screen (px from the top of the layout viewport).
  top: number;
  // What the sheet's menu is about, on screen now; null when none of it is drawn.
  subject: () => ScreenRect | null;
};

type CoverListener = (cover: SheetCover | null) => void;

// The room kept between the element and the sheet's top, in screen px.
export const SHEET_CLEARANCE_PX = 16;
// Less room than this above the sheet (one dragged to fill the screen) and the view stays where it is.
export const SHEET_MIN_ROOM_PX = 48;

let owner: object | null = null;
let current: SheetCover | null = null;
const listeners = new Set<CoverListener>();

/** A sheet `who` covering the canvas now (or again, its top moved), or gone with null. A later sheet takes over;
 *  an earlier one closing never clears it. */
export function setSheetCover(who: object, cover: SheetCover | null): void {
  if (cover === null) {
    if (owner !== who) return;
    owner = null;
    current = null;
  } else {
    owner = who;
    current = cover;
  }
  for (const listener of [...listeners]) listener(current);
}

export function onSheetCover(listener: CoverListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The sheet covering the canvas now, if any (a test's read). */
export function currentSheetCover(): SheetCover | null {
  return current;
}

type Size = { width: number; height: number };
type Span = { top: number; bottom: number };

/** Where a screen y (relative to the canvas's top) lies in canvas coords under `view`: the canvas is drawn
 *  `scale(zoom) translate(offset)` about its centre, so a canvas y lands at `h/2 + zoom(y + offset.y - h/2)`. */
function canvasY(view: ViewPose, size: Size, screenY: number): number {
  return (screenY - size.height / 2) / view.zoom + size.height / 2 - view.offset.y;
}

/** A subject's vertical span on screen (relative to the canvas's top) as canvas coords under `view`. */
export function subjectInCanvas(view: ViewPose, size: Size, subject: Span): Span {
  return { top: canvasY(view, size, subject.top), bottom: canvasY(view, size, subject.bottom) };
}

/**
 * The view that brings `subject` (a span in canvas coords) into `room` (a span of screen px relative to the
 * canvas's top, between the top chrome and the sheet), moved from `view`; null when it needs no move or the room
 * is too small to use. It pans by the least that clears the sheet; only a subject taller than the room zooms out,
 * no further than the room needs nor below `minZoom`, centred in the room.
 */
export function viewClearOfSheet(
  view: ViewPose,
  size: Size,
  subject: Span,
  room: Span,
  minZoom: number,
): ViewPose | null {
  const roomH = room.bottom - room.top;
  if (roomH < SHEET_MIN_ROOM_PX) return null;
  const screen = (y: number, v: ViewPose) =>
    size.height / 2 + v.zoom * (y + v.offset.y - size.height / 2);
  const top = screen(subject.top, view);
  const bottom = screen(subject.bottom, view);
  if (bottom <= room.bottom) return null;
  const h = bottom - top;
  if (h <= roomH) {
    const dy = room.bottom - bottom;
    return { zoom: view.zoom, offset: { x: view.offset.x, y: view.offset.y + dy / view.zoom } };
  }
  const zoom = Math.max(minZoom, Math.min(view.zoom, (view.zoom * roomH) / h));
  const mid = (subject.top + subject.bottom) / 2;
  const roomMid = (room.top + room.bottom) / 2;
  const y = (roomMid - size.height / 2) / zoom - mid + size.height / 2;
  return { zoom, offset: { x: view.offset.x, y } };
}

// The writing zoom (docs/specs/007-editor/article-pages.md "The writing zoom"): livedocuments' own view on top of the
// shared viewport maths (@liveworkspace/workbench/lib/viewport.ts).
import type { Rect } from '@livedocuments/document';
import { SNAP_EDGE_ROOM } from '@liveworkspace/workbench/lib/page-snap';
import type { Offset, ViewportSize } from '@liveworkspace/workbench/lib/viewport';

// Screen px left clear above an article page for its page toolbar and title bar. It is the page snap's edge room, so a
// page zoomed in for writing never moves when the finger lets go of a pan.
export const READING_TOP_ROOM = SNAP_EDGE_ROOM;
// Screen px either side of a text column that fits across the screen.
const READING_SIDE_ROOM = 32;

// The least size, screen px, the words being written draw at on a touch screen (article-pages.md "The writing zoom"):
// a phone's browser zooms a field to this so its text is readable as it is typed.
export const WRITING_TEXT_PX = 16;
// Screen px from the screen's side to the column's start when the column runs wider than the screen.
const WRITING_EDGE_ROOM = 16;
// Room kept to the far side of the caret when it would sit past it (a right-to-left line, a tap far along a line).
const WRITING_CARET_ROOM = 48;
// The lowest the caret's line is framed, as a share of the canvas's height: above where a phone's keyboard rises.
const WRITING_CARET_DEPTH = 1 / 3;

/** The caret the writing zoom frames around: a canvas point (its line's top), and whether its paragraph reads right
 * to left (article-pages.md "Direction"), when the column's start is its right side. */
export type WritingCaret = { x: number; y: number; rtl?: boolean };

/**
 * The view that writes on an article page or a card on a touch screen (docs/specs/007-editor/article-pages.md "The
 * writing zoom"): the larger of the text column across the canvas and the zoom at which body text of `bodyPx` draws
 * `WRITING_TEXT_PX`, never under the page's `fit`. A column that fits sits in the middle; a wider one starts
 * `WRITING_EDGE_ROOM` in from the left, shifted to show the caret `at` (a canvas point) when it lies past the right;
 * from the right, mirrored, when the caret's paragraph reads right to left (`at.rtl`).
 * The page's top sits `READING_TOP_ROOM` below the inset, unless the caret's line would then sit lower than
 * `WRITING_CARET_DEPTH` of the canvas, where it goes instead.
 */
export function computeWritingFrame(
  rect: ViewportSize,
  page: Rect,
  insetTop: number,
  margin: number,
  bodyPx: number,
  fit: number,
  at?: WritingCaret,
): { zoom: number; offset: Offset } {
  const columnWidth = Math.max(1, page.width - 2 * margin);
  const column = Math.min(1, (rect.width - 2 * READING_SIDE_ROOM) / columnWidth);
  const zoom = Math.max(0.1, fit, column, WRITING_TEXT_PX / Math.max(1, bodyPx));
  // Screen x of a canvas x at this zoom, for an offset (the canvas scales about the canvas's middle).
  const offsetFor = (canvasX: number, screenX: number) =>
    (screenX - rect.width / 2) / zoom + rect.width / 2 - canvasX;
  const columnLeft = page.x + margin;
  let x: number;
  if (columnWidth * zoom <= rect.width - 2 * READING_SIDE_ROOM) {
    x = rect.width / 2 - (page.x + page.width / 2);
  } else if (at?.rtl) {
    x = offsetFor(columnLeft + columnWidth, rect.width - WRITING_EDGE_ROOM);
    const caretScreen = rect.width / 2 + zoom * (at.x + x - rect.width / 2);
    if (caretScreen < WRITING_CARET_ROOM) x = offsetFor(at.x, WRITING_CARET_ROOM);
  } else {
    x = offsetFor(columnLeft, WRITING_EDGE_ROOM);
    if (at) {
      const caretScreen = rect.width / 2 + zoom * (at.x + x - rect.width / 2);
      const far = rect.width - WRITING_CARET_ROOM;
      if (caretScreen > far) x = offsetFor(at.x, far);
    }
  }
  const top = Math.min(rect.height / 2, insetTop + READING_TOP_ROOM);
  let pageTop = top;
  if (at) {
    const deepest = Math.max(top, rect.height * WRITING_CARET_DEPTH);
    const caretTop = top + (at.y - page.y) * zoom;
    if (caretTop > deepest) pageTop = deepest - (at.y - page.y) * zoom;
  }
  return {
    zoom,
    offset: { x, y: (pageTop - rect.height / 2) / zoom + rect.height / 2 - page.y },
  };
}

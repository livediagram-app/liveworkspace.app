import { useRef, useState } from 'react';
import { isDragTravel } from '../../lib/press-gestures';
import { useLatest } from './useLatest';

// A list's rows dragged to reorder them (Contents' pages, docs/specs/007-editor/pages-mode.md "Contents"). The order does NOT change while you drag:
// a caret shows where the row will land and the move commits on release. Reordering live meant the list reshuffled
// under the pointer, which moved the very row you were aiming at; the tab bar settled this already
// (docs/specs/006-document/tab-folders.md) and this follows it, with pointer events instead of HTML5 dnd so it works
// on touch. Each row carries `data-<slot>={index}`; the caller says what a drop means.

/** How soon after a drag's release a click still counts as that release's own, measured between the two events'
 *  own timestamps (when the input happened), so a slow re-render of the drop between them never lets the
 *  release's click through. A mouse or pen sends it at once; a touch drag sends none, and a person's next tap
 *  comes far later than this, so it is never mistaken for one. */
export const DRAG_CLICK_WINDOW_MS = 250;

/** Where a dropped row lands: beside the row at `index`, in the half the pointer is over; or, in a list that nests
 *  (`nest`), inside it, from the row's middle (livesites's site map). */
export type RowDrop = { index: number; side: 'before' | 'after' | 'inside' };

// The share of a row's height, round its middle, that drops inside it in a list that nests.
const NEST_BAND = 0.4;

/** The index a single row moved from `from` takes when dropped at `drop` in a list of `count`, or
 *  null when it stays put. The caret sits BETWEEN rows, so 'after' is the slot below; pulling the
 *  row out first shifts everything below it up by one, which is why a downward move loses a step. */
export function rowDropIndex(from: number, drop: RowDrop, count: number): number | null {
  if (drop.side === 'inside') return null;
  let to = drop.side === 'before' ? drop.index : drop.index + 1;
  if (from < to) to -= 1;
  const clamped = Math.max(0, Math.min(count - 1, to));
  return from >= 0 && clamped !== from ? clamped : null;
}

export function useRowReorderDrag({
  slot,
  count,
  disabled = false,
  nest = false,
  onDrop,
}: {
  // The rows' data attribute, without `data-` ("slide-slot" for `data-slide-slot`).
  slot: string;
  count: number;
  disabled?: boolean;
  // A drop on a row's middle lands inside it (`side: 'inside'`), for a list of things that hold each other.
  nest?: boolean;
  onDrop: (id: string, drop: RowDrop) => void;
}) {
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [moving, setMoving] = useState(false);
  const [dropAt, setDropAt] = useState<RowDrop | null>(null);
  const origin = useRef<{ x: number; y: number } | null>(null);
  const dragging = useRef(false);
  // A drag's release is followed by the row's click: it is the drag's, not a press of the row. When
  // it ended, so only the click that follows straight away is taken as its own (a touch drag sends
  // none, and the flag must not swallow the next real tap).
  const dragEndedAt = useRef<number | null>(null);
  const dropRef = useLatest<RowDrop | null>(dropAt);
  // The row the drag started on, so a drop past the list's ends finds this list's rows.
  const startRow = useRef<HTMLElement | null>(null);

  const slotUnder = (x: number, y: number): RowDrop | null => {
    const el = document.elementFromPoint(x, y)?.closest(`[data-${slot}]`);
    const raw = el?.getAttribute(`data-${slot}`);
    if (!el || raw === null || raw === undefined) return pastTheEnds(x, y);
    const rect = el.getBoundingClientRect();
    if (nest && Math.abs(y - (rect.top + rect.height / 2)) < (rect.height * NEST_BAND) / 2)
      return { index: Number(raw), side: 'inside' };
    // Which half the pointer is in decides the side, so the caret sits exactly where the row lands.
    return { index: Number(raw), side: y < rect.top + rect.height / 2 ? 'before' : 'after' };
  };

  // Above the first row or below the last, in the rows' column (the list's header, its foot): first or last, so a
  // drag carried past the end of the list still lands there rather than dropping nothing.
  const pastTheEnds = (x: number, y: number): RowDrop | null => {
    // This list's rows: up from the row the drag started on to the box that holds them all (another list with the
    // same rows, a phone's panel beside the sidebar, is not this one).
    let list: HTMLElement | null = startRow.current;
    while (list && list.querySelectorAll(`[data-${slot}]`).length < count)
      list = list.parentElement;
    const rows = list ? [...list.querySelectorAll<HTMLElement>(`[data-${slot}]`)] : [];
    if (rows.length === 0) return null;
    const first = rows[0]!.getBoundingClientRect();
    const last = rows[rows.length - 1]!.getBoundingClientRect();
    if (x < Math.min(first.left, last.left) || x > Math.max(first.right, last.right)) return null;
    const index = (el: HTMLElement) => Number(el.getAttribute(`data-${slot}`));
    if (y < first.top) return { index: index(rows[0]!), side: 'before' };
    if (y > last.bottom) return { index: index(rows[rows.length - 1]!), side: 'after' };
    return null;
  };

  const beginDrag = (e: React.PointerEvent, id: string) => {
    if (e.button !== 0 || disabled) return;
    origin.current = { x: e.clientX, y: e.clientY };
    startRow.current =
      e.currentTarget instanceof HTMLElement
        ? (e.currentTarget.closest<HTMLElement>(`[data-${slot}]`) ?? e.currentTarget)
        : null;
    dragging.current = false;
    dragEndedAt.current = null;
    setMoving(false);
    setDraggingId(id);
    // NOT captured here. A row carries a press target and buttons, and capturing on pointer-down
    // redirects every later event to the row, so the click those needed never arrives. Capture
    // happens once it IS a drag.
  };

  const moveDrag = (e: React.PointerEvent) => {
    if (!draggingId || !origin.current) return;
    if (!dragging.current) {
      // Let go off the list before it became a drag, so its end was never heard (nothing is captured until it is
      // one): the pointer coming back over a row is not that press still going.
      if (e.buttons === 0) {
        setDraggingId(null);
        origin.current = null;
        return;
      }
      if (!isDragTravel(e.clientX - origin.current.x, e.clientY - origin.current.y)) return;
      dragging.current = true;
      setMoving(true);
      e.currentTarget.setPointerCapture?.(e.pointerId);
    }
    // elementFromPoint, not the event target: pointer capture keeps every move on the row the drag
    // started from.
    setDropAt(slotUnder(e.clientX, e.clientY));
  };

  // Also the pointercancel handler: a cancelled drag (a system gesture, the page scrolling) never drops, since the
  // person never let go over the caret.
  const endDrag = (e: React.PointerEvent) => {
    if (dragging.current && e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    const target = dropRef.current;
    if (dragging.current && draggingId && target && e.type !== 'pointercancel')
      onDrop(draggingId, target);
    dragEndedAt.current = dragging.current ? e.timeStamp : null;
    setDraggingId(null);
    setMoving(false);
    setDropAt(null);
    dragging.current = false;
    origin.current = null;
  };

  /** Whether the caret shows above row `i`. */
  const caretBefore = (i: number) =>
    moving &&
    dropAt !== null &&
    dropAt.side !== 'inside' &&
    (dropAt.side === 'before' ? dropAt.index === i : dropAt.index === i - 1);
  /** Whether a drop now would land inside row `i` (a list that nests). */
  const insideOf = (i: number) => moving && dropAt?.side === 'inside' && dropAt.index === i;
  /** Whether the caret shows past the last row, for a drop below everything. */
  const caretAfterLast = moving && dropAt?.side === 'after' && dropAt.index === count - 1;
  /** True once, for the click that follows a drag's release: the row should not act on it. Pass the click's
   *  `timeStamp`, so the time spent re-rendering the drop is not counted. */
  const consumeDragClick = (clickedAt: number = performance.now()) => {
    const at = dragEndedAt.current;
    dragEndedAt.current = null;
    return at !== null && clickedAt - at < DRAG_CLICK_WINDOW_MS;
  };

  return {
    draggingId,
    moving,
    beginDrag,
    moveDrag,
    endDrag,
    caretBefore,
    caretAfterLast,
    insideOf,
    consumeDragClick,
  };
}

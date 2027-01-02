// The pointer drag of one piece, and where a dragged widget lands on Home (one-explorer.md "Edit layout"). Only a grip
// starts one, so this comes with the grips (WidgetEditBar, PinnedPanel) and stays out of Home's first load; `begin`
// (motion.ts usePointerDrag) is handed `startDrag` on the press.

import type { RefObject } from 'react';
import { layoutRect, type DragPoint } from './motion';

export type DragRefs<T> = {
  latest: RefObject<{
    over: (point: DragPoint) => T | null;
    onOver?: (place: T | null) => void;
    onDrop: (place: T | null) => void;
  }>;
  /** The drag under way, if any. */
  live: RefObject<{ stop: (drop: boolean) => void; adopt: () => void } | null>;
};

export function startDrag<T>(
  { latest, live }: DragRefs<T>,
  e: React.PointerEvent,
  piece: HTMLElement,
  find?: () => HTMLElement | null,
): void {
  let el = piece;
  if (e.button !== 0) return;
  e.preventDefault();
  const start = { x: e.clientX, y: e.clientY };
  const home = { left: el.offsetLeft, top: el.offsetTop };
  let place: T | null = null;
  let frame = 0;
  let point = start;
  const hold = () => {
    el.dataset.dragging = '';
    el.style.zIndex = '30';
    el.style.willChange = 'transform';
  };
  hold();
  const follow = () => {
    // Where its layout put it now (the order may have changed under it), so it stays under the pointer.
    const dx = point.x - start.x + home.left - el.offsetLeft;
    const dy = point.y - start.y + home.top - el.offsetTop;
    el.style.transform = `translate(${dx}px, ${dy}px) scale(1.02)`;
  };
  const adopt = () => {
    if (el.isConnected) return;
    const now = find?.();
    if (!now) return;
    el = now;
    hold();
    follow();
  };
  const paint = () => {
    frame = 0;
    follow();
    const next = latest.current.over(point);
    if (!sameJson(next, place)) {
      place = next;
      latest.current.onOver?.(place);
    }
  };
  const move = (ev: PointerEvent) => {
    point = { x: ev.clientX, y: ev.clientY };
    if (!frame) frame = requestAnimationFrame(paint);
  };
  const stop = (drop: boolean) => {
    if (frame) cancelAnimationFrame(frame);
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
    window.removeEventListener('pointercancel', cancel);
    window.removeEventListener('keydown', key, true);
    delete el.dataset.dragging;
    el.style.transform = '';
    el.style.zIndex = '';
    el.style.willChange = '';
    live.current = null;
    latest.current.onDrop(drop ? place : null);
  };
  const up = () => stop(true);
  const cancel = () => stop(false);
  const key = (ev: KeyboardEvent) => {
    if (ev.key !== 'Escape') return;
    ev.stopPropagation();
    stop(false);
  };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', cancel);
  window.addEventListener('keydown', key, true);
  live.current = { stop, adopt };
}

export type StartDrag = typeof startDrag;

const sameJson = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

const widgetsIn = (column: HTMLElement) =>
  [...column.querySelectorAll<HTMLElement>(':scope > [data-widget]')].filter(
    (w) => w.dataset.dragging === undefined,
  );

/** Where a widget dragged to `point` lands: the column under it (or nearest), before the first widget whose middle is
 *  below the pointer. Continue's and Pinned's row over the columns is each column's first stretch, so a column may
 *  come in two pieces: the places in the piece before count too. */
export function dropPlace(
  grid: HTMLElement | null,
  point: DragPoint,
): { column: 'main' | 'side'; index: number } | null {
  if (!grid) return null;
  const columns = [...grid.querySelectorAll<HTMLElement>('[data-home-column]')];
  let best: HTMLElement | null = null;
  let bestD = Infinity;
  for (const c of columns) {
    const r = layoutRect(c);
    const dx = point.x < r.left ? r.left - point.x : point.x > r.right ? point.x - r.right : 0;
    const dy = point.y < r.top ? r.top - point.y : point.y > r.bottom ? point.y - r.bottom : 0;
    const d = Math.hypot(dx, dy);
    if (d < bestD) {
      bestD = d;
      best = c;
    }
  }
  if (!best) return null;
  const widgets = widgetsIn(best);
  let index = widgets.length;
  for (let i = 0; i < widgets.length; i += 1) {
    const r = layoutRect(widgets[i]!);
    if (point.y < r.top + r.height / 2) {
      index = i;
      break;
    }
  }
  const name = best.dataset.homeColumn as 'main' | 'side';
  for (const c of columns) {
    if (c === best) break;
    if (c.dataset.homeColumn === name) index += widgetsIn(c).length;
  }
  return { column: name, index };
}

/** What a widget's grip hands the dashboard on a press. */
export const WIDGET_DRAG = { start: startDrag, place: dropPlace };
export type WidgetDrag = typeof WIDGET_DRAG;

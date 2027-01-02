'use client';

import { useEffect, useEffectEvent, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { sheetTravel, type SheetTravel } from './sheet-travel';

// The fingers on a sheet whose rows scroll inside it (useSheetDrag's `rows`): its handle by pointer events, and its
// rows by touch events. One finger has the sheet at a time; another changes nothing.
//
// Pulling down from the top of the rows drags the sheet, and the two never fight: which of the two a touch is gets
// settled once, as the finger first moves past SLOP_PX. It drags only from the very top, moving down more than sideways;
// anything else is the browser's scroll for as long as that finger is down. Only a drag cancels the touch, so the
// move listener is the one that can't be passive, and it stands on the rows alone.

// Under this a touch may still be a tap. Below the distance at which a phone starts a scroll of its own.
const SLOP_PX = 4;

/** What a finger did by the time it let go: how far (down positive) and how fast, in px per ms. */
export type SheetLetGo = { travel: SheetTravel; dy: number; speed: number };

type Hold = { by: string; y: number; t: number; slack: number };
type Touching = {
  id: number;
  x: number;
  y: number;
  atTop: boolean;
  fits: boolean;
  settled: boolean;
};

export type SheetPullHandlers = Record<
  'onPointerDown' | 'onPointerMove' | 'onPointerUp' | 'onPointerCancel',
  (e: ReactPointerEvent<HTMLElement>) => void
>;

const touchOf = (e: TouchEvent, id: number) =>
  Array.from(e.changedTouches).find((t) => t.identifier === id);

export function useSheetPull(
  rows: HTMLElement | null,
  // Whether the sheet can be taken hold of now (not while it is on its way out).
  free: () => boolean,
  onLetGo: (end: SheetLetGo) => void,
): SheetPullHandlers {
  const travel = useRef<SheetTravel | null>(null);
  const held = useRef<Hold | null>(null);
  const touching = useRef<Touching | null>(null);

  // `slack` is what the finger had travelled before the sheet was its to move, so the sheet starts from where it is.
  const take = (sheet: HTMLElement | null, by: string, y: number, t: number, slack = 0) => {
    if (held.current || !sheet || !free()) return false;
    if (travel.current?.sheet !== sheet) {
      travel.current?.destroy();
      travel.current = sheetTravel(sheet);
    }
    travel.current.hold();
    held.current = { by, y, t, slack };
    return true;
  };
  const follow = (by: string, y: number) => {
    const h = held.current;
    if (h?.by === by) travel.current?.move(y - h.y - h.slack);
  };
  const letGo = (by: string, y: number, t: number) => {
    const h = held.current;
    if (h?.by !== by || !travel.current) return;
    held.current = null;
    const dy = y - h.y;
    onLetGo({ travel: travel.current, dy, speed: dy / Math.max(1, t - h.t) });
  };
  // Taken away (a call comes in, the browser steps in): back to where it stood.
  const drop = (by: string) => {
    if (held.current?.by !== by) return;
    held.current = null;
    travel.current?.settle(travel.current.raised());
  };

  const onTouch = useEffectEvent((e: TouchEvent) => {
    if (e.type === 'touchstart') {
      const t = e.changedTouches[0];
      // A second finger before the first has settled: a pinch, no drag.
      if (touching.current) {
        touching.current.settled = true;
        return;
      }
      if (!t || !rows || e.touches.length > 1) return;
      touching.current = {
        id: t.identifier,
        x: t.clientX,
        y: t.clientY,
        atTop: rows.scrollTop <= 0,
        fits: rows.scrollHeight <= rows.clientHeight,
        settled: false,
      };
      return;
    }
    const now = touching.current;
    const t = now && touchOf(e, now.id);
    if (!now || !t) return;
    const by = `touch ${now.id}`;
    const dragging = held.current?.by === by;
    if (e.type === 'touchmove') {
      const dy = t.clientY - now.y;
      const dx = Math.abs(t.clientX - now.x);
      if (!dragging) {
        if (Math.max(Math.abs(dy), dx) < SLOP_PX) return;
        const pull = !now.settled && now.atTop && dy > dx && e.cancelable;
        now.settled = true;
        if (!pull || !take(rows?.parentElement ?? null, by, now.y, e.timeStamp, dy)) {
          // Rows that all fit have no scroll to keep the finger's move from the page behind.
          if (now.fits && e.cancelable && e.touches.length < 2) e.preventDefault();
          return;
        }
      }
      if (e.cancelable) e.preventDefault();
      follow(by, t.clientY);
      return;
    }
    touching.current = null;
    if (!dragging) return;
    if (e.type === 'touchend') {
      // No click after a drag: the row under the finger was held, not chosen.
      if (e.cancelable) e.preventDefault();
      letGo(by, t.clientY, e.timeStamp);
    } else drop(by);
  });

  useEffect(() => {
    if (!rows) return;
    const listen = (e: TouchEvent) => onTouch(e);
    rows.addEventListener('touchstart', listen, { passive: true });
    rows.addEventListener('touchmove', listen, { passive: false });
    rows.addEventListener('touchend', listen, { passive: false });
    rows.addEventListener('touchcancel', listen, { passive: true });
    return () => {
      rows.removeEventListener('touchstart', listen);
      rows.removeEventListener('touchmove', listen);
      rows.removeEventListener('touchend', listen);
      rows.removeEventListener('touchcancel', listen);
      travel.current?.destroy();
      travel.current = null;
      held.current = null;
      touching.current = null;
    };
  }, [rows]);

  const by = (e: ReactPointerEvent<HTMLElement>) => `pointer ${e.pointerId}`;
  return {
    onPointerDown: (e) => {
      if (e.button > 0) return;
      const el = e.currentTarget;
      if (!take(el.parentElement, by(e), e.clientY, e.timeStamp)) return;
      try {
        el.setPointerCapture?.(e.pointerId);
      } catch {
        // Not capturable: the drag still follows while over the handle.
      }
    },
    onPointerMove: (e) => follow(by(e), e.clientY),
    onPointerUp: (e) => letGo(by(e), e.clientY, e.timeStamp),
    onPointerCancel: (e) => drop(by(e)),
  };
}

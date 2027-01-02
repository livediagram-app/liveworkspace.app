'use client';

// Where a field's list stands: under it, or over it where that has more room, always clear of an on-screen keyboard
// (livemanage/docs/specs/006-person/journeys.md "Suggestions").
import { useIsMobileViewport } from '@liveworkspace/workbench/hooks/ui/useIsMobileViewport';
import {
  readVisualViewportBand,
  useVisualViewportBand,
  type VisualViewportBand,
} from '@liveworkspace/ui';
import { useLayoutEffect, type RefObject } from 'react';

const GAP = 6;
const EDGE = 8;
/** Eight rows with their heading. */
const MOST = 424;
/** Enough of them to stay under the field, where a list is expected, rather than flip over it. */
const ENOUGH = 220;
/** One row: less than this says nothing, so it may run past the edge. */
const LEAST = 56;
/** What can be seen of a phone held sideways over its keyboard. There is no room there for the label too. */
const SHORT = 220;

type Span = { top: number; bottom: number };

/** A list with more below ends part of the way down a row, which shows that it scrolls. `rows` are from the list's own top. */
export function cutRow(height: number, rows: readonly Span[]): number {
  const half = rows.map((row) => (row.top + row.bottom) / 2).findLast((middle) => middle <= height);
  return half && half >= LEAST ? half : height;
}

/** The list's top and height beside `field`, in what can be seen, for a list `wants` tall. Over the field it clears its label. */
export function placeList(
  field: Span,
  labelTop: number,
  seen: Span,
  wants: number,
  /** Where the form that scrolls begins: over the field, the list never covers what stands above that. */
  formTop = seen.top,
  rows: readonly Span[] = [],
): { top: number; height: number } {
  const want = Math.min(wants, MOST);
  const under = seen.bottom - EDGE - field.bottom - GAP;
  const over = labelTop - GAP - Math.max(seen.top, formTop) - EDGE;
  const above = under < Math.min(want, ENOUGH) && over > under;
  const fits = Math.min(want, Math.max(LEAST, above ? over : under));
  const height = fits < wants ? cutRow(fits, rows) : fits;
  return { top: above ? labelTop - GAP - height : field.bottom + GAP, height };
}

/** How far to scroll so the list fits under the field, never taking the field itself (or its label) out of sight. */
export const scrollFor = (field: Span, labelTop: number, seen: Span, wants: number): number =>
  Math.max(
    0,
    Math.min(
      field.bottom + GAP + Math.min(wants, MOST) + EDGE - seen.bottom,
      (seen.bottom - seen.top < SHORT ? field.top : labelTop) - seen.top - EDGE,
    ),
  );

/** The nearest part of the page that scrolls `el`. */
export function scrollerOf(el: HTMLElement): HTMLElement | null {
  for (let at = el.parentElement; at && at !== document.body; at = at.parentElement)
    if (at.scrollHeight > at.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(at).overflowY))
      return at;
  return null;
}

const seenIn = (band: VisualViewportBand | null): Span =>
  band ? { top: band.top, bottom: band.top + band.height } : { top: 0, bottom: window.innerHeight };

const labelTopOf = (field: HTMLInputElement) =>
  (field.labels?.[0] ?? field).getBoundingClientRect().top;

const wantsOf = (list: HTMLElement) => list.scrollHeight + list.offsetHeight - list.clientHeight;

function put(field: HTMLInputElement, list: HTMLElement, band: VisualViewportBand | null) {
  const at = field.getBoundingClientRect();
  const clip = scrollerOf(field)?.getBoundingClientRect();
  const rows = [...list.querySelectorAll<HTMLElement>('[role="option"]')].map((row) => ({
    top: row.offsetTop,
    bottom: row.offsetTop + row.offsetHeight,
  }));
  const { top, height } = placeList(
    at,
    labelTopOf(field),
    seenIn(band),
    wantsOf(list),
    clip?.top,
    rows,
  );
  Object.assign(list.style, {
    top: `${top}px`,
    left: `${at.left}px`,
    width: `${at.width}px`,
    maxHeight: `${height}px`,
    // Scrolled out of its form, the field takes its list with it.
    visibility: clip && (at.bottom <= clip.top || at.top >= clip.bottom) ? 'hidden' : '',
  });
}

/** Keeps `list` beside `field` while it shows. It is drawn in the browser's top layer, so no form that scrolls cuts it off and it
 *  stays inside its dialog for a screen reader. `holds` changes with what makes it taller or shorter. */
export function useListPlace(
  shown: boolean,
  holds: string,
  field: RefObject<HTMLInputElement | null>,
  list: RefObject<HTMLDivElement | null>,
): void {
  const band = useVisualViewportBand(shown);
  const phone = useIsMobileViewport();
  useLayoutEffect(() => {
    const el = list.current;
    if (!shown || !el || typeof el.showPopover !== 'function') return;
    el.setAttribute('popover', 'manual');
    el.showPopover();
  }, [shown, list]);
  // As it opens, and as the keyboard comes or goes: never while the person scrolls.
  const height = band?.height;
  useLayoutEffect(() => {
    const at = field.current;
    const el = list.current;
    const scroller = phone && shown && at ? scrollerOf(at) : null;
    if (!at || !el || !scroller) return;
    const box = scroller.getBoundingClientRect();
    const seen = seenIn(height === undefined ? null : readVisualViewportBand());
    scroller.scrollTop += scrollFor(
      at.getBoundingClientRect(),
      labelTopOf(at),
      { top: Math.max(seen.top, box.top), bottom: seen.bottom },
      wantsOf(el),
    );
  }, [phone, shown, height, field, list]);
  useLayoutEffect(() => {
    const at = field.current;
    const el = list.current;
    if (!shown || !at || !el) return;
    put(at, el, band);
    let frame = 0;
    const again = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => put(at, el, readVisualViewportBand()));
    };
    // Once more after this paint: a dialog may have moved itself clear of the keyboard.
    again();
    const scrolled = (e: Event) => {
      if (e.target !== el) again();
    };
    window.addEventListener('scroll', scrolled, { capture: true, passive: true });
    window.addEventListener('resize', again);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', scrolled, { capture: true });
      window.removeEventListener('resize', again);
    };
  }, [shown, holds, band, field, list]);
}

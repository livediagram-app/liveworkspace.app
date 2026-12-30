'use client';

// A row of category chips, each with its count, one pressed at a time (All first, by the caller's list): the layout
// gallery's categories and a logo page's display library. The row scrolls sideways rather than wrapping, unless
// `wrap` is set for a narrow home (a menu flyout). A sideways row takes a mouse wheel's up and down as left and right
// (it has nothing to scroll the other way), and the edge with chips past it fades out (the editors' `scroll-edge-fade`),
// so a chip past the edge is neither out of a mouse's reach nor out of sight. The chosen chip is brought into view as the row
// appears and whenever the choice changes.

import { useEffect, useLayoutEffect, useRef } from 'react';

// The room kept between the chosen chip and the row's faded edge.
const EDGE = 24;

export type CategoryChip = { id: string; label: string; count: number };

export function CategoryChips({
  chips,
  value,
  onChoose,
  ariaLabel,
  wrap = false,
  countLabel,
}: {
  chips: readonly CategoryChip[];
  value: string;
  onChoose: (id: string) => void;
  ariaLabel: string;
  wrap?: boolean;
  /** The count in words for a chip's accessible name ("All, 55 templates"), so it is never read run together with the
   *  label ("All55"). Without it the name is the label and the count as they show. */
  countLabel?: (count: number) => string;
}) {
  const row = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = row.current;
    if (wrap || !el) return;
    // Not passive: a wheel the row takes must not also scroll what is behind it. At either end the wheel passes on.
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      const room = el.scrollWidth - el.clientWidth;
      if (room <= 0) return;
      const step = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
      const to = Math.min(room, Math.max(0, el.scrollLeft + step));
      if (to === el.scrollLeft) return;
      e.preventDefault();
      el.scrollLeft = to;
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [wrap]);
  useLayoutEffect(() => {
    const el = row.current;
    const chip = el?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (wrap || !el || !chip) return;
    const box = el.getBoundingClientRect();
    if (box.right <= box.left) return;
    const at = chip.getBoundingClientRect();
    // Only the row scrolls (never the sheet round it), by the least that shows the whole chip clear of the fade.
    if (at.right > box.right - EDGE) el.scrollLeft += at.right - (box.right - EDGE);
    else if (at.left < box.left + EDGE) el.scrollLeft += at.left - (box.left + EDGE);
  }, [value, wrap]);
  return (
    <div
      ref={row}
      role="group"
      aria-label={ariaLabel}
      className={
        wrap
          ? 'flex shrink-0 flex-wrap gap-1.5'
          : 'scroll-edge-fade -mx-1 flex shrink-0 gap-1.5 overflow-x-auto overscroll-x-contain px-1 pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden'
      }
    >
      {chips.map((c) => {
        const on = c.id === value;
        return (
          <button
            key={c.id}
            type="button"
            aria-pressed={on}
            aria-label={countLabel ? `${c.label}, ${countLabel(c.count)}` : undefined}
            onClick={() => onChoose(c.id)}
            className={`flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium transition focus-visible:outline-2 focus-visible:outline-brand-600 ${
              on
                ? 'bg-brand-700 text-white shadow-sm dark:bg-brand-600'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            <span className="text-optical-line">{c.label}</span>
            {/* The chosen chip's count: white/80 on brand-700 holds AA, but brand-600 in dark mode needs white/90
                (4.48:1 at /80, 5.2:1 at /90). */}
            <span
              className={`text-optical-line tabular-nums text-[10px] ${on ? 'text-white/80 dark:text-white/90' : 'text-slate-500 dark:text-slate-400'}`}
            >
              {c.count}
            </span>
          </button>
        );
      })}
    </div>
  );
}

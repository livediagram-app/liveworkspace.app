'use client';

// A row of equal segments, one chosen, its highlight sliding between them (SegmentSlider): a
// radiogroup of short choices (a guide strength, a number of copies). The arrow keys move the choice, as a radio
// group's do (Left and Up back, Right and Down on, wrapping; Home and End to the ends), focus following it. The
// group is one Tab stop, the chosen segment (the first open one when none is), as a radio group is. A `locked`
// choice (one the plan doesn't include, wearing its mark in `aside`) is never chosen: the arrow keys pass over it, and a
// click, Enter or Space on it calls `onLocked`, which opens the way to it (Reader Insights' longer ranges on Free), so it
// keeps a Tab stop of its own.
import type { KeyboardEvent, ReactNode } from 'react';
import { ACTIVE_SEGMENT, SEGMENT_REST, SEGMENT_TRACK } from '@liveworkspace/ui';
import { SegmentSlider } from './SegmentSlider';

export function SegmentedRadio<T extends string | number>({
  label,
  options,
  value,
  onChange,
  onLocked,
  className = '',
  size = 'md',
}: {
  // The group's accessible name.
  label: string;
  options: readonly { id: T; label: string; locked?: boolean; aside?: ReactNode }[];
  value: T;
  onChange: (id: T) => void;
  /** A locked choice was pressed: never chosen, this opens the way to it. */
  onLocked?: (id: T) => void;
  className?: string;
  // `lg`: a phone filter row's 40px control, matching the search and select beside it.
  size?: 'md' | 'lg';
}) {
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const at = options.findIndex((o) => o.id === value);
    const step: Record<string, number> = {
      ArrowLeft: -1,
      ArrowUp: -1,
      ArrowRight: 1,
      ArrowDown: 1,
    };
    // The open choices only: a locked one is passed over, as a disabled radio is.
    const open = options.flatMap((o, i) => (o.locked ? [] : [i]));
    if (open.length === 0) return;
    const pos = open.indexOf(at);
    let next: number;
    if (e.key === 'Home') next = open[0]!;
    else if (e.key === 'End') next = open[open.length - 1]!;
    else if (e.key in step)
      next = pos < 0 ? open[0]! : open[(pos + step[e.key]! + open.length) % open.length]!;
    else return;
    e.preventDefault();
    const radios = e.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]');
    radios[next]?.focus();
    if (next !== at) onChange(options[next]!.id);
  };
  const chosen = options.find((o) => o.id === value && !o.locked);
  const tabStop = (chosen ?? options.find((o) => !o.locked))?.id;
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={`relative grid rounded-lg p-0.5 ${size === 'lg' ? 'h-10' : ''} ${SEGMENT_TRACK} ${className}`}
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
      onKeyDown={onKeyDown}
    >
      <SegmentSlider
        count={options.length}
        index={options.findIndex((o) => o.id === value)}
        className={ACTIVE_SEGMENT}
      />
      {options.map((o) => {
        const on = o.id === value;
        return (
          <button
            key={String(o.id)}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={o.locked || o.id === tabStop ? 0 : -1}
            data-locked={o.locked || undefined}
            onClick={() => (o.locked ? onLocked?.(o.id) : onChange(o.id))}
            className={`relative z-10 cursor-pointer rounded-md font-medium transition-colors focus-visible:outline-2 focus-visible:outline-brand-600 ${size === 'lg' ? 'h-full px-3 text-[13px]' : 'py-1 text-xs'} ${
              on ? 'text-white' : SEGMENT_REST
            } ${o.aside ? 'inline-flex items-center justify-center gap-1' : ''}`}
          >
            {o.label}
            {o.aside}
          </button>
        );
      })}
    </div>
  );
}

'use client';

// A row of equal segments, one chosen, its highlight sliding between them (SegmentSlider): a
// radiogroup of short choices (a guide strength, a number of copies). The arrow keys move the choice, as a radio
// group's do (Left and Up back, Right and Down on, wrapping; Home and End to the ends), focus following it.
import type { KeyboardEvent } from 'react';
import { ACTIVE_SEGMENT, SEGMENT_REST, SEGMENT_TRACK } from '@liveworkspace/ui';
import { SegmentSlider } from './SegmentSlider';

export function SegmentedRadio<T extends string | number>({
  label,
  options,
  value,
  onChange,
  className = '',
  size = 'md',
}: {
  // The group's accessible name.
  label: string;
  options: readonly { id: T; label: string }[];
  value: T;
  onChange: (id: T) => void;
  className?: string;
  // `lg`: a phone filter row's 40px control, matching the search and select beside it.
  size?: 'md' | 'lg';
}) {
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const at = options.findIndex((o) => o.id === value);
    const last = options.length - 1;
    const step: Record<string, number> = {
      ArrowLeft: -1,
      ArrowUp: -1,
      ArrowRight: 1,
      ArrowDown: 1,
    };
    let next: number;
    if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = last;
    else if (e.key in step)
      next = at < 0 ? 0 : (at + step[e.key]! + options.length) % options.length;
    else return;
    e.preventDefault();
    const radios = e.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]');
    radios[next]?.focus();
    if (next !== at) onChange(options[next]!.id);
  };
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
            onClick={() => onChange(o.id)}
            className={`relative z-10 cursor-pointer rounded-md font-medium transition-colors focus-visible:outline-2 focus-visible:outline-brand-600 ${size === 'lg' ? 'h-full px-3 text-[13px]' : 'py-1 text-xs'} ${
              on ? 'text-white' : SEGMENT_REST
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

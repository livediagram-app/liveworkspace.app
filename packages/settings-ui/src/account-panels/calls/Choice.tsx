'use client';

// The card both of Settings › Calls' choices are made on (liveworkspace/docs/specs/004-index/item-calls.md "Your Calls
// Space", "The room behind a new Meeting").
import type { ReactNode } from 'react';
import { lucideGlyph } from '@liveworkspace/ui';
import { lucideCheck } from '@liveworkspace/icons/lucide';

const CheckGlyph = /* @__PURE__ */ lucideGlyph(lucideCheck, 12);

// One card of the choice: a native radio under the whole card, so arrows move between them and Space picks.
const CARD =
  'group relative flex cursor-pointer flex-col overflow-hidden rounded-xl border bg-white text-left transition-[border-color,box-shadow] duration-micro has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-emerald-500 has-[:focus-visible]:ring-offset-2 has-[:focus-visible]:ring-offset-white dark:bg-slate-900 dark:has-[:focus-visible]:ring-offset-slate-900';
const CARD_IDLE =
  'border-slate-200 hover:border-slate-300 hover:shadow-sm dark:border-slate-700 dark:hover:border-slate-600';
const CARD_ON =
  'border-emerald-600 shadow-sm ring-1 ring-emerald-600 dark:border-emerald-400 dark:ring-emerald-400';
const CARD_WARN =
  'border-amber-500 ring-1 ring-amber-500 dark:border-amber-400 dark:ring-amber-400';

function Tick() {
  return (
    <span
      aria-hidden
      className="absolute top-2 right-2 flex size-5 items-center justify-center rounded-full bg-emerald-600 text-white shadow-sm dark:bg-emerald-400 dark:text-slate-900"
    >
      <CheckGlyph />
    </span>
  );
}

/** A choice as a card. `group`: the radio group it is one of; `card` names it for a test, `describedBy` the line that
 *  says more. */
export function Choice({
  checked,
  warn = false,
  onSelect,
  label,
  children,
  className = '',
  group = 'call-space',
  card,
  describedBy,
}: {
  checked: boolean;
  warn?: boolean;
  onSelect: () => void;
  label: string;
  children: ReactNode;
  className?: string;
  group?: 'call-space' | 'call-room';
  card: string;
  describedBy?: string;
}) {
  return (
    <label
      {...{ [`data-${group}`]: card }}
      className={`${CARD} ${checked ? (warn ? CARD_WARN : CARD_ON) : CARD_IDLE} ${className}`}
    >
      <input
        type="radio"
        name={group}
        className="sr-only"
        checked={checked}
        onChange={onSelect}
        aria-label={label}
        aria-describedby={describedBy}
      />
      {children}
      {checked && !warn && <Tick />}
    </label>
  );
}

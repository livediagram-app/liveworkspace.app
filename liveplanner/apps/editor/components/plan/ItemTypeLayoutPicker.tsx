'use client';

// The type editor's Layout tab (docs/specs/026-plan/item-types.md "Editing a type": Layout, and "Card layouts"): one
// radio group of the four card layouts, two tiles to a row (one on a phone), each a small drawing of the layout in
// the type's colour, its name and when it suits. The chosen tile is ringed in the brand colour with a tick. Arrow
// keys move between the tiles and pick, as a radio group does; Home and End go to the ends. A pick is part of the
// editor's draft, saved with the type.
import { useId, useRef, type KeyboardEvent } from 'react';
import {
  CARD_PANEL_LAYOUTS,
  CARD_PANEL_LAYOUT_NAMES,
  CARD_PANEL_LAYOUT_WHEN,
  type CardPanelLayout,
} from '@liveplanner/items';
import { CheckIcon } from '@liveplanner/ui';
import { track } from '@/lib/telemetry';
import { CardLayoutPreview } from './card-layout-previews';

const COUNT = CARD_PANEL_LAYOUTS.length;

// Where a key moves the choice from index `i`: back for Left and Up, on for Right and Down (wrapping), the ends for
// Home and End; null for any other key.
function keyTarget(key: string, i: number): number | null {
  if (key === 'ArrowRight' || key === 'ArrowDown') return (i + 1) % COUNT;
  if (key === 'ArrowLeft' || key === 'ArrowUp') return (i + COUNT - 1) % COUNT;
  if (key === 'Home') return 0;
  if (key === 'End') return COUNT - 1;
  return null;
}

export function ItemTypeLayoutPicker({
  value,
  onChange,
  color,
  disabled = false,
}: {
  value: CardPanelLayout;
  onChange: (next: CardPanelLayout) => void;
  // The type's colour, for the drawings.
  color: string;
  // Someone who may not change the type sees the choice but cannot make one.
  disabled?: boolean;
}) {
  const base = useId();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const pick = (next: CardPanelLayout) => {
    if (disabled || next === value) return;
    track('Plan', 'Changed', 'CardLayout');
    onChange(next);
  };
  const onKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const to = keyTarget(e.key, i);
    if (to === null || disabled) return;
    e.preventDefault();
    pick(CARD_PANEL_LAYOUTS[to]!);
    refs.current[to]?.focus();
  };
  return (
    <div className="flex flex-col gap-3">
      <div
        role="radiogroup"
        aria-label="Card layout"
        aria-disabled={disabled || undefined}
        className="grid grid-cols-1 gap-3 sm:grid-cols-2"
      >
        {CARD_PANEL_LAYOUTS.map((id, i) => {
          const chosen = id === value;
          return (
            <button
              key={id}
              ref={(el) => {
                refs.current[i] = el;
              }}
              type="button"
              role="radio"
              aria-checked={chosen}
              aria-labelledby={`${base}-${id}-name`}
              aria-describedby={`${base}-${id}-when`}
              tabIndex={chosen ? 0 : -1}
              disabled={disabled}
              onClick={() => pick(id)}
              onKeyDown={(e) => onKey(e, i)}
              className={`relative flex min-h-11 cursor-pointer flex-col gap-2 rounded-xl border bg-white p-2.5 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 focus-visible:ring-offset-2 focus-visible:ring-offset-white active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 disabled:active:scale-100 motion-reduce:transition-none motion-reduce:active:scale-100 dark:bg-slate-900 dark:focus-visible:ring-offset-slate-900 ${
                chosen
                  ? 'border-brand-500 ring-2 ring-brand-500 dark:border-brand-400 dark:ring-brand-400'
                  : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50/60 disabled:hover:border-slate-200 disabled:hover:bg-white dark:border-slate-700 dark:hover:border-slate-500 dark:hover:bg-slate-800/40 dark:disabled:hover:border-slate-700 dark:disabled:hover:bg-slate-900'
              }`}
            >
              <span className="block overflow-hidden rounded-lg bg-slate-50 p-1.5 dark:bg-slate-800/60">
                <CardLayoutPreview layout={id} color={color} />
              </span>
              <span className="flex flex-col gap-0.5 px-0.5 pb-0.5">
                <span
                  id={`${base}-${id}-name`}
                  className="text-[13px] font-semibold text-slate-900 dark:text-slate-50"
                >
                  {CARD_PANEL_LAYOUT_NAMES[id]}
                </span>
                <span
                  id={`${base}-${id}-when`}
                  className="text-[12px] leading-snug text-slate-500 dark:text-slate-400"
                >
                  {CARD_PANEL_LAYOUT_WHEN[id]}
                </span>
              </span>
              {chosen ? (
                <span
                  aria-hidden
                  className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-brand-700 text-white shadow-sm ring-2 ring-white dark:bg-brand-600 dark:ring-slate-900"
                >
                  <CheckIcon size={12} />
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
      <p className="text-[12px] text-slate-500 dark:text-slate-400">
        Cards open in this layout on every board. Nothing on the cards changes.
      </p>
    </div>
  );
}

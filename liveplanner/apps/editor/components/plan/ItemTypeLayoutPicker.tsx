'use client';

// The type editor's Layout tab (docs/specs/026-plan/item-types.md "Editing a type": Layout, and "Card layouts"): a list
// and a live preview. One radio group of the four card layouts, each its name over a short line on when it suits,
// beside one sample card of this type drawn in the chosen layout by the card panel's own components
// (CardLayoutSample), redrawn as the draft changes. On a phone the sample sits above the list. Arrow keys move and
// pick, as a radio group does; Home and End go to the ends. A pick is part of the editor's draft, saved with the type.
import { useId, useMemo, useRef, type KeyboardEvent } from 'react';
import {
  CARD_PANEL_LAYOUTS,
  CARD_PANEL_LAYOUT_HINT,
  CARD_PANEL_LAYOUT_NAMES,
  indefiniteArticle,
  withCardPanelLayout,
  type CardPanelLayout,
  type ItemTypeDef,
} from '@liveplanner/items';
import { track } from '@/lib/telemetry';
import { CardLayoutSample, sampleFocus, type SampleBaseline } from './CardLayoutSample';
import { usePlan } from './PlanContext';

const COUNT = CARD_PANEL_LAYOUTS.length;
const NO_NAMES: ReadonlyMap<string, string> = new Map();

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
  type,
  saved,
  statuses,
  disabled = false,
}: {
  value: CardPanelLayout;
  onChange: (next: CardPanelLayout) => void;
  // The type as the editor's draft holds it: the sample card is one of it.
  type: ItemTypeDef;
  // The type as the editor opened on it: a field added or changed since is the one the sample shows.
  saved: SampleBaseline;
  // The boards' statuses, for the sample's status track.
  statuses: readonly { status: string; name: string }[];
  // Someone who may not change the type sees the choice but cannot make one.
  disabled?: boolean;
}) {
  const base = useId();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const statusNames = usePlan()?.statusNames ?? NO_NAMES;
  // The draft in the layout the list shows (the draft's own, as the two move together).
  const shown = useMemo(() => withCardPanelLayout(type, value), [type, value]);
  const focus = useMemo(() => sampleFocus(type, saved), [type, saved]);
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
  const typeName = type.label.trim() || 'new';
  return (
    <div className="flex flex-col gap-4 sm:grid sm:grid-cols-[18.5rem_minmax(0,1fr)] sm:items-start sm:gap-4">
      <div
        role="radiogroup"
        aria-label="Card layout"
        aria-disabled={disabled || undefined}
        className="order-2 flex flex-col gap-1.5 sm:order-1"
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
              className={`grid min-h-14 cursor-pointer grid-cols-[1.125rem_minmax(0,1fr)] items-start gap-2.5 rounded-[10px] border-[1.5px] px-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 focus-visible:ring-offset-2 focus-visible:ring-offset-white disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none dark:focus-visible:ring-offset-slate-900 ${
                chosen
                  ? 'border-brand-500 bg-brand-50 dark:border-brand-400 dark:bg-brand-500/15'
                  : 'border-transparent hover:border-slate-300 hover:bg-slate-50 disabled:hover:border-transparent disabled:hover:bg-transparent dark:hover:border-slate-600 dark:hover:bg-slate-800/50'
              }`}
            >
              <span
                aria-hidden
                className={`mt-px flex size-[1.125rem] items-center justify-center rounded-full bg-white dark:bg-slate-900 ${
                  chosen
                    ? 'border-[5px] border-brand-700 dark:border-brand-400'
                    : 'border-[1.5px] border-slate-400 dark:border-slate-500'
                }`}
              />
              <span className="flex min-w-0 flex-col gap-0.5">
                <span
                  id={`${base}-${id}-name`}
                  className={`text-[13px] font-semibold ${chosen ? 'text-brand-800 dark:text-brand-200' : 'text-slate-900 dark:text-slate-50'}`}
                >
                  {CARD_PANEL_LAYOUT_NAMES[id]}
                </span>
                <span
                  id={`${base}-${id}-when`}
                  className="text-[12px] leading-snug text-slate-600 dark:text-slate-400"
                >
                  {CARD_PANEL_LAYOUT_HINT[id]}
                </span>
              </span>
            </button>
          );
        })}
      </div>
      <figure className="order-1 m-0 flex min-w-0 flex-col gap-2 sm:order-2">
        <figcaption className="flex items-center justify-between gap-2 text-[12px] text-slate-600 dark:text-slate-400">
          <span className="min-w-0 truncate">
            {indefiniteArticle(typeName) === 'an' ? 'An' : 'A'} {typeName} card in{' '}
            <strong className="font-semibold text-slate-800 dark:text-slate-200">
              {CARD_PANEL_LAYOUT_NAMES[value]}
            </strong>
          </span>
          <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            <span className="text-optical-line">Sample values</span>
          </span>
        </figcaption>
        <CardLayoutSample
          type={shown}
          statuses={statuses}
          statusNames={statusNames}
          focus={focus}
        />
      </figure>
    </div>
  );
}

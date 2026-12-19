'use client';

// A widget's bar while a dashboard's layout is edited, Home's and every space's alike (one-explorer.md "Edit layout",
// "One set of widgets"): a grip to drag it by (its arrow keys move it too), the column it sits in, and Remove where
// the widget can go. One bar for every dashboard (owner, 2026-12-13).

import { useId } from 'react';
import { Tooltip } from '@liveworkspace/ui';
import { FOCUS_RING } from '../../ui/classes';
import { GripIcon, RemoveIcon } from './home-icons';

// 32 px under a mouse, 44 px on a touch screen (the editors' panel's sheet, a tablet).
const MOVE_BUTTON = `inline-flex size-8 pointer-coarse:size-11 cursor-pointer items-center justify-center rounded-lg text-slate-600 transition duration-micro hover:bg-white hover:text-slate-900 disabled:cursor-default disabled:opacity-35 disabled:hover:bg-transparent dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white ${FOCUS_RING}`;

const BAR =
  'flex items-center gap-1 rounded-t-[19px] border-b border-dashed border-brand-200 bg-brand-50/70 px-1.5 py-1 dark:border-brand-400/30 dark:bg-brand-500/10';
const LABEL =
  'min-w-0 flex-1 truncate text-[12px] font-semibold text-brand-800 dark:text-brand-200';

/** The bar of a widget that stays where it is while the layout is edited (the editors' panel's This <Kind>, "Always
 *  first"): the same strip, with what it says in place of the grip and Remove. */
export function WidgetFixedBar({ label }: { label: string }) {
  return (
    <div data-widget-edit-bar="" data-widget-fixed="" className={BAR}>
      <span className="inline-flex size-8 shrink-0 pointer-coarse:size-11" aria-hidden />
      <span className={LABEL}>{label}</span>
    </div>
  );
}

export function WidgetEditBar({
  name,
  place,
  onGrab,
  onStep,
  column,
  onCross,
  onRemove,
}: {
  name: string;
  /** Where it sits in its column, for Up and Down. */
  place: { index: number; size: number };
  /** Its column's name ("Main column", "Left column"). */
  column: string;
  onGrab: (e: React.PointerEvent) => void;
  onStep: (by: -1 | 1) => void;
  /** Left (-1) or Right (1) to the next column. */
  onCross: (by: -1 | 1) => void;
  /** Remove, where the widget can go; Home's four movable widgets have none. */
  onRemove?: () => void;
}) {
  const hintId = useId();
  // The grip is the one move control (owner, 2026-12-12: no arrow buttons): drag it, or focus it and press the arrow
  // keys (Up and Down in the column, Left and Right to the other column).
  const onKey = (e: React.KeyboardEvent) => {
    const step = { ArrowUp: -1, ArrowDown: 1 }[e.key] as -1 | 1 | undefined;
    const cross = { ArrowLeft: -1, ArrowRight: 1 }[e.key] as -1 | 1 | undefined;
    if (step && !(step === -1 ? place.index === 0 : place.index === place.size - 1)) onStep(step);
    else if (cross) onCross(cross);
    else return;
    e.preventDefault();
  };
  return (
    <div data-widget-edit-bar="" className={BAR}>
      <span id={hintId} className="sr-only">
        Arrow keys move it.
      </span>
      <Tooltip label={`Drag ${name}`}>
        <button
          type="button"
          aria-label={`Drag ${name}`}
          aria-describedby={hintId}
          onPointerDown={onGrab}
          onKeyDown={onKey}
          className={`${MOVE_BUTTON} cursor-grab touch-none active:cursor-grabbing`}
        >
          <GripIcon size={16} />
        </button>
      </Tooltip>
      <span className={LABEL}>{column}</span>
      {onRemove ? (
        <Tooltip label={`Remove ${name}`}>
          <button
            type="button"
            aria-label={`Remove ${name}`}
            onClick={onRemove}
            className={`${MOVE_BUTTON} hover:!bg-red-50 hover:!text-red-700 dark:hover:!bg-red-500/15 dark:hover:!text-red-300`}
          >
            <RemoveIcon size={15} />
          </button>
        </Tooltip>
      ) : null}
    </div>
  );
}

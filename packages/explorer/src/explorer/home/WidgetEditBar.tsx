'use client';

// A movable widget's bar while Home's layout is edited (one-explorer.md "Edit layout"): a grip to drag it by, its
// name, and its moves as real buttons (Move Up, Move Down, Move to Main or Move to Side), each named and with a
// tooltip, so keys and touch move it as a pointer does. An added widget has Remove beside its moves.

import { useId } from 'react';
import { Tooltip } from '@liveworkspace/ui';
import { FOCUS_RING } from '../../ui/classes';
import type { WidgetPlace } from './dashboard';
import { GripIcon, RemoveIcon } from './home-icons';

const MOVE_BUTTON = `inline-flex size-8 cursor-pointer items-center justify-center rounded-lg text-slate-600 transition duration-micro hover:bg-white hover:text-slate-900 disabled:cursor-default disabled:opacity-35 disabled:hover:bg-transparent dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white ${FOCUS_RING}`;

export function WidgetEditBar({
  name,
  place,
  onGrab,
  onStep,
  onCross,
  onRemove,
}: {
  name: string;
  place: WidgetPlace;
  onGrab: (e: React.PointerEvent) => void;
  onStep: (by: -1 | 1) => void;
  onCross: () => void;
  /** An added widget's Remove (one-explorer.md "Widgets you add"); the four movable widgets have none. */
  onRemove?: () => void;
}) {
  const hintId = useId();
  // The grip is the one move control (owner, 2026-12-12: no arrow buttons): drag it, or focus it and press the arrow
  // keys (Up and Down in the column, Left and Right to the other column).
  const onKey = (e: React.KeyboardEvent) => {
    const step = { ArrowUp: -1, ArrowDown: 1 }[e.key] as -1 | 1 | undefined;
    if (step && !(step === -1 ? place.index === 0 : place.index === place.size - 1)) onStep(step);
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') onCross();
    else return;
    e.preventDefault();
  };
  return (
    <div
      data-widget-edit-bar=""
      className="flex items-center gap-1 rounded-t-[19px] border-b border-dashed border-brand-200 bg-brand-50/70 px-1.5 py-1 dark:border-brand-400/30 dark:bg-brand-500/10"
    >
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
      <span className="min-w-0 flex-1 truncate text-[12px] font-semibold text-brand-800 dark:text-brand-200">
        {place.column === 'main' ? 'Main column' : 'Side column'}
      </span>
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

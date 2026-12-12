'use client';

// A widget's bar while a space's Dashboard layout is edited (one-explorer.md "One set of widgets"), as Home's
// WidgetEditBar: the column it sits in, then its moves as real buttons (Up, Down, to the column on its left or right),
// each named and with a tooltip, and Remove. Every widget here can be removed and added back from Add Widget.

import { useId } from 'react';
import { Tooltip } from '@liveworkspace/ui';
import { FOCUS_RING } from '../../ui/classes';
import { GripIcon, RemoveIcon } from '../home/home-icons';
import { COLUMN_NAMES, type SpacePlace } from './space-layout';

const MOVE_BUTTON = `inline-flex size-8 cursor-pointer items-center justify-center rounded-lg text-slate-600 transition duration-micro hover:bg-white hover:text-slate-900 disabled:cursor-default disabled:opacity-35 disabled:hover:bg-transparent dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white ${FOCUS_RING}`;

export function SpaceEditBar({
  name,
  place,
  onGrab,
  onStep,
  onCross,
  onRemove,
}: {
  name: string;
  place: SpacePlace;
  /** The grip's pointerdown: a drag, as on Home. */
  onGrab: (e: React.PointerEvent) => void;
  onStep: (by: -1 | 1) => void;
  onCross: (by: -1 | 1) => void;
  onRemove: () => void;
}) {
  const hintId = useId();
  // The grip is the one move control (owner, 2026-12-12: no arrow buttons): drag it, or focus it and press the arrow
  // keys (Up and Down in the column, Left and Right to the next column), so a keyboard moves a widget too.
  const onKey = (e: React.KeyboardEvent) => {
    const step = { ArrowUp: -1, ArrowDown: 1 }[e.key] as -1 | 1 | undefined;
    const cross = { ArrowLeft: -1, ArrowRight: 1 }[e.key] as -1 | 1 | undefined;
    if (step && !(step === -1 ? place.index === 0 : place.index === place.size - 1)) onStep(step);
    else if (cross) onCross(cross);
    else return;
    e.preventDefault();
  };
  return (
    <div
      data-space-edit-bar=""
      className="mb-2 flex items-center gap-1 rounded-xl border border-dashed border-brand-200 bg-brand-50/70 px-1.5 py-1 dark:border-brand-400/30 dark:bg-brand-500/10"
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
        {COLUMN_NAMES[place.column]}
      </span>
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
    </div>
  );
}

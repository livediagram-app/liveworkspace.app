'use client';

// Set Up Sprint Planning's Capacity (docs/specs/026-plan/session-tabs.md "Sprint Planning"): a row in the set-up's
// Limits, an optional number of estimate points the committed cards are tallied against, empty for none. Also the
// note under Card Types for a picked type with no Estimate field, whose cards always count as no estimate.
import { useId } from 'react';
import type { ItemTypeDef } from '@liveplanner/items';
import { SESSION_CAPACITY_MAX, sessionCapacity } from '@liveplanner/project';
import { noEstimateNote, typesWithoutEstimate } from './planning-words';

export function CapacityRow({
  capacity,
  onChange,
}: {
  capacity: number | undefined;
  onChange: (capacity: number | undefined) => void;
}) {
  const id = useId();
  return (
    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5" data-session-capacity="">
      <label htmlFor={id} className="w-[4.5rem] text-[13px] text-slate-600 dark:text-slate-300">
        Capacity
      </label>
      <input
        id={id}
        type="number"
        inputMode="numeric"
        min={1}
        max={SESSION_CAPACITY_MAX}
        value={capacity ?? ''}
        placeholder="None"
        aria-label="Capacity in points"
        onChange={(e) =>
          onChange(e.target.value === '' ? undefined : sessionCapacity(Number(e.target.value)))
        }
        className="h-9 w-20 rounded-lg border border-slate-200 bg-white px-2.5 text-[13px] tabular-nums dark:border-slate-700 dark:bg-slate-900 max-sm:h-10 max-sm:text-[16px]"
      />
      <span className="text-[13px] text-slate-600 dark:text-slate-300">points</span>
      <span className="text-[12px] text-slate-500 dark:text-slate-400">
        Optional. Amber near it, red past it; it never stops a Commit.
      </span>
    </div>
  );
}

// The note under Card Types: which picked types have no Estimate field, or nothing.
export function NoEstimateNote({ picked }: { picked: readonly ItemTypeDef[] }) {
  const note = noEstimateNote(typesWithoutEstimate(picked));
  return note ? (
    <p className="text-[12px] text-amber-700 dark:text-amber-400" data-no-estimate-note="">
      {note}
    </p>
  ) : null;
}

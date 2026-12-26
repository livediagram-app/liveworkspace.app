'use client';

// A Date Range field in the card panel (docs/specs/026-plan/item-types.md "Date Range"): From and To, two date boxes,
// or two date-and-time boxes when the field includes times. Setting one end with none set fills both; moving one end
// past the other moves the other with it, so the range is always whole and in order. Clearing either end clears the
// range, as does its one Clear, beside both ends (date-fields.md "Clearing a date").
import { DateClear, DateInput } from '@liveplanner/ui';
import {
  rangeWithEnd,
  readRange,
  type CustomFieldDef,
  type ItemFieldValue,
} from '@liveplanner/items';
import { useRef, useState } from 'react';
import { DateTimeInput } from './DateTimeInput';

export function DateRangeField({
  id,
  field,
  value,
  disabled,
  onSave,
}: {
  id: string;
  field: Pick<CustomFieldDef, 'label' | 'withTime'>;
  value: ItemFieldValue | undefined;
  disabled: boolean;
  onSave: (value: ItemFieldValue | undefined) => void;
}) {
  const range = readRange(value);
  // A stored range of the other shape (days on a timed field, or the reverse) shows empty until the next edit.
  const timed = field.withTime === true;
  const r = range && range.timed === timed ? range : undefined;
  // Bumped by the range's Clear, for both boxes (DateInput `clears`).
  const [clears, setClears] = useState(0);
  // The range as it was when an end began to be typed. Typing 15 passes through the 1st, a whole day that saves, and
  // may pass the other end: each save while the box has focus is worked out from here, so the other end comes back.
  const typing = useRef<{
    role: 'start' | 'due';
    from: readonly string[] | undefined;
    saved: string;
  } | null>(null);
  const set = (role: 'start' | 'due', end: string | undefined) => {
    const now = r ? [r.start, r.end] : undefined;
    const held = typing.current;
    // Still this typing's own range, not one changed from elsewhere meanwhile.
    const ours =
      held?.role === role && (String(now) === held.saved || String(now) === String(held.from));
    const from = ours ? held.from : now;
    if (end === undefined) {
      typing.current = null;
      onSave(undefined);
      return;
    }
    const next = rangeWithEnd(from ? [...from] : undefined, role, end);
    typing.current = { role, from, saved: String(next) };
    onSave(next);
  };
  const box = (role: 'start' | 'due', word: string) => {
    const end = role === 'start' ? r?.start : r?.end;
    const label = `${field.label}: ${word}`;
    return (
      // Its word and box are the grid's own cells (below), still one label.
      <label className="contents">
        <span
          className={`text-[11px] font-medium text-slate-500 dark:text-slate-400${role === 'due' ? ' mt-0.5' : ''}`}
        >
          {word}
        </span>
        {timed ? (
          <DateTimeInput
            id={role === 'start' ? id : `${id}-to`}
            label={label}
            value={end}
            disabled={disabled}
            clearable={false}
            clears={clears}
            onCommit={(v) => set(role, v)}
          />
        ) : (
          <DateInput
            id={role === 'start' ? id : `${id}-to`}
            aria-label={label}
            compact
            disabled={disabled}
            clearable={false}
            clears={clears}
            value={end}
            onCommit={(v) => set(role, v)}
          />
        )}
      </label>
    );
  };
  return (
    // One end a row, its word above it: the panel's column is too narrow for two date boxes side by side, and a
    // date-and-time box needs the column's whole width. One Clear for the range, after To, its row's height
    // (date-fields.md "Clearing a date"); its column keeps From's box as wide as To's.
    <div
      role="group"
      aria-label={field.label}
      onBlur={() => {
        typing.current = null;
      }}
      className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] gap-x-2 gap-y-0.5 [&_input]:min-w-0 [&>label>*]:col-start-1"
    >
      {box('start', 'From')}
      {box('due', 'To')}
      {disabled ? null : (
        <div className="col-start-2 row-start-4 flex">
          <DateClear
            label={`Clear ${field.label}`}
            shown={r !== undefined}
            onClear={() => {
              // Both boxes show the cleared range, From with focus back in it.
              setClears((n) => n + 1);
              onSave(undefined);
            }}
            returnFocus={() => document.getElementById(id)?.focus()}
          />
        </div>
      )}
    </div>
  );
}

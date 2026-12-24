'use client';

// A date-and-time box (docs/specs/004-interface-design/date-fields.md "Times and ranges"): a `datetime-local` box
// showing a stored moment in the viewer's own zone, with the date box's rules. A whole value saves at once, a
// part-typed one waits, leaving puts the saved one back, and clearing clears it, with the date box's Clear beside it
// ("Clearing a date"). Saves the UTC instant with the zone it was set in.
import { DATE_CLEAR_ROW, DateClear, TextInput } from '@liveplanner/ui';
import { fromLocalInput, localInputValue } from '@liveplanner/items';
import { useEffect, useRef, type InputHTMLAttributes } from 'react';

// Four-digit years only, as the date box.
const MIN = '1000-01-01T00:00';
const MAX = '9999-12-31T23:59';

export function DateTimeInput({
  id,
  value,
  disabled,
  label,
  tz,
  clearable = true,
  clears = 0,
  onCommit,
}: {
  id?: string;
  // The stored moment, or undefined for none.
  value: string | undefined;
  disabled?: boolean;
  label?: string;
  // The zone to show and read the moment in; the viewer's own when absent.
  tz?: string;
  // The Clear button beside the box; a Date Range draws one for both its ends instead.
  clearable?: boolean;
  // Bumped by a caller that clears the moment itself (a Date Range's one Clear): the next saved value shows even
  // while the box has focus.
  clears?: number;
  // A whole moment to save, or undefined to clear it. Called only when it differs from `value`.
  onCommit: (value: string | undefined) => void;
}) {
  const inner = useRef<HTMLInputElement>(null);
  const shown = localInputValue(value, tz);
  // Set by Clear (its own, or the caller's through `clears`): the next saved value shows even with focus back in the
  // box. Kept until the saved value changes, which may land after the clear.
  const cleared = useRef(false);
  const lastClears = useRef(clears);
  const lastShown = useRef(shown);

  // A change from elsewhere shows at once, unless the box is being typed in.
  useEffect(() => {
    if (clears !== lastClears.current) cleared.current = true;
    lastClears.current = clears;
    const changed = shown !== lastShown.current;
    lastShown.current = shown;
    const el = inner.current;
    const typing = el?.ownerDocument.activeElement === el && !cleared.current;
    if (changed) cleared.current = false;
    if (el && !typing && el.value !== shown) el.value = shown;
  }, [shown, clears]);

  const props: InputHTMLAttributes<HTMLInputElement> = {
    type: 'datetime-local',
    min: MIN,
    max: MAX,
    step: 60,
    defaultValue: shown,
    onChange: (e) => {
      cleared.current = false;
      const el = e.currentTarget;
      if (el.value === '') {
        // Some parts typed and others empty reads as '' too: that waits.
        if (!el.validity.badInput && value !== undefined) onCommit(undefined);
        return;
      }
      if (el.value === shown) return;
      const next = fromLocalInput(el.value, tz);
      if (next !== undefined) onCommit(next);
    },
    onBlur: (e) => {
      const el = e.currentTarget;
      if (el.value !== shown || el.validity.badInput) el.value = shown;
    },
  };
  const box = (
    <TextInput
      ref={inner}
      id={id}
      aria-label={label}
      disabled={disabled}
      compact
      className="tabular-nums"
      {...props}
    />
  );
  if (!clearable || disabled) return box;
  return (
    <div className={DATE_CLEAR_ROW}>
      {box}
      <DateClear
        label={label ? `Clear ${label}` : 'Clear date'}
        shown={value !== undefined}
        // Drawn only with a moment to clear.
        onClear={() => {
          cleared.current = true;
          onCommit(undefined);
        }}
        returnFocus={() => inner.current?.focus()}
      />
    </div>
  );
}

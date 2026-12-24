'use client';

import {
  forwardRef,
  useEffect,
  useId,
  useImperativeHandle,
  useRef,
  useState,
  type InputHTMLAttributes,
  type MouseEvent,
} from 'react';
import { TextInput, type TextInputProps } from './TextInput';

// The shared date field (docs/specs/004-interface-design/date-fields.md "Typing and saving").
// A native date input reports every keystroke: the first digit of a year reads as 0002, and a
// field with an empty segment reads as ''. Saving each of those as it came cleared the day and
// month mid-typing, so this saves only a whole date, waits on a part-typed one, and puts the
// saved date back when a part-typed one is left.

// The first year a typed date counts as whole: below it, the year is still being typed.
export const DATE_YEAR_MIN = 1000;
const DATE_MIN = '1000-01-01';
// Four-digit years only: the browser's year segment otherwise takes six.
const DATE_MAX = '9999-12-31';

const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

// A real calendar day, `YYYY-MM-DD`, with a whole year (no 31 April, no 0002).
export function isWholeDay(s: string): boolean {
  const m = DAY.exec(s);
  if (!m) return false;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (y < DATE_YEAR_MIN) return false;
  const t = new Date(Date.UTC(y, mo - 1, d));
  return t.getUTCMonth() === mo - 1 && t.getUTCDate() === d;
}

export type DateCommit = { kind: 'set'; day: string } | { kind: 'clear' } | { kind: 'wait' };

// What a date field's raw value means. `partial` is the browser's `validity.badInput`: some
// segments typed, others empty, which also reads as ''.
export function dateCommit(raw: string, partial: boolean): DateCommit {
  if (raw === '') return partial ? { kind: 'wait' } : { kind: 'clear' };
  return isWholeDay(raw) ? { kind: 'set', day: raw } : { kind: 'wait' };
}

// Opens the system date picker on a date field, or focuses it where the browser has no
// `showPicker` (or refuses it, e.g. without a user gesture).
export function openDatePicker(el: HTMLInputElement): void {
  try {
    if (typeof el.showPicker === 'function') {
      el.showPicker();
      return;
    }
  } catch {
    // Falls through to focus.
  }
  el.focus();
}

// The Clear button beside a date field (date-fields.md "Clearing a date"). iOS Safari's picker changes a date but
// never empties it, so a set date is cleared with this, never the browser's own. In words, a gap right of the box;
// a 44px tap area on a touch screen (`touch-target`); hidden but keeping its room while there is nothing to clear,
// so setting or clearing a date never moves the box. Stretches to the box's height in its row.
export function DateClear({
  label,
  shown,
  onClear,
  returnFocus,
  compact = true,
}: {
  // Its name to a screen reader, with its field's: "Clear Due".
  label: string;
  // Whether there is a date to clear.
  shown: boolean;
  onClear: () => void;
  // Puts focus back in the box once cleared (the button hides). Not after a tap: focusing a date box opens iOS's
  // picker.
  returnFocus?: () => void;
  // The 13px type of a compact field, else 14px.
  compact?: boolean;
}) {
  const touch = useRef(false);
  return (
    <button
      type="button"
      aria-label={label}
      disabled={!shown}
      aria-hidden={shown ? undefined : true}
      tabIndex={shown ? undefined : -1}
      onPointerDown={(e) => {
        touch.current = e.pointerType === 'touch' || e.pointerType === 'pen';
      }}
      onClick={(e: MouseEvent<HTMLButtonElement>) => {
        // A click with no pointer is the keyboard's.
        const tapped = e.detail !== 0 && touch.current;
        touch.current = false;
        onClear();
        if (!tapped) returnFocus?.();
      }}
      className={`relative shrink-0 cursor-pointer touch-target rounded-md px-2 font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 active:bg-slate-200 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white dark:active:bg-slate-700 ${compact ? 'text-[13px]' : 'text-sm'}${shown ? '' : ' invisible'}`}
    >
      Clear
    </button>
  );
}

// A date box and its Clear, in one row that keeps the box's own width.
export const DATE_CLEAR_ROW = 'flex min-w-0 items-stretch gap-2';

export type DateInputProps = Omit<
  TextInputProps,
  'type' | 'value' | 'defaultValue' | 'onChange' | 'min' | 'max'
> & {
  // The saved day, `YYYY-MM-DD`, or undefined for none.
  value: string | undefined;
  // A whole day to save, or undefined to clear it. Called only when it differs from `value`.
  onCommit: (day: string | undefined) => void;
  // Drops the shared field look for the caller's own `className` (a denser menu's fields).
  unstyled?: boolean;
  // The Clear button beside the box (date-fields.md "Clearing a date"); on unless `false` or the field is disabled.
  clearable?: boolean;
  // Clear's name to a screen reader; "Clear <aria-label>" by default, else "Clear date".
  clearLabel?: string;
  // Why this date can't be empty (a setting needs it): said in a line under the box, in place of clearing it, when
  // Clear is pressed or the box is emptied from the keyboard.
  requiredReason?: string;
  // Bumped by a caller that clears the date itself (a Date Range's one Clear): the next saved value shows even
  // while the box has focus, as after the box's own Clear.
  clears?: number;
};

const EMPTY_MASK = 'not-focus:[&::-webkit-datetime-edit]:text-slate-400';

export const DateInput = forwardRef<HTMLInputElement, DateInputProps>(function DateInput(
  {
    value,
    onCommit,
    onBlur,
    onKeyDown,
    unstyled = false,
    compact,
    invalid,
    clearable = true,
    clearLabel,
    requiredReason,
    clears = 0,
    hintId,
    ...rest
  },
  ref,
) {
  const inner = useRef<HTMLInputElement>(null);
  useImperativeHandle(ref, () => inner.current as HTMLInputElement);
  const saved = value ?? '';
  // A part-typed date reads as '' like an empty one, so setting '' does not reset its
  // segments everywhere; a fresh input does. Bumped only to drop a part-typed date.
  const [resets, setResets] = useState(0);
  const refocus = useRef(false);
  // Set by Clear (the box's own, or the caller's through `clears`): the next saved value shows even with focus back
  // in the box. Kept until the saved value changes, which may land after the clear.
  const cleared = useRef(false);
  const lastClears = useRef(clears);
  const lastSaved = useRef(saved);
  // Whether the line saying why this date can't be empty shows.
  const [why, setWhy] = useState(false);
  const whyId = useId();

  // A change from elsewhere shows at once, unless the field is being typed in.
  useEffect(() => {
    if (clears !== lastClears.current) cleared.current = true;
    lastClears.current = clears;
    const changed = saved !== lastSaved.current;
    lastSaved.current = saved;
    const el = inner.current;
    const typing = el?.ownerDocument.activeElement === el && !cleared.current;
    if (changed) cleared.current = false;
    if (el && !typing && el.value !== saved) el.value = saved;
  }, [saved, clears]);

  useEffect(() => {
    if (!refocus.current) return;
    refocus.current = false;
    inner.current?.focus();
  }, [resets]);

  // Puts the saved date back over whatever is typed.
  const restore = (el: HTMLInputElement, keepFocus: boolean) => {
    if (el.validity.badInput) {
      refocus.current = keepFocus;
      setResets((n) => n + 1);
    } else if (el.value !== saved) el.value = saved;
  };

  const props: InputHTMLAttributes<HTMLInputElement> = {
    type: 'date',
    min: DATE_MIN,
    max: DATE_MAX,
    defaultValue: saved,
    ...rest,
    onChange: (e) => {
      cleared.current = false;
      const c = dateCommit(e.currentTarget.value, e.currentTarget.validity.badInput);
      if (c.kind === 'set') setWhy(false);
      if (c.kind === 'set' && c.day !== saved) onCommit(c.day);
      else if (c.kind === 'clear' && saved !== '') {
        // A date a setting needs stays, and says why; leaving the box puts it back.
        if (requiredReason) setWhy(true);
        else onCommit(undefined);
      }
    },
    onBlur: (e) => {
      restore(e.currentTarget, false);
      onBlur?.(e);
    },
    onKeyDown: (e) => {
      const el = e.currentTarget;
      if (e.key === 'Escape' && (el.value !== saved || el.validity.badInput)) {
        // Escape undoes the typing; a second one goes on to close whatever holds the field. Stopped
        // immediately: React listens on the root (`project` under Next), the node a Dialog's own
        // Escape listener sits on too, and stopPropagation never stops a listener on the same node.
        e.stopPropagation();
        e.nativeEvent.stopImmediatePropagation();
        restore(el, true);
      }
      onKeyDown?.(e);
    },
  };
  // An empty date's dd/mm/yyyy mask reads as a placeholder (muted, as a text field's), not as a typed value; in full
  // ink again while it is being typed in.
  const className = saved
    ? rest.className
    : `${EMPTY_MASK}${rest.className ? ` ${rest.className}` : ''}`;
  const box = unstyled ? (
    <input key={resets} ref={inner} {...props} />
  ) : (
    <TextInput
      key={resets}
      ref={inner}
      {...props}
      className={className}
      compact={compact}
      invalid={invalid}
      hintId={[hintId, why ? whyId : undefined].filter(Boolean).join(' ') || undefined}
    />
  );
  const clear = () => {
    // Pressable only with a date to clear.
    if (requiredReason) setWhy(true);
    else {
      cleared.current = true;
      onCommit(undefined);
    }
  };
  const name = rest['aria-label'];
  const row =
    !clearable || rest.disabled || rest.readOnly ? (
      box
    ) : (
      <div className={DATE_CLEAR_ROW}>
        {box}
        <DateClear
          label={clearLabel ?? (name ? `Clear ${name}` : 'Clear date')}
          shown={saved !== ''}
          compact={compact}
          onClear={clear}
          returnFocus={requiredReason ? undefined : () => inner.current?.focus()}
        />
      </div>
    );
  if (!requiredReason) return row;
  return (
    <div className="flex min-w-0 flex-col gap-1">
      {row}
      <p
        id={whyId}
        role="status"
        className="text-[12px] text-amber-700 empty:hidden dark:text-amber-300"
      >
        {why ? requiredReason : ''}
      </p>
    </div>
  );
});

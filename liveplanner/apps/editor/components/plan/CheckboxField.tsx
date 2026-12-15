'use client';

// A Checkbox field's control on a card (docs/specs/026-plan/item-types.md "Checkbox"): a 32 px field box like the
// Text, Number and Date boxes beside it, holding a tick box and the word Checked or Not checked. A real label wraps a
// real (visually hidden) checkbox, so a press anywhere on the box toggles it, Space toggles it, and a screen reader
// hears the field's name, "checkbox" and its state. It sits at the top of its Details row, so its centre meets the
// label's first line; on a phone it fills the row, 44 px tall. Read-only, the box loses its border and fill and reads
// as the state in words. Only the card field's control: a checklist, a form question and a setting keep theirs.
import { CheckIcon } from '@liveplanner/ui';

export const CHECKBOX_FIELD_WORDS = { on: 'Checked', off: 'Not checked' } as const;

export function CheckboxFieldControl({
  id,
  label,
  checked,
  disabled = false,
  onChange,
}: {
  id?: string;
  // The field's name: the checkbox's accessible name.
  label: string;
  checked: boolean;
  disabled?: boolean;
  // Absent: a picture of the control (a type editor preview), never focusable.
  onChange?: (next: boolean) => void;
}) {
  const live = !disabled && !!onChange;
  return (
    <label
      data-checkbox-field={checked ? 'checked' : 'unchecked'}
      className={`inline-flex h-8 select-none items-center gap-2 self-start whitespace-nowrap rounded-md border text-[13px] transition-colors motion-reduce:transition-none max-sm:flex max-sm:h-11 max-sm:w-full ${
        live
          ? 'cursor-pointer border-slate-200 bg-white pl-2 pr-2.5 hover:border-slate-300 hover:bg-slate-50 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand-400 has-[:focus-visible]:ring-offset-2 has-[:focus-visible]:ring-offset-white dark:border-slate-700 dark:bg-slate-900 dark:hover:border-slate-600 dark:hover:bg-slate-800/60 dark:has-[:focus-visible]:ring-offset-slate-900'
          : onChange
            ? 'cursor-default border-transparent bg-transparent pr-2.5'
            : 'border-slate-200 bg-white pl-2 pr-2.5 dark:border-slate-700 dark:bg-slate-900'
      }`}
    >
      {onChange ? (
        <input
          id={id}
          type="checkbox"
          aria-label={label}
          className="sr-only"
          checked={checked}
          disabled={disabled}
          onChange={(e) => onChange(e.target.checked)}
        />
      ) : null}
      <span
        aria-hidden
        className={`flex size-4 shrink-0 items-center justify-center rounded text-white ${
          checked
            ? live || !onChange
              ? 'bg-brand-700 dark:bg-brand-600'
              : 'bg-slate-500 dark:bg-slate-400 dark:text-slate-900'
            : live || !onChange
              ? 'border-[1.5px] border-slate-500 dark:border-slate-400'
              : 'border-[1.5px] border-slate-400 dark:border-slate-500'
        }`}
      >
        {checked ? <CheckIcon size={11} /> : null}
      </span>
      <span
        aria-hidden={onChange ? true : undefined}
        className={
          checked
            ? 'font-medium text-slate-900 dark:text-slate-50'
            : 'text-slate-500 dark:text-slate-400'
        }
      >
        {checked ? CHECKBOX_FIELD_WORDS.on : CHECKBOX_FIELD_WORDS.off}
      </span>
    </label>
  );
}

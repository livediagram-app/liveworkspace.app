'use client';

// The spaces a person is in, one to choose (liveworkspace/docs/specs/003-accounts/ending-a-space.md "The default space"):
// Settings' Default Space, and the question asked of someone out of theirs. Each says who else would see what is put there.

import { useId } from 'react';
import { whoSees, type SpaceChoice } from './space-choice';

export function SpaceChoices({
  label,
  choices,
  value,
  onChange,
  disabled = false,
}: {
  /** What is being chosen, for a screen reader. */
  label: string;
  choices: readonly SpaceChoice[];
  value: string | null;
  onChange: (id: string) => void;
  disabled?: boolean;
}) {
  const name = useId();
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-col gap-2" data-space-choices="">
      {choices.map((choice) => {
        const checked = choice.id === value;
        return (
          <label
            key={choice.id}
            data-space-choice={choice.id}
            className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 transition-colors duration-micro has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand-500 has-[:focus-visible]:ring-offset-2 has-[:focus-visible]:ring-offset-white dark:has-[:focus-visible]:ring-offset-slate-900 has-[:disabled]:cursor-default has-[:disabled]:opacity-60 ${
              checked
                ? 'border-brand-600 bg-brand-50 dark:border-brand-400 dark:bg-brand-500/15'
                : 'border-slate-200 bg-white hover:border-slate-300 active:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:hover:border-slate-600 dark:active:bg-slate-700/60'
            }`}
          >
            <input
              type="radio"
              name={name}
              className="size-4 shrink-0 accent-brand-600 dark:accent-brand-400"
              checked={checked}
              disabled={disabled}
              onChange={() => onChange(choice.id)}
              aria-describedby={`${name}-${choice.id}`}
            />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                <bdi>{choice.name}</bdi>
              </span>
              <span
                id={`${name}-${choice.id}`}
                className="text-xs text-pretty text-slate-600 dark:text-slate-400"
              >
                {whoSees(choice)}
              </span>
            </span>
          </label>
        );
      })}
    </div>
  );
}

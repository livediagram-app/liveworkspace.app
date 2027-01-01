'use client';

// What the delete and leave dialogs share: a space picked from the others, and the default space asked for when the one
// going was it.

import { useId, useState } from 'react';
import { Select } from '@liveworkspace/ui';
import {
  isPrivateChoice,
  safestChoice,
  spaceChoices,
  whoSees,
  defaultChoice,
  type SpaceChoice,
} from '@liveworkspace/ui/space-choice';
import type { MyTeams } from '../../data/teams';

export const BODY =
  'flex flex-col gap-4 border-b border-slate-100 px-6 py-4 text-sm leading-relaxed text-slate-600 dark:border-slate-800 dark:text-slate-300';

/** The person's other spaces, and whether the one going is where their new files go. */
export function useOtherSpaces(mine: MyTeams | null, going: string) {
  const others = mine ? spaceChoices(mine, going) : [];
  const [picked, setPicked] = useState<string | null>(null);
  const isDefault = mine !== null && defaultChoice(mine) === going;
  // The one they picked, while it is still one of them.
  const chosen = others.some((o) => o.id === picked) ? picked : safestChoice(others);
  return { others, isDefault, nextDefault: chosen, setNextDefault: setPicked };
}

export function SpaceSelect({
  label,
  choices,
  value,
  onChange,
  disabled,
  data,
}: {
  label: string;
  choices: readonly SpaceChoice[];
  value: string | null;
  onChange: (id: string) => void;
  disabled?: boolean;
  data: string;
}) {
  const id = useId();
  const chosen = choices.find((c) => c.id === value);
  return (
    <div className="flex flex-col gap-1.5" data-ending={data}>
      <label htmlFor={id} className="text-[13px] font-medium text-slate-900 dark:text-slate-100">
        {label}
      </label>
      <Select
        id={id}
        value={value ?? ''}
        disabled={disabled}
        aria-describedby={`${id}-who`}
        onChange={(e) => onChange(e.target.value)}
        className="w-full"
        selectClassName="min-h-9 text-[13px] pointer-coarse:min-h-11 max-sm:text-base"
      >
        {choices.map((choice) => (
          <option key={choice.id} value={choice.id}>
            {choice.name}
          </option>
        ))}
      </Select>
      <p
        id={`${id}-who`}
        className={`m-0 text-xs ${
          chosen && !isPrivateChoice(chosen)
            ? 'text-amber-800 dark:text-amber-300'
            : 'text-slate-600 dark:text-slate-400'
        }`}
      >
        {chosen ? `${whoSees(chosen)}.` : null}
      </p>
    </div>
  );
}

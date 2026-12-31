'use client';

// The Summary's round picker (docs/specs/030-forms/forms.md "The Summary in rounds"): every round newest first with its
// dates and count, then All Rounds, in the shared select, so a phone's own picker, the keyboard and a long name all
// just work. The picked one reads shorter, its dates and count being right below. Renaming it is an Editor's, beside it.
import { useId, useState } from 'react';
import type { FormDefinition, FormRound, RoundPick } from '@liveplanner/forms';
import { Select, Tooltip, lucideGlyph } from '@liveplanner/ui';
import { lucidePencil } from '@liveworkspace/icons/lucide';
import type { FormRounds } from '@/hooks/forms/useFormRounds';
import { RoundDialog } from './RoundDialog';
import { responsesText, roundDates } from './round-words';

const PencilIcon = lucideGlyph(lucidePencil, 15);

// The picked round says its name alone (and that it is current): a closed picker has no room for more.
const optionText = (rounds: readonly FormRound[], number: number, count: number, picked: boolean) =>
  [
    rounds[number - 1]!.name,
    number === rounds.length ? 'Current' : '',
    ...(picked ? [] : [roundDates(rounds, number), responsesText(count)]),
  ]
    .filter(Boolean)
    .join(' · ');

export function RoundPicker({
  form,
  rounds,
  counts,
  total,
  pick,
  onPick,
  actions,
}: {
  form: FormDefinition;
  rounds: readonly FormRound[];
  // Each round's responses, Round 1's first, and every one's.
  counts: readonly number[];
  total: number;
  pick: RoundPick;
  onPick: (pick: RoundPick) => void;
  actions?: FormRounds | undefined;
}) {
  const id = useId();
  const [renaming, setRenaming] = useState<number | null>(null);
  return (
    <div className="flex min-w-0 flex-1 basis-72 items-center gap-1.5">
      <label
        htmlFor={id}
        className="shrink-0 pr-1 text-[13px] font-medium text-slate-600 dark:text-slate-300"
      >
        Round
      </label>
      <Select
        id={id}
        className="min-w-0 flex-1"
        // 16px on a touch screen, or a phone zooms the page as it opens.
        selectClassName="min-h-9 truncate text-[14px]! font-medium pointer-coarse:min-h-11 pointer-coarse:text-[16px]!"
        value={String(pick)}
        onChange={(e) => onPick(e.target.value === 'all' ? 'all' : Number(e.target.value))}
      >
        {rounds
          .map((_, i) => (
            <option key={i} value={i + 1}>
              {optionText(rounds, i + 1, counts[i]!, pick === i + 1)}
            </option>
          ))
          .reverse()}
        <option value="all">
          {pick === 'all' ? 'All Rounds' : `All Rounds · ${responsesText(total)}`}
        </option>
      </Select>
      {actions && pick !== 'all' ? (
        <Tooltip label="Rename Round">
          <button
            type="button"
            aria-label={`Rename Round: ${rounds[pick - 1]!.name}`}
            onClick={() => setRenaming(pick)}
            className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-md text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-400 pointer-coarse:size-11 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <PencilIcon aria-hidden />
          </button>
        </Tooltip>
      ) : null}
      {actions && renaming !== null ? (
        <RoundDialog
          form={form}
          title="Rename Round"
          action="Save"
          initial={rounds[renaming - 1]!.name}
          renaming={renaming}
          onSave={(name) => actions.rename(renaming, name)}
          onClose={() => setRenaming(null)}
        />
      ) : null}
    </div>
  );
}

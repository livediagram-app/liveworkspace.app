'use client';

import { DEFAULT_SCALE, SCALE_LABEL_MAX } from '@livemanage/people';
import { useId, useState } from 'react';
import { useToast } from '@/hooks/ui/useToast';
import { refusalWords } from '@/lib/person/usePerson';
import { track } from '@/lib/telemetry';
import { GlyphButton, LINE_FIELD, Press } from './bits';
import { usePersonPage } from './context';
import { FieldError, told, useProblems } from './field-errors';
import { FormDialog } from './Form';
import { scaleHeroArt } from './hero-art';
import * as Icon from './icons';
import { PlanLimit } from './PlanLimit';

export function ScaleDialog({ onClose }: { onClose: () => void }) {
  const { person, act } = usePersonPage();
  const toast = useToast();
  const [labels, setLabels] = useState<string[]>([...person.details.scale]);
  const [limited, setLimited] = useState(false);
  const typed = labels.map((l) => l.trim());
  const id = useId();
  const lower = typed.map((l) => l.toLowerCase());
  // By place, as a step is known by it.
  const problems = useProblems(
    Object.fromEntries(
      lower.map((word, i) => [
        `${i}`,
        !word
          ? 'Give this step a word.'
          : lower.indexOf(word) < i && 'Use a word no other step has.',
      ]),
    ),
  );
  const save = async () => {
    const answer = await act('PATCH', '', { details: { scale: typed } });
    if (answer.ok) {
      track('Review', 'Changed', 'Scale');
      return onClose();
    }
    if (answer.status === 402) setLimited(true);
    else toast.error(refusalWords(answer));
  };
  return (
    <FormDialog
      title="Customise Scale"
      art={scaleHeroArt}
      help="scales"
      subtitle="From 2 to 10 steps, lowest first. Completed reviews keep the scale they were rated on."
      save="Save Scale"
      problems={problems}
      onSave={() => void save()}
      onClose={onClose}
    >
      {limited ? <PlanLimit limitKey="ownRatingScale" used={0} /> : null}
      {labels.map((label, i) => (
        // A step is known by its place, which is its rating.
        <div key={i} data-field="" className="flex items-start gap-2">
          <span
            aria-hidden
            className="w-6 text-center text-[15px] leading-11 font-semibold text-ink"
          >
            {i + 1}
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <input
              aria-label={`Step ${i + 1}`}
              {...told(`${id}-${i}`, problems.of(`${i}`))}
              value={label}
              maxLength={SCALE_LABEL_MAX}
              onChange={(e) => setLabels(labels.map((l, at) => (at === i ? e.target.value : l)))}
              className={LINE_FIELD}
            />
            <FieldError id={`${id}-${i}`}>{problems.of(`${i}`)}</FieldError>
          </div>
          <GlyphButton
            label={`Remove step ${i + 1}`}
            disabled={labels.length <= 2}
            onClick={() => setLabels(labels.filter((_, at) => at !== i))}
          >
            <Icon.Close size={16} />
          </GlyphButton>
        </div>
      ))}
      <div className="flex flex-wrap items-center gap-x-4">
        {labels.length < 10 ? (
          <Press look="text" onClick={() => setLabels([...labels, ''])}>
            <Icon.Plus />
            Add Step
          </Press>
        ) : null}
        <Press look="text" className="!text-body" onClick={() => setLabels([...DEFAULT_SCALE])}>
          Use 1 to 5
        </Press>
      </div>
    </FormDialog>
  );
}

'use client';

import { DEFAULT_SCALE, SCALE_LABEL_MAX } from '@livepeople/people';
import { Dialog } from '@liveworkspace/workbench/components/dialogs/Dialog';
import { useId, useState } from 'react';
import { useToast } from '@/hooks/ui/useToast';
import { refusalWords } from '@/lib/person/usePerson';
import { track } from '@/lib/telemetry';
import { GlyphButton, LINE_FIELD, Press, Quiet } from './bits';
import { usePersonPage } from './context';
import { FormFoot, FormHead } from './Form';
import { scaleHeroArt } from './hero-art';
import * as Icon from './icons';
import { PlanLimit } from './PlanLimit';

export function ScaleDialog({ onClose }: { onClose: () => void }) {
  const { person, act } = usePersonPage();
  const toast = useToast();
  const titleId = useId();
  const [labels, setLabels] = useState<string[]>([...person.details.scale]);
  const [limited, setLimited] = useState(false);
  const typed = labels.map((l) => l.trim());
  const twice = new Set(typed.map((l) => l.toLowerCase())).size < typed.length;
  const wrong = typed.some((l) => !l)
    ? 'Give every step a word.'
    : twice
      ? 'Each step needs its own word.'
      : null;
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
    <Dialog open onClose={onClose} titleId={titleId} size="md" phoneSheet="tall">
      <FormHead
        titleId={titleId}
        title="Customise Scale"
        art={scaleHeroArt}
        help="scales"
        subtitle="From 2 to 10 steps, lowest first. Completed reviews keep the scale they were rated on."
        onClose={onClose}
      />
      <form
        className="flex min-h-0 flex-1 flex-col"
        onSubmit={(e) => {
          e.preventDefault();
          if (!wrong) void save();
        }}
      >
        <div className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto p-6 max-sm:p-4">
          {limited ? <PlanLimit limitKey="ownRatingScale" used={0} /> : null}
          {labels.map((label, i) => (
            // A step is known by its place, which is its rating.
            <div key={i} className="flex items-center gap-2">
              <span aria-hidden className="w-6 text-center text-[15px] font-semibold text-ink">
                {i + 1}
              </span>
              <input
                aria-label={`Step ${i + 1}`}
                value={label}
                maxLength={SCALE_LABEL_MAX}
                onChange={(e) => setLabels(labels.map((l, at) => (at === i ? e.target.value : l)))}
                className={LINE_FIELD}
              />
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
          {wrong ? <Quiet>{wrong}</Quiet> : null}
        </div>
        <FormFoot onClose={onClose} save="Save Scale" disabled={!!wrong} />
      </form>
    </Dialog>
  );
}

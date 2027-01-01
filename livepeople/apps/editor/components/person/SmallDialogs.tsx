'use client';

// The short questions: delete something, start a review, look at the summary email, move to the Trash.
import type { SummaryPreview } from '@livepeople/api-schema';
import { actionsIn, periodOf, type PeriodPreset, type ReviewContent } from '@livepeople/people';
import { setSrcdoc } from '@liveworkspace/trusted-types';
import { sanitizedHtml } from '@liveworkspace/trusted-types/sanitize';
import { DateInput, Spinner } from '@liveworkspace/ui';
import { ConfirmDialog } from '@liveworkspace/workbench/components/dialogs/ConfirmDialog';
import { Dialog } from '@liveworkspace/workbench/components/dialogs/Dialog';
import { explorerHref } from '@liveworkspace/workbench/lib/explorer-href';
import { useEffect, useId, useRef, useState } from 'react';
import { useToast } from '@/hooks/ui/useToast';
import { removeKept } from '@/lib/offline/kept';
import { plural } from '@/lib/person/dates';
import { askPerson } from '@/lib/person/client';
import { periodWords, pulledIn } from '@/lib/person/review';
import { refusalWords } from '@/lib/person/usePerson';
import { track } from '@/lib/telemetry';
import { LINE_FIELD, Press, Quiet } from './bits';
import { firstName, usePersonPage } from './context';
import { Choice, Field, FormFoot, FormHead } from './Form';
import { reminderHeroArt, reviewHeroArt, summaryHeroArt } from './hero-art';
import { PlanLimit } from './PlanLimit';
import { KINDS } from './Composer';

const noUndo = (offline: boolean) =>
  offline
    ? 'You can’t undo this.'
    : 'You can’t undo this, except by going back to a snapshot you took.';

export function DeleteRecord({ id, onClose }: { id: string; onClose: () => void }) {
  const { person, change, offline } = usePersonPage();
  const row = person.records.find((r) => r.id === id);
  if (!row) return null;
  const { word } = KINDS[row.record.kind];
  const actions = actionsIn(row.record).length;
  return (
    <ConfirmDialog
      open
      title={`Delete This ${word}?`}
      message={
        row.record.kind === 'action'
          ? `${row.record.actions[0].sentTo ? 'Its card stays on the board. ' : ''}${noUndo(offline)}`
          : actions
            ? `Its ${plural(actions, 'action')} go with it. ${noUndo(offline)}`
            : noUndo(offline)
      }
      onCancel={onClose}
      onConfirm={() => {
        onClose();
        void change('DELETE', `records/${id}`);
      }}
    />
  );
}

export function DeleteReview({ id, onClose }: { id: string; onClose: () => void }) {
  const { change, offline } = usePersonPage();
  return (
    <ConfirmDialog
      open
      title="Delete This Review?"
      message={`Its records stay. ${noUndo(offline)}`}
      onCancel={onClose}
      onConfirm={() => {
        onClose();
        void change('DELETE', `reviews/${id}`);
      }}
    />
  );
}

export function MoveToTrash({ onClose }: { onClose: () => void }) {
  const { person, as, offline } = usePersonPage();
  const toast = useToast();
  const move = async () => {
    onClose();
    if (offline) await removeKept(person.id);
    else {
      const answer = await askPerson(person.id, as, 'DELETE');
      if (!answer.ok) return void toast.error(refusalWords(answer));
    }
    window.location.assign(explorerHref(''));
  };
  return (
    <ConfirmDialog
      open
      title={offline ? `Delete ${person.name}?` : `Move ${person.name} to the Trash?`}
      message={
        offline
          ? 'They are kept only in this browser, so this can’t be undone. Export them first to keep a copy.'
          : 'Everything about them goes too. You can put them back from the Trash.'
      }
      confirmLabel={offline ? 'Delete' : 'Move to Trash'}
      onCancel={onClose}
      onConfirm={() => void move()}
    />
  );
}

const TITLES: Readonly<Record<PeriodPreset, string>> = {
  quarter: 'Quarterly Review',
  'half-year': 'Half-Year Review',
  year: 'Yearly Review',
};
const OPTIONS: readonly { value: PeriodPreset | 'custom'; label: string }[] = [
  { value: 'quarter', label: 'Quarter' },
  { value: 'half-year', label: 'Half Year' },
  { value: 'year', label: 'Year' },
  { value: 'custom', label: 'Custom' },
];

/** Something to bring up, set between catchups: it waits in the next one. */
export function AddReminder({ onClose }: { onClose: () => void }) {
  const { person, change } = usePersonPage();
  const toast = useToast();
  const titleId = useId();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    const added = await change('POST', 'reminders', {
      text: text.trim(),
      doneOn: null,
      after: null,
    });
    setBusy(false);
    if (!added) return;
    toast.success('It will come up in the next catchup');
    onClose();
  };
  return (
    <Dialog open onClose={onClose} titleId={titleId} size="md">
      <FormHead
        titleId={titleId}
        title="Add Reminder"
        art={reminderHeroArt}
        help="reminders"
        subtitle={`Something to bring up with ${firstName(person.name)}. Nobody else is told.`}
        onClose={onClose}
      />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!busy && text.trim()) void save();
        }}
      >
        <div className="p-6 max-sm:p-4">
          <Field label="Bring Up">
            {(id) => (
              <input
                id={id}
                autoFocus
                maxLength={500}
                placeholder="Ask how it went"
                value={text}
                onChange={(e) => setText(e.target.value)}
                className={LINE_FIELD}
              />
            )}
          </Field>
        </div>
        <FormFoot onClose={onClose} save="Add Reminder" disabled={busy || !text.trim()} />
      </form>
    </Dialog>
  );
}

export function StartReview({ onClose }: { onClose: () => void }) {
  const { person, today, act, openReview } = usePersonPage();
  const toast = useToast();
  const titleId = useId();
  const [preset, setPreset] = useState<PeriodPreset | 'custom'>('half-year');
  const [period, setPeriod] = useState(() => periodOf('half-year', today));
  const [limit, setLimit] = useState<{ used: number; max: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const count = pulledIn(person, period).evidence.length;
  const start = async () => {
    setBusy(true);
    const content: ReviewContent = {
      title: preset === 'custom' ? 'Review' : TITLES[preset],
      ...period,
      rating: null,
      strengths: '',
      improve: '',
      goals: '',
      summary: '',
      pinned: [],
    };
    const answer = await act<{ id: string }>('POST', 'reviews', { content });
    setBusy(false);
    if (answer.ok) {
      track('Review', 'Created', 'Draft');
      onClose();
      openReview(answer.body.id);
    } else if (answer.status === 402)
      setLimit({ used: Number(answer.body.used), max: Number(answer.body.max) });
    else toast.error(refusalWords(answer));
  };
  return (
    <Dialog open onClose={onClose} titleId={titleId} size="md">
      <FormHead
        titleId={titleId}
        title="Start a Review"
        art={reviewHeroArt}
        help="startReview"
        subtitle={`It gathers what you wrote about ${firstName(person.name)} in a period. Nobody else is told.`}
        onClose={onClose}
      />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!busy) void start();
        }}
      >
        <div className="flex flex-col gap-4 p-6 max-sm:p-4">
          {limit ? (
            <PlanLimit limitKey="personReviews" used={limit.used} limit={limit.max} />
          ) : null}
          <Choice
            label="Period"
            options={OPTIONS}
            value={preset}
            onChange={(next) => {
              setPreset(next);
              if (next !== 'custom') setPeriod(periodOf(next, period.end));
            }}
          />
          <div className="grid grid-cols-2 gap-3">
            {(['start', 'end'] as const).map((key) => (
              <Field key={key} label={key === 'start' ? 'From' : 'To'}>
                {(id) => (
                  <DateInput
                    id={id}
                    unstyled
                    clearable={false}
                    value={period[key]}
                    onCommit={(day) => {
                      if (!day) return;
                      if (key === 'end' && preset !== 'custom')
                        return setPeriod(periodOf(preset, day));
                      setPreset('custom');
                      setPeriod(
                        key === 'start'
                          ? { start: day, end: day > period.end ? day : period.end }
                          : { start: day < period.start ? day : period.start, end: day },
                      );
                    }}
                    className={LINE_FIELD}
                  />
                )}
              </Field>
            ))}
          </div>
          <Quiet>{`${plural(count, 'record')} from ${periodWords(period)}.`}</Quiet>
        </div>
        <FormFoot onClose={onClose} save="Start Review" disabled={busy} />
      </form>
    </Dialog>
  );
}

const NOT_SENT = {
  no_email: 'There is no email for them. Add one in Details and this can be sent.',
  nothing_to_send:
    'There is nothing to send: no actions, and no topic with Share in Summary switched on.',
  draft: 'This catchup is a draft. A summary only follows a finished one.',
} as const;

/** The exact email a rule would send after this catchup. It sends nothing. */
export function SummaryDialog({ recordId, onClose }: { recordId: string; onClose: () => void }) {
  const { person, as, open } = usePersonPage();
  const titleId = useId();
  const [preview, setPreview] = useState<SummaryPreview | 'failed' | null>(null);
  const { id, name } = as.who;
  const { shareCode, password } = as;
  useEffect(() => {
    let live = true;
    track('Summary', 'Opened', 'Preview');
    void askPerson<SummaryPreview>(
      person.id,
      { who: { id, name }, shareCode, password },
      'GET',
      `summary/${recordId}`,
    )
      .then((answer) => {
        if (live) setPreview(answer.ok ? answer.body : 'failed');
      })
      .catch(() => {
        if (live) setPreview('failed');
      });
    return () => {
      live = false;
    };
  }, [person.id, id, name, shareCode, password, recordId]);
  return (
    <Dialog open onClose={onClose} titleId={titleId} size="lg">
      <FormHead
        titleId={titleId}
        title="Catchup Summary"
        art={summaryHeroArt}
        help="summaryEmail"
        subtitle="Only actions and the topics you marked. Never how it felt, performance or anything else."
        onClose={onClose}
      />
      <div className="min-h-40 overflow-y-auto p-6 max-sm:p-4">
        {preview === null ? (
          <div className="flex h-32 items-center justify-center">
            <Spinner />
          </div>
        ) : preview === 'failed' ? (
          <Quiet>The preview didn’t load. Close this and try again.</Quiet>
        ) : preview.ok ? (
          <div className="overflow-hidden rounded-xl border border-edge">
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 border-b border-edge bg-inner px-4 py-3 text-sm">
              <dt className="text-muted">To</dt>
              <dd className="font-medium wrap-anywhere text-ink">{preview.to}</dd>
              <dt className="text-muted">Subject</dt>
              <dd className="font-medium wrap-anywhere text-ink">{preview.subject}</dd>
            </dl>
            <EmailFrame html={preview.html} />
          </div>
        ) : (
          <Quiet className="text-[15px]">{NOT_SENT[preview.why]}</Quiet>
        )}
      </div>
      <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-edge px-6 py-3.5 max-sm:px-4">
        <Quiet className="mr-auto">Looking at it sends nothing.</Quiet>
        <Press look="plain" onClick={() => open({ kind: 'automations' })}>
          Set Up Sending
        </Press>
        <Press look="own" className="!min-h-11 !text-sm" onClick={onClose}>
          Close
        </Press>
      </footer>
    </Dialog>
  );
}

/** The email as it would arrive. Set through the shared sink: the page's Trusted Types header blocks a bare `srcDoc`. */
function EmailFrame({ html }: { html: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  useEffect(() => {
    if (frame.current) setSrcdoc(frame.current, sanitizedHtml(html, 'document'));
  }, [html]);
  return (
    <iframe ref={frame} title="The summary email" sandbox="" className="h-96 w-full bg-white" />
  );
}

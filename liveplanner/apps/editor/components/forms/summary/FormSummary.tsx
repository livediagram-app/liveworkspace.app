'use client';

// A form's Summary (docs/specs/030-forms/forms.md "The Summary"): its responses summed up question by question, in
// place of the form, read from the cards or the sheet rows they became. Loaded only when Summary is opened.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  cardRoundResponses,
  nextRoundName,
  sheetRoundResponses,
  summariseRound,
  type FormDefinition,
  type RoundPick,
  type RoundResponse,
} from '@liveplanner/forms';
import { Button, EmptyState, lucideGlyph } from '@liveplanner/ui';
import { lucideChartColumn } from '@liveworkspace/icons/lucide';
import { usePlan } from '@/components/plan/PlanContext';
import { useSheetStore } from '@/components/plan/dashboard/useSheetReader';
import type { FormRounds } from '@/hooks/forms/useFormRounds';
import { readAt } from '@liveworkspace/workbench/lib/read-at';
import { QuestionCard } from './QuestionCard';
import { RoundDialog } from './RoundDialog';
import { RoundPicker } from './RoundPicker';
import { SUMMARY_CARD, SUMMARY_MUTED, whole } from './SummaryBars';
import { responsesText, roundDates } from './round-words';

const ChartIcon = lucideGlyph(lucideChartColumn, 22);

type Read =
  | { state: 'ready'; responses: readonly RoundResponse[] }
  | { state: 'loading' }
  | { state: 'failed'; retry: () => void };

// A sheet form's rows, read live from the sheet store (its tab fetched as the Summary opens).
function useSheetRows(form: FormDefinition): Read {
  const { store, version } = useSheetStore();
  const at = form.sheet;
  const tabId = at?.tabId ?? null;
  useEffect(() => {
    if (store && tabId) void store.loadTab(tabId);
  }, [store, tabId]);
  // Read again at each version of the store: it moves with every edit to a sheet it holds, and as a fetch ends.
  const { responses, failed } = readAt(version, () => {
    const sheet = store && at ? store.sheet(at.sheetId) : undefined;
    return {
      responses: sheet ? sheetRoundResponses(form, sheet) : null,
      failed: !!store && !!tabId && store.status(tabId) === 'error',
    };
  });
  if (responses) return { state: 'ready', responses };
  if (store && tabId && failed)
    return { state: 'failed', retry: () => void store.loadTab(tabId, true) };
  return { state: 'loading' };
}

export function FormSummary({
  tabId,
  ...props
}: ViewProps & {
  tabId: string;
}) {
  return props.form.sheet ? <SheetSummary {...props} /> : <BoardSummary {...props} tabId={tabId} />;
}

type ViewProps = {
  form: FormDefinition;
  // The board or sheet the responses are on, and the way to it.
  destinationName: string;
  onOpenResponses: () => void;
  // Share Form, an Editor's: offered while there is nothing to sum up.
  onShare?: (() => void) | undefined;
  // Starting and renaming a round, an Editor's once the form has a link.
  rounds?: FormRounds | undefined;
};

function BoardSummary({ tabId, ...props }: ViewProps & { tabId: string }) {
  const plan = usePlan();
  const items = plan?.items;
  const types = plan?.types;
  const { form } = props;
  const responses = useMemo(
    () => (items ? cardRoundResponses(form, tabId, items.values(), types ?? []) : []),
    [form, tabId, items, types],
  );
  return <SummaryView read={{ state: 'ready', responses }} unit="card" {...props} />;
}

function SheetSummary(props: ViewProps) {
  return <SummaryView read={useSheetRows(props.form)} unit="row" {...props} />;
}

// Start New Round. `onGone`: it left the page with the focus on it, asked as it goes, while that can still be told.
function StartButton({ onClick, onGone }: { onClick: () => void; onGone: () => void }) {
  const ref = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    const button = ref.current;
    return () => {
      if (button && document.activeElement === button) onGone();
    };
  }, [onGone]);
  return (
    <Button ref={ref} variant="secondary" size="sm" onClick={onClick}>
      Start New Round
    </Button>
  );
}

function SummaryView({
  form,
  read,
  unit,
  destinationName,
  onOpenResponses,
  onShare,
  rounds: actions,
}: ViewProps & { read: Read; unit: 'card' | 'row' }) {
  const responses = read.state === 'ready' ? read.responses : null;
  const rounds = form.rounds;
  const current = rounds?.length ?? 1;
  // The round picked; null follows the current one, so a round starting now is shown.
  const [picked, setPicked] = useState<RoundPick | null>(null);
  const pick: RoundPick =
    picked === null || (picked !== 'all' && picked > current) ? current : picked;
  // The dialog, by what it was opened to start.
  const [starting, setStarting] = useState<'first' | 'next' | null>(null);
  // The first round, whoever starts it, moves Start New Round beside the picker, so the button that had the focus, or
  // the one the dialog would hand it back to, is gone: the picker, which then shows the new round, takes it. Only a
  // focus left on nothing, so never someone's typing elsewhere.
  const head = useRef<HTMLDivElement>(null);
  const handBack = useRef(false);
  const buttonGone = useCallback(() => {
    handBack.current = true;
  }, []);
  useEffect(() => {
    if (starting || !handBack.current) return;
    handBack.current = false;
    const active = document.activeElement;
    if (!rounds || (active && active !== document.body)) return;
    head.current?.querySelector('select')?.focus();
  }, [starting, rounds]);
  const summary = useMemo(
    () => (responses ? summariseRound(form, responses, pick) : null),
    [form, responses, pick],
  );
  if (read.state === 'failed')
    return (
      <div className={SUMMARY_CARD} role="alert">
        <p className="text-[15px] font-medium text-slate-900 dark:text-slate-50">
          We couldn’t read {destinationName}
        </p>
        <p className={`mt-1 ${SUMMARY_MUTED}`}>Check your connection and try again.</p>
        <Button variant="secondary" size="sm" className="mt-3" onClick={read.retry}>
          Try Again
        </Button>
      </div>
    );
  if (!responses || !summary)
    return (
      <div
        className="flex flex-col gap-3"
        role="status"
        aria-busy="true"
        aria-label="Reading the responses"
      >
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className={`${SUMMARY_CARD} h-32 animate-pulse motion-reduce:animate-none`}
          />
        ))}
      </div>
    );
  // A form in rounds keeps its picker whatever a round holds.
  if (responses.length === 0 && !rounds)
    return (
      <EmptyState
        icon={<ChartIcon />}
        title="No Responses Yet"
        description={`Each response becomes a ${unit} on ${destinationName}, and its answers are summed up here.`}
      >
        {onShare ? (
          <Button size="sm" onClick={onShare}>
            Share Form
          </Button>
        ) : null}
      </EmptyState>
    );
  const count = summary.responses;
  const name = (n: number) => rounds![n - 1]!.name;
  const { before, unplaced } = summary;
  const inCurrent = summary.counts[current - 1]!;
  const about = [
    pick !== 'all' && rounds ? roundDates(rounds, pick) : '',
    before !== null ? `Compared with ${name(before)}` : '',
  ].filter(Boolean);
  // Beside the picker once there are rounds to pick, and beside Open until then.
  const startButton = actions ? (
    <StartButton onClick={() => setStarting(rounds ? 'next' : 'first')} onGone={buttonGone} />
  ) : null;
  return (
    <div className="flex flex-col gap-3">
      <div ref={head} className={`${SUMMARY_CARD} flex flex-col gap-4`}>
        {rounds ? (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
            <RoundPicker
              form={form}
              rounds={rounds}
              counts={summary.counts}
              total={responses.length}
              pick={pick}
              onPick={(p) => setPicked(p === current ? null : p)}
              actions={actions}
            />
            {startButton}
          </div>
        ) : null}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
          <div className="min-w-0 flex-1 basis-56" aria-live={rounds ? 'polite' : undefined}>
            <h2 className="text-[20px] font-semibold tracking-tight text-slate-900 dark:text-slate-50">
              {whole(count)} {count === 1 ? 'Response' : 'Responses'}
            </h2>
            {about.length ? (
              <p className="mt-0.5 break-words text-[14px] text-slate-700 dark:text-slate-200">
                {about.join(' · ')}
              </p>
            ) : null}
            <p className={`mt-0.5 ${SUMMARY_MUTED}`}>
              Read from the {unit}s on {destinationName} as they are now: changing or deleting a{' '}
              {unit} changes this.
            </p>
            {rounds && unplaced ? (
              <p className={`mt-0.5 ${SUMMARY_MUTED}`}>
                {unplaced === 1 ? '1 response names' : `${whole(unplaced)} responses name`} no
                round, so {unplaced === 1 ? 'it is' : 'they are'} only in All Rounds.
              </p>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {rounds ? null : startButton}
            <Button variant="secondary" size="sm" onClick={onOpenResponses}>
              {`Open ${destinationName}`}
            </Button>
          </div>
        </div>
      </div>
      {count === 0 && pick !== 'all' ? (
        <EmptyState
          icon={<ChartIcon />}
          title={`No Responses in ${name(pick)}${pick === current ? ' Yet' : ''}`}
          description={
            pick === current
              ? `The form link is the same. Each response from now on is summed up here, beside ${before === null ? 'the next round' : name(before)}.`
              : `Nobody answered in this round, or its ${unit}s have been deleted.`
          }
        >
          {onShare && pick === current ? (
            <Button size="sm" onClick={onShare}>
              Share Form
            </Button>
          ) : null}
        </EmptyState>
      ) : (
        summary.questions.map((s) => {
          const change = summary.changes.get(s.question.id);
          return (
            <QuestionCard
              key={s.question.id}
              summary={s}
              total={count}
              destinationName={destinationName}
              change={
                change && before !== null && pick !== 'all'
                  ? { change, now: name(pick), before: name(before) }
                  : undefined
              }
              otherwise={summary.otherwise.has(s.question.id)}
            />
          );
        })
      )}
      {starting && actions ? (
        <RoundDialog
          form={form}
          title="Start a New Round?"
          message={[
            `New responses join this round from now on. The form link and its questions stay the same, and ${inCurrent === 0 ? 'what came before stays as it is' : `the ${responsesText(inCurrent)} in ${rounds ? name(current) : 'Round 1'} ${inCurrent === 1 ? 'stays as it is' : 'stay as they are'}`}. A round can’t be taken back once it starts.`,
            ...(inCurrent === 0
              ? [`${rounds ? name(current) : 'Round 1'} has no responses yet.`]
              : []),
          ]}
          action="Start Round"
          initial={nextRoundName(form)}
          current={{ round: current, name: rounds ? name(current) : 'Round 1' }}
          onSave={async (given) => {
            const failed = await actions.start(current, given);
            if (failed === null) setPicked(null);
            return failed;
          }}
          onClose={() => {
            handBack.current = starting === 'first';
            setStarting(null);
          }}
        />
      ) : null}
    </div>
  );
}

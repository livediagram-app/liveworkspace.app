'use client';

// The Journeys tab (livepeople/docs/specs/006-person/journeys.md): each one's phases side by side, with its steps to tick.
import {
  isComplete,
  progressOf,
  stepDoneOn,
  stepsOf,
  withStepDone,
  type Journey,
  type JourneyPhase,
  type JourneyStep,
} from '@livepeople/people';
import { suggestedJourneys } from '@livepeople/templates';
import { GlyphDisc, isComposingKey } from '@liveworkspace/ui';
import { withQuery } from '@liveworkspace/explorer/place';
import { SentChip } from '@liveworkspace/workbench/components/send-to-plan/SentChip';
import { refPart, useAllSends } from '@liveworkspace/workbench/components/send-to-plan/send-store';
import { useState } from 'react';
import { longDay } from '@/lib/person/dates';
import { dueWords, rowsOf, type Row } from '@/lib/person/reading';
import { useJourneyChange } from '@/lib/person/useJourneyChange';
import { track } from '@/lib/telemetry';
import { useWhose } from './ActionRows';
import { SlimBanner, ViewTitle } from './Banner';
import {
  Card,
  GlyphButton,
  Label,
  LINE_FIELD,
  Press,
  Quiet,
  TickBox,
  Whose,
  tintClass,
} from './bits';
import { firstName, useCan, usePersonPage } from './context';
import * as Icon from './icons';
import { blankStep } from './JourneyFields';
import { Sample, useSampled } from './Sample';
import { fileHref } from './SideCards';
import { suggestedFor } from './StartJourney';
import { JourneyChoice, journeyLook } from './JourneyChoice';
import { JourneySummary } from './JourneySummary';
import { useDeleteRecord } from './useDeleteRecord';

type Held = Row<Journey>;

/** One thing to do. The next one in a journey stands out. */
function Step({ row, step, next }: { row: Held; step: JourneyStep; next: boolean }) {
  const { today, change, open, as } = usePersonPage();
  const can = useCan();
  const whose = useWhose();
  const sends = useAllSends();
  const changeJourney = useJourneyChange(row);
  const journey = row.record;
  const action = step.action ? journey.actions.find((a) => a.id === step.action) : undefined;
  const done = stepDoneOn(journey, step) !== null;
  const said = action && dueWords(action.due, journey.date, today, action.doneOn);
  const makes = !action && !done && can('edit');
  const openAction = () => open({ kind: 'step-action', id: row.id, step: step.id });
  const tick = () => {
    const doneOn = done ? null : today;
    track('Action', 'Changed', done ? 'Reopened' : 'Finished');
    if (action) void change('PUT', `records/${row.id}/actions/${action.id}`, { doneOn });
    else void changeJourney((now) => withStepDone(now, step.id, doneOn));
  };
  return (
    <li
      className={`flex items-start gap-3 rounded-xl border px-3.5 ${done ? 'border-transparent py-1.5' : next ? 'border-own-edge bg-card py-3 shadow-card' : 'border-edge bg-card py-3'}`}
    >
      <TickBox
        done={done}
        label={`${done ? 'Reopen' : 'Finish'} ${step.title}`}
        disabled={
          action ? !can('tick-action', { mine: action.assignee === as.who.id }) : !can('edit')
        }
        onClick={tick}
      />
      <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
        {next ? <p className="text-[13px] font-bold text-own-ink">Next</p> : null}
        <p
          className={`text-sm leading-snug wrap-anywhere ${done ? 'text-muted line-through' : 'font-semibold text-ink'}`}
        >
          {action ? action.text : step.title}
        </p>
        {step.text && !done ? (
          <p className="text-[13px] leading-snug wrap-anywhere text-body">{step.text}</p>
        ) : null}
        {step.course ? (
          <a
            href={withQuery(fileHref({ app: 'liveknowledge', itemId: step.course.itemId }), {
              view: 'courses',
              course: step.course.courseId,
            })}
            className="flex min-h-7 items-center gap-1.5 rounded text-[13px] font-semibold text-own-ink hover:underline focus-visible:outline-2 focus-visible:outline-own-ink"
          >
            <Icon.Course size={15} />
            Open Course
          </a>
        ) : null}
        {action && said && !done ? (
          <button
            type="button"
            disabled={!can('edit')}
            onClick={openAction}
            className={`mt-1 flex min-h-7 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-semibold enabled:hover:brightness-95 focus-visible:outline-2 focus-visible:outline-own-ink disabled:cursor-default ${tintClass(said.late ? 'bad' : 'blue')}`}
          >
            <Icon.Actions size={14} />
            {`Action, ${said.due.charAt(0).toLowerCase()}${said.due.slice(1)}`}
          </button>
        ) : null}
        {action ? <SentChip sends={sends.filter((s) => refPart(s.ref) === action.id)} /> : null}
      </div>
      {action ? <Whose {...whose(action.assignee)} /> : null}
      {makes ? (
        <Press
          look={next ? 'plain' : 'icon'}
          className={`relative shrink-0 touch-target !text-[13px] !font-semibold max-sm:!size-9 max-sm:!min-h-0 max-sm:!px-0 sm:!min-h-9 sm:!w-auto sm:!px-3 ${next ? '' : 'sm:!h-9'}`}
          aria-label={`Make ${step.title} an action`}
          title="Make Action"
          onClick={openAction}
        >
          <Icon.Actions size={15} />
          <span className="max-sm:hidden">Make Action</span>
        </Press>
      ) : null}
    </li>
  );
}

function AddStep({ row, phase }: { row: Held; phase: JourneyPhase }) {
  const changeJourney = useJourneyChange(row);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const add = async () => {
    const title = text.trim();
    if (!title || busy) return;
    setBusy(true);
    const step = blankStep(title);
    const saved = await changeJourney((now) => ({
      ...now,
      phases: now.phases.map((p) => (p.id === phase.id ? { ...p, steps: [...p.steps, step] } : p)),
    }));
    setBusy(false);
    // What was typed stays when it wasn't saved.
    if (saved) setText('');
  };
  return (
    <div className="flex gap-2">
      <input
        aria-label={`Add a step to ${phase.title}`}
        placeholder="Add a step"
        value={text}
        maxLength={200}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== 'Enter' || isComposingKey(e.nativeEvent)) return;
          e.preventDefault();
          void add();
        }}
        className={`${LINE_FIELD} min-w-0 flex-1 !border-dashed !bg-transparent !text-sm`}
      />
      {text.trim() ? (
        <Press look="plain" disabled={busy} onClick={() => void add()}>
          Add
        </Press>
      ) : null}
    </div>
  );
}

/** One phase in a box of its own. A finished one starts closed. */
function Phase({
  row,
  phase,
  at,
  next,
}: {
  row: Held;
  phase: JourneyPhase;
  at: number;
  next: string | undefined;
}) {
  const can = useCan();
  const { done, all } = progressOf(row.record, phase);
  const finished = all > 0 && done === all;
  const [shown, setShown] = useState(!finished);
  return (
    <li>
      <Card className="flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <GlyphDisc
            size={34}
            aria-hidden
            className={`text-sm font-bold ${finished ? 'bg-good text-good-ink' : 'bg-own-tint text-own-ink'}`}
          >
            {finished ? <Icon.Tick weight={3} /> : at}
          </GlyphDisc>
          <div className="min-w-0 flex-1">
            <h4 className="text-[17px] leading-snug font-bold tracking-tight wrap-anywhere text-ink">
              {phase.title}
            </h4>
            <p className="text-[13px] text-body tabular-nums">{`${done} of ${all} done`}</p>
          </div>
          <GlyphButton
            label={shown ? `Hide ${phase.title}` : `Show ${phase.title}`}
            aria-expanded={shown}
            onClick={() => setShown((now) => !now)}
          >
            <Icon.Down className={`transition-transform ${shown ? 'rotate-180' : ''}`} />
          </GlyphButton>
        </div>
        {shown ? (
          <>
            <ul className="flex flex-col gap-2 empty:hidden">
              {phase.steps.map((step) => (
                <Step key={step.id} row={row} step={step} next={step.id === next} />
              ))}
            </ul>
            {can('edit') ? <AddStep row={row} phase={phase} /> : null}
          </>
        ) : null}
      </Card>
    </li>
  );
}

function JourneyCard({ row, start }: { row: Held; start: boolean }) {
  const { open } = usePersonPage();
  const can = useCan();
  const remove = useDeleteRecord();
  const [shown, setShown] = useState(start);
  const journey = row.record;
  const next = stepsOf(journey).find((step) => stepDoneOn(journey, step) === null);
  const { icon: Mark, tint } = journeyLook(journey.title);
  return (
    <section aria-label={journey.title} className="flex flex-col gap-3.5">
      <Card className="overflow-hidden !p-0">
        <header
          className={`flex items-center gap-4 px-6 py-4 max-sm:flex-wrap max-sm:gap-x-3 max-sm:px-4 ${tintClass(tint)}`}
        >
          <Mark size={32} />
          <div className="min-w-0 flex-1">
            <h3 className="text-xl leading-snug font-bold tracking-tight text-ink">
              <button
                type="button"
                aria-expanded={shown}
                onClick={() => setShown((now) => !now)}
                className="cursor-pointer rounded text-left wrap-anywhere hover:underline focus-visible:outline-2 focus-visible:outline-own-ink"
              >
                {journey.title}
              </button>
            </h3>
            <p className="text-sm text-body">{`Started ${longDay(journey.date)}`}</p>
          </div>
          <div className="flex shrink-0 max-sm:-ml-3 max-sm:w-full">
            {can('edit') ? (
              <>
                <GlyphButton
                  label={`Edit ${journey.title}`}
                  onClick={() => open({ kind: 'edit-journey', id: row.id })}
                >
                  <Icon.Edit />
                </GlyphButton>
                <GlyphButton label={`Delete ${journey.title}`} onClick={() => remove(row)}>
                  <Icon.Trash />
                </GlyphButton>
              </>
            ) : null}
            <GlyphButton
              label={shown ? `Hide ${journey.title}’s steps` : `Show ${journey.title}’s steps`}
              aria-expanded={shown}
              onClick={() => setShown((now) => !now)}
            >
              <Icon.Down className={`transition-transform ${shown ? 'rotate-180' : ''}`} />
            </GlyphButton>
          </div>
        </header>
        <div className="flex flex-col gap-3.5 px-6 py-5 max-sm:p-4">
          <JourneySummary journey={journey} />
        </div>
      </Card>
      {shown ? (
        <ol aria-label="Phases" className="flex flex-col gap-3.5">
          {journey.phases.map((phase, i) => (
            <Phase key={phase.id} row={row} phase={phase} at={i + 1} next={next?.id} />
          ))}
        </ol>
      ) : null}
    </section>
  );
}

function Suggested() {
  const { person, open } = usePersonPage();
  const role = person.details.title.trim();
  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-x-4">
        <h3 className="text-base font-semibold text-ink">{suggestedFor(role)}</h3>
        {role ? null : (
          <Press look="text" onClick={() => open({ kind: 'details' })}>
            Add Their Job Role
          </Press>
        )}
      </div>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(300px,100%),1fr))] gap-5">
        {suggestedJourneys(role, 3).map((template) => (
          <JourneyChoice
            key={template.id}
            template={template}
            onPick={() => open({ kind: 'start-journey', template: template.id })}
          />
        ))}
      </div>
    </section>
  );
}

function Journeys() {
  const { person, journeyId = null } = usePersonPage();
  const rows = rowsOf(person, 'journey');
  const going = rows.filter((row) => !isComplete(row.record));
  const complete = rows.filter((row) => isComplete(row.record));
  const first = journeyId ?? going[0]?.id;
  return (
    <>
      {going.map((row) => (
        <JourneyCard key={`${row.id} ${row.id === journeyId}`} row={row} start={row.id === first} />
      ))}
      {complete.length ? (
        <>
          <Label>Completed</Label>
          {complete.map((row) => (
            <JourneyCard
              key={`${row.id} ${row.id === journeyId}`}
              row={row}
              start={row.id === journeyId}
            />
          ))}
        </>
      ) : null}
    </>
  );
}

export function JourneysView() {
  const { person, open } = usePersonPage();
  const can = useCan();
  const empty = rowsOf(person, 'journey').length === 0;
  const sampled = useSampled(empty);
  return (
    <>
      <SlimBanner />
      <div className="flex flex-1 flex-col gap-4 px-6 pt-4 pb-10 max-sm:p-4 min-[2260px]:px-10">
        <ViewTitle title={`${firstName(person.name)}’s Journeys`}>
          {can('edit') ? (
            <Press look="own" onClick={() => open({ kind: 'start-journey' })}>
              <Icon.Journey />
              Start a Journey
            </Press>
          ) : null}
        </ViewTitle>
        {sampled ? (
          <>
            <Suggested />
            <Sample until="It goes when you start a journey.">
              <Journeys />
            </Sample>
          </>
        ) : empty ? (
          <Quiet>{`${firstName(person.name)} isn’t on a journey.`}</Quiet>
        ) : (
          <Journeys />
        )}
      </div>
    </>
  );
}

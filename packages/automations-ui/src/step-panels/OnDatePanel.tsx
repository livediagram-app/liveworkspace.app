'use client';

// On a Date's fields (liveworkspace/docs/specs/018-automations/automations.md "Triggers every app has"): the day and
// the time it comes, on the quarter hour in the rule's time zone, and, in an app with a step its opposite undoes, an
// end when the rule runs again. A day already past says the rule won't run.

import {
  addDays,
  dayInYear,
  nextMoment,
  yearOf,
  type AutomationClock,
  type AutomationOnDate,
} from '@liveworkspace/automations';
import { DateInput, SwitchRow } from '@liveworkspace/ui';
import { Callout } from '@liveworkspace/ui/callout';
import { useId, useState, type ComponentType } from 'react';
import type { TriggerPanelProps } from '../kit';
import { useMinuteClock } from '../screen-clock';
import { PanelField, PanelNote, PanelSelect } from './panel-parts';
import { QUARTER_HOURS, TimeZoneNote } from './ScheduledPanel';
import { readerClock } from '../run-words';

type When = { on: string; at: AutomationClock };

/** A day and a time of it, side by side. */
export function DateTimeFields({
  label,
  value,
  onChange,
  invalid = false,
  onEmptied,
}: {
  // What the pair is: "Day" alone, or "From" and "Until".
  label: string;
  value: When;
  onChange: (next: When) => void;
  invalid?: boolean;
  /** Whether the day stands empty, which this says itself: what the caller says of the day it held waits meanwhile. */
  onEmptied?: (emptied: boolean) => void;
}) {
  const emptyId = useId();
  const [empty, setEmpty] = useState(false);
  const say = (emptied: boolean) => {
    setEmpty(emptied);
    onEmptied?.(emptied);
  };
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,7.5rem)] gap-2">
      <PanelField label={label}>
        {(id) => (
          <DateInput
            id={id}
            compact
            className="h-9 rounded-lg"
            value={value.on || undefined}
            invalid={invalid}
            clearable={false}
            hintId={emptyId}
            onCommit={(on) => {
              say(!on);
              if (on) onChange({ ...value, on });
            }}
            // The same day typed back commits nothing; the box left empty takes its day back.
            onInput={(e) => {
              if (empty && e.currentTarget.value === value.on) say(false);
            }}
            onBlur={() => say(false)}
          />
        )}
      </PanelField>
      <PanelField label="Time">
        {(id) => (
          <PanelSelect
            id={id}
            value={value.at}
            onChange={(e) => onChange({ ...value, at: e.target.value })}
          >
            {QUARTER_HOURS.map((q) => (
              <option key={q} value={q}>
                {readerClock(q)}
              </option>
            ))}
          </PanelSelect>
        )}
      </PanelField>
      <p
        id={emptyId}
        role="status"
        className="col-span-2 -mt-1 text-[12px] text-amber-700 empty:hidden dark:text-amber-300"
      >
        {empty ? 'Pick a day.' : ''}
      </p>
    </div>
  );
}

/** Whether a day and time come before another. */
export const whenBefore = (a: When, b: When): boolean => `${a.on} ${a.at}` < `${b.on} ${b.at}`;

/** Once, or every year on the same day. */
export function RepeatsField({
  yearly,
  onChange,
}: {
  yearly: boolean;
  onChange: (yearly: boolean) => void;
}) {
  return (
    <PanelField label="Repeats">
      {(id) => (
        <PanelSelect
          id={id}
          value={yearly ? 'year' : 'once'}
          onChange={(e) => onChange(e.target.value === 'year')}
        >
          <option value="once">Just Once</option>
          <option value="year">Every Year</option>
        </PanelSelect>
      )}
    </PanelField>
  );
}

/** Whether an end leaves no gap before the next year's start. */
const overlaps = (start: When, until: When): boolean =>
  !whenBefore(until, { on: dayInYear(start.on, yearOf(start.on) + 1), at: start.at });

const runsWhen = (until: boolean, yearly: boolean): string =>
  yearly
    ? until
      ? 'It runs twice a year: at the start and at the end.'
      : 'It runs once a year, on that day.'
    : until
      ? 'It runs twice: at the start and at the end.'
      : 'It runs once, on that day.';

/** On a Date's panel; `ends` where the app's rules may have an end (`ItemKinds.dateEnds`). */
export function onDatePanel(
  ends: boolean,
): ComponentType<TriggerPanelProps<AutomationOnDate, unknown>> {
  return function OnDatePanel({ trigger, onChange, timeZone }) {
    const now = useMinuteClock();
    const { until, yearly = false } = trigger;
    const { until: _until, ...once } = trigger;
    const { yearly: _yearly, ...single } = trigger;
    const start: When = { on: trigger.on, at: trigger.at };
    const past = nextMoment(trigger, timeZone, now) === null;
    // Either day emptied says so itself, in place of what is wrong with the one it held.
    const [emptied, setEmptied] = useState(false);
    return (
      <>
        <DateTimeFields
          label={until ? 'From' : 'Day'}
          value={start}
          onChange={(when) => onChange({ ...trigger, ...when })}
          onEmptied={setEmptied}
        />
        {ends ? (
          <SwitchRow
            checked={until !== undefined}
            onChange={(on) =>
              onChange(
                on ? { ...once, until: { on: addDays(trigger.on, 14), at: trigger.at } } : once,
              )
            }
            layout="flex min-h-11 items-center justify-between gap-3 text-left"
          >
            <span className="flex flex-col gap-0.5">
              <span className="text-[13px] font-medium text-slate-800 dark:text-slate-100">
                Has an End
              </span>
              <span className="text-[12px] text-slate-500 dark:text-slate-400">
                The rule runs again then, and what it put up comes down.
              </span>
            </span>
          </SwitchRow>
        ) : null}
        {until ? (
          <DateTimeFields
            label="Until"
            value={until}
            invalid={!whenBefore(start, until)}
            onChange={(when) => onChange({ ...trigger, until: when })}
            onEmptied={setEmptied}
          />
        ) : null}
        <RepeatsField
          yearly={yearly}
          onChange={(on) => onChange(on ? { ...trigger, yearly: true } : single)}
        />
        {emptied ? null : until && yearly && overlaps(start, until) ? (
          <Callout tone="warning" title="The end runs into next year’s start.">
            Pick an end less than a year after the start to save the rule.
          </Callout>
        ) : until && !whenBefore(start, until) ? (
          <Callout tone="warning" title="The end comes before the start.">
            Pick a later day or time to save the rule.
          </Callout>
        ) : past ? (
          <Callout tone="warning" title="That day has passed.">
            The rule won’t run until you pick one still to come.
          </Callout>
        ) : (
          <PanelNote>{runsWhen(until !== undefined, yearly)}</PanelNote>
        )}
        <TimeZoneNote timeZone={timeZone} />
      </>
    );
  };
}

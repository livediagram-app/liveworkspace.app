'use client';

// Publish Later and Publish on a Schedule (docs/specs/013-workspace/automations.md "Shortcuts", "The Publish panel"):
// a card over the panel's lower half with an answer already chosen, so one more press sets it. It writes an ordinary
// rule, or the one it set before, in the person's own time zone; a rule kept in another's keeps it.

import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Button, lucideGlyph } from '@livesites/ui';
import { HeaderCloseWell } from '@liveworkspace/ui';
import { lucideCalendarClock, lucideCalendarRange } from '@liveworkspace/icons/lucide';
import {
  addDays,
  localDay,
  nextMoment,
  weekdayOf,
  type AutomationOnDate,
  type AutomationScheduled,
} from '@liveworkspace/automations';
import {
  nextWeekday,
  publishLaterRule,
  publishWeeklyRule,
  type DateTime,
} from '@livesites/design/automations';
import { PanelField, PanelSelect } from '@liveworkspace/automations-ui/step-panels/panel-parts';
import { DateTimeFields } from '@liveworkspace/automations-ui/step-panels/OnDatePanel';
import { AtField, TimeZoneNote } from '@liveworkspace/automations-ui/step-panels/ScheduledPanel';
import { localZone, useMinuteClock } from '@liveworkspace/automations-ui/screen-clock';
import { readerClock } from '@liveworkspace/automations-ui/run-words';
import type { PublishForm } from '@/components/publish/publish-store';
import { HelpArticleLink } from '@/components/primitives/HelpArticleLink';
import { publishRulesOf, timePassed } from './publish-rules';
import { changedRule } from './rule-edit';
import { weekdayWord } from './shortcut-words';
import type { ShortcutRules } from './use-shortcut-rules';

const LaterGlyph = lucideGlyph(lucideCalendarClock, 18);
const ScheduleGlyph = lucideGlyph(lucideCalendarRange, 18);

// Every rule here sends everything: said on each form before it is set.
const ALL_TOGETHER = 'Everything changed by then goes live together, finished or not.';
const MORNING = '09:00';

/** The three days a press away: tomorrow, the next Monday (or Friday, when tomorrow is Monday) and a week on. */
export function quickDays(today: string): { label: string; when: DateTime }[] {
  const tomorrow = addDays(today, 1);
  const day = weekdayOf(tomorrow) === 1 || weekdayOf(today) === 1 ? 5 : 1;
  return [
    { label: 'Tomorrow', when: { on: tomorrow, at: MORNING } },
    { label: weekdayWord(day), when: { on: nextWeekday(today, day), at: MORNING } },
    { label: 'In a Week', when: { on: addDays(today, 7), at: MORNING } },
  ];
}

const same = (a: DateTime, b: DateTime) => a.on === b.on && a.at === b.at;
// Monday first, as Scheduled's days read.
const WEEK = [1, 2, 3, 4, 5, 6, 0];

export type PublishTimeFormProps = {
  form: PublishForm;
  shortcut: ShortcutRules;
  onClose: () => void;
};

export function PublishTimeForm(props: PublishTimeFormProps) {
  // The list decides whether this changes a rule or makes one, so nothing is set before it has been read.
  return props.form === 'later' ? <Later {...props} /> : <Schedule {...props} />;
}

function Later({ shortcut, onClose }: PublishTimeFormProps) {
  const now = useMinuteClock();
  const { later, done } = publishRulesOf(shortcut.rules, now);
  const held = later?.own ? later.rule : null;
  const existing = held ?? done;
  // Its day still to come is where the form starts; one gone by starts it afresh, on tomorrow.
  const coming = held && !timePassed(held, now) ? held : null;
  const timeZone = coming?.timeZone ?? localZone();
  const quick = quickDays(localDay(now, timeZone));
  const was = existing ? (existing.trigger as unknown as AutomationOnDate) : null;
  const [picked, setPicked] = useState<DateTime | null>(null);
  const when = picked ?? (coming && was ? { on: was.on, at: was.at } : quick[0]!.when);
  const past = nextMoment({ kind: 'on_date', ...when }, timeZone, now) === null;
  // Day emptied: the field says to pick one, and nothing else is said of the day it held.
  const [emptied, setEmptied] = useState(false);
  const set = () =>
    void shortcut
      .set(
        existing,
        changedRule(
          existing,
          was ? { on: was.on, at: was.at } : null,
          when,
          shortcut.rules,
          (w, rules) => publishLaterRule(w, { timeZone, rules }),
        ),
      )
      .then((ok) => ok && onClose());
  return (
    <FormCard
      glyph={<LaterGlyph aria-hidden />}
      title="Publish Later"
      line="Once, on the day you pick."
      shortcut={shortcut}
      onClose={onClose}
      onSet={set}
      ready={!past}
      problem={past && !emptied ? 'That time has passed. Pick a later one.' : null}
    >
      <div role="group" aria-label="When" className="grid grid-cols-3 gap-2">
        {quick.map((q) => {
          const on = same(q.when, when);
          return (
            <button
              key={q.label}
              type="button"
              aria-pressed={on}
              onClick={() => setPicked(q.when)}
              className={`flex min-h-12 cursor-pointer flex-col items-center justify-center rounded-lg border px-2 py-1.5 text-center outline-none transition-colors focus-visible:ring-2 focus-visible:ring-brand-500 motion-reduce:transition-none ${
                on
                  ? 'border-brand-600 bg-brand-50 text-brand-900 dark:border-brand-400 dark:bg-brand-500/20 dark:text-brand-50'
                  : 'border-slate-200 bg-white text-slate-800 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-slate-600 dark:hover:bg-slate-800'
              }`}
            >
              <span className="text-[13px] font-semibold">{q.label}</span>
              <span className="text-xs opacity-80">{readerClock(q.when.at)}</span>
            </button>
          );
        })}
      </div>
      <DateTimeFields
        label="Day"
        value={when}
        invalid={past}
        onChange={setPicked}
        onEmptied={setEmptied}
      />
      <TimeZoneNote timeZone={timeZone} />
    </FormCard>
  );
}

function Schedule({ shortcut, onClose }: PublishTimeFormProps) {
  const now = useMinuteClock();
  const { schedule } = publishRulesOf(shortcut.rules, now);
  const held = schedule?.own ? schedule.rule : null;
  const timeZone = held?.timeZone ?? localZone();
  const t = held ? (held.trigger as unknown as AutomationScheduled) : null;
  const was = t ? { day: t.days![0]!, at: t.at } : null;
  const [picked, setPicked] = useState<{ day: number; at: string } | null>(null);
  const when = picked ?? was ?? { day: 5, at: '17:00' };
  const set = () =>
    void shortcut
      .set(
        held,
        changedRule(held, was, when, shortcut.rules, (w, rules) =>
          publishWeeklyRule(w, { timeZone, rules }),
        ),
      )
      .then((ok) => ok && onClose());
  return (
    <FormCard
      glyph={<ScheduleGlyph aria-hidden />}
      title="Publish on a Schedule"
      line="Every week, when something is new."
      shortcut={shortcut}
      onClose={onClose}
      onSet={set}
      ready
      problem={null}
    >
      <div className="grid grid-cols-2 gap-2">
        <PanelField label="Day">
          {(id) => (
            <PanelSelect
              id={id}
              value={String(when.day)}
              onChange={(e) => setPicked({ ...when, day: Number(e.target.value) })}
            >
              {WEEK.map((d) => (
                <option key={d} value={d}>
                  {weekdayWord(d)}
                </option>
              ))}
            </PanelSelect>
          )}
        </PanelField>
        <AtField at={when.at} onChange={(at) => setPicked({ ...when, at })} />
      </div>
      <TimeZoneNote timeZone={timeZone} />
    </FormCard>
  );
}

function FormCard({
  glyph,
  title,
  line,
  shortcut,
  onClose,
  onSet,
  ready,
  problem,
  children,
}: {
  glyph: ReactNode;
  title: string;
  line: string;
  shortcut: ShortcutRules;
  onClose: () => void;
  onSet: () => void;
  ready: boolean;
  problem: string | null;
  children: ReactNode;
}) {
  const titleId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  // Its name first, for a screen reader; Tab goes on to the choices.
  useEffect(() => heading.current?.focus({ preventScroll: true }), []);
  const { status, busy } = shortcut;
  const failed = status === 'error';
  return (
    <form
      aria-labelledby={titleId}
      data-publish-form=""
      className="flex flex-col gap-3.5"
      onSubmit={(e) => {
        e.preventDefault();
        if (ready && status === 'ready' && !busy) onSet();
      }}
    >
      <div className="flex items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-brand-100 text-brand-800 dark:bg-brand-500/25 dark:text-brand-100">
          {glyph}
        </span>
        <div className="min-w-0 flex-1">
          <h3
            ref={heading}
            id={titleId}
            tabIndex={-1}
            className="text-sm font-semibold text-slate-900 outline-none dark:text-slate-50"
          >
            {title}
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-300">{line}</p>
        </div>
        <HeaderCloseWell
          help={<HelpArticleLink article="automations" variant="header" />}
          closeLabel={`Close ${title}`}
          onClose={onClose}
        />
      </div>
      {children}
      <p className="text-xs text-pretty text-slate-600 dark:text-slate-300">{ALL_TOGETHER}</p>
      {problem ? (
        <p role="alert" className="text-xs text-red-700 dark:text-red-300">
          {problem}
        </p>
      ) : null}
      {shortcut.error || failed ? (
        <p role="alert" className="text-xs text-red-700 dark:text-red-300">
          {shortcut.error ?? 'Couldn’t read this site’s rules. Check your connection.'}
        </p>
      ) : null}
      <div className="flex items-center justify-end gap-2">
        <Button size="md" variant="secondary" onClick={onClose}>
          Back
        </Button>
        {failed ? (
          <Button size="md" onClick={shortcut.reload}>
            Try Again
          </Button>
        ) : (
          <Button
            type="submit"
            size="md"
            busy={busy === 'set' || status === 'loading' || status === 'idle'}
            disabled={!ready}
          >
            Set Publish
          </Button>
        )}
      </div>
    </form>
  );
}

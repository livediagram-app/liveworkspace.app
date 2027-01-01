'use client';

// Show Between Dates (docs/specs/013-workspace/automations.md "Shortcuts", "Show Between Dates"; site-editor.md
// "Visibility"): a switch under a section's Opacity that opens a small window for the day it goes up and the day it
// comes down, and afterwards says both, with what is wrong when something is. Setting a day still to come hides the
// section now, as its Visibility switches do, and one rule shows it, hides it again and publishes both times.

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Button, ResponsivePopover, TextInput } from '@liveworkspace/ui';
import { DateInput, HeaderCloseWell } from '@liveworkspace/ui';
import { addDays, localDay, nextMoment, type AutomationOnDate } from '@liveworkspace/automations';
import { PanelField, PanelSelect } from '@liveworkspace/automations-ui/step-panels/panel-parts';
import { DateTimeFields, whenBefore } from '@liveworkspace/automations-ui/step-panels/OnDatePanel';
import {
  QUARTER_HOURS,
  TimeZoneNote,
} from '@liveworkspace/automations-ui/step-panels/ScheduledPanel';
import { localZone, useMinuteClock } from '@liveworkspace/automations-ui/screen-clock';
import { readerClock } from '@liveworkspace/automations-ui/run-words';
import type { ItemListedRule } from '@liveworkspace/automations-ui/item/plumbing';
import {
  SHOW_SECTION,
  sectionDatesRule,
  sectionDatesRuleOf,
  type DateTime,
  type ShowSection,
} from '@livesites/design/automations';
import {
  hiddenBelow,
  sectionHidden,
  sectionTitle,
  setSectionShown,
  type Site,
  type SiteSection,
} from '@livesites/design/site';
import { openPublish, startPublish, usePublishState } from '@/components/publish/publish-store';
import { HelpArticleLink } from '@/components/primitives/HelpArticleLink';
import { track } from '@/lib/telemetry';
import { stopOf } from './publish-rules';
import { changedRule } from './rule-edit';
import { RuleState } from './RuleState';
import { ShortcutSwitch } from './ShortcutCard';
import { datesSpan, sectionDatesWords, showingFor } from './shortcut-words';
import { useShortcutRules, type ShortcutRules } from './use-shortcut-rules';

type Dates = { from: DateTime; until: DateTime | null };

export type SectionDatesProps = {
  site: Site;
  section: SiteSection;
  commit: (fn: (s: Site) => Site) => void;
};

export function SectionDates({ site, section, commit }: SectionDatesProps) {
  const shortcut = useShortcutRules();
  const now = useMinuteClock();
  const stops = usePublishState((s) => s.status?.stopped);
  const timed = usePublishState((s) => s.status?.timed);
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [open, setOpen] = useState(false);
  // Setting and removing dates swap the switch for the card and back, so the control focus would return to has gone:
  // it goes to the one in its place rather than being lost.
  const moved = useRef(false);
  const dated = shortcut ? !!sectionDatesRuleOf(shortcut.rules, section.id) : false;
  useEffect(() => {
    if (open || !moved.current) return;
    const at = document.activeElement;
    if (at && at !== document.body) return;
    moved.current = false;
    anchor?.querySelector<HTMLElement>('button, [role="switch"]')?.focus();
  }, [anchor, dated, open]);
  if (!shortcut || shortcut.status !== 'ready') return null;
  const found = sectionDatesRuleOf(shortcut.rules, section.id);
  const show = () => {
    shortcut.clearError();
    track('UI', 'Opened', 'SectionDates');
    setOpen(true);
  };
  return (
    <div ref={setAnchor} data-section-dates="" className="mt-3">
      {found ? (
        <DatesCard
          shortcut={shortcut}
          rule={found.rule}
          own={found.own}
          // Laid over the page, it is up while its own card says so, whatever the draft hides.
          up={
            isLive(found.rule)
              ? timed?.find((c) => c.rule === found.rule.id)?.state === 'showing'
              : !sectionHidden(site, section)
          }
          now={now}
          stopped={stopOf(found.rule, stops, now)}
          onChange={show}
          onMove={() => (moved.current = true)}
        />
      ) : (
        <ShortcutSwitch size="md" label="Show Between Dates" checked={open} onChange={show} />
      )}
      {open ? (
        <DatesWindow
          anchor={anchor}
          shortcut={shortcut}
          rule={found?.own ? found.rule : null}
          site={site}
          section={section}
          commit={commit}
          now={now}
          onMove={() => (moved.current = true)}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </div>
  );
}

function DatesCard({
  shortcut,
  rule,
  own,
  up,
  now,
  stopped,
  onChange,
  onMove,
}: {
  shortcut: ShortcutRules;
  rule: ItemListedRule;
  own: boolean;
  up: boolean;
  now: number;
  stopped: Parameters<typeof RuleState>[0]['stopped'];
  onChange: () => void;
  onMove: () => void;
}) {
  const trigger = rule.trigger as unknown as AutomationOnDate;
  const words = sectionDatesWords(trigger, rule.stats.nextAt, now, up, undefined, isLive(rule));
  const change = own
    ? [{ label: words.over ? 'Set New Dates' : 'Change', onSelect: onChange }]
    : [];
  const remove = {
    label: 'Remove Dates',
    busy: shortcut.busy === 'remove',
    onSelect: () => {
      onMove();
      void shortcut.remove(rule);
    },
  };
  return (
    <RuleState
      shortcut={shortcut}
      rule={rule}
      now={now}
      stopped={stopped}
      on={{ title: words.title, line: words.line, actions: [...change, ...(own ? [remove] : [])] }}
      offTitle={`Off: would show ${datesSpan(trigger)}`}
      // Its first day gone with the section still hidden: on again, it would only come down.
      lapsed={{
        title: `Set to show ${datesSpan(trigger)}`,
        tail: 'Set new dates to use it again.',
        actions: [
          ...(own ? [{ label: 'Set New Dates', onSelect: onChange }] : []),
          ...(own ? [remove] : []),
        ],
        now: !up && startsNow(trigger, rule.timeZone, now),
      }}
      whenStopped={[
        {
          label: 'Publish Now',
          onSelect: () => {
            openPublish();
            void startPublish();
          },
        },
        ...change,
      ]}
    />
  );
}

/** Whether its rule puts the section up over the published page, rather than in the draft. */
const isLive = (rule: Pick<ItemListedRule, 'steps'>): boolean =>
  rule.steps.some((s) => s.kind === SHOW_SECTION && s['live'] === true);

/** What the dates say wrong, or null. A start already gone still has an end to come. */
export function datesProblem(dates: Dates, timeZone: string, now: number): string | null {
  const { from, until } = dates;
  if (until && !whenBefore(from, until)) return 'The end comes before the start.';
  const trigger = { kind: 'on_date' as const, ...from, ...(until ? { until } : {}) };
  if (nextMoment(trigger, timeZone, now) === null)
    return until
      ? 'Both days have passed. Pick later ones.'
      : 'That time has passed. Pick a later one.';
  return null;
}

/** Whether the section is up from the moment the dates are set: its start has gone already. */
const startsNow = ({ on, at }: DateTime, timeZone: string, now: number): boolean =>
  nextMoment({ kind: 'on_date', on, at }, timeZone, now) === null;

function DatesWindow({
  anchor,
  shortcut,
  rule,
  site,
  section,
  commit,
  now,
  onMove,
  onClose,
}: SectionDatesProps & {
  anchor: HTMLElement | null;
  shortcut: ShortcutRules;
  rule: ItemListedRule | null;
  now: number;
  onMove: () => void;
  onClose: () => void;
}) {
  const titleId = useId();
  const timeZone = rule?.timeZone ?? localZone();
  const today = localDay(now, timeZone);
  const held = rule ? (rule.trigger as unknown as AutomationOnDate) : null;
  const over = !!held && (rule!.stats.nextAt == null || rule!.stats.nextAt < now);
  const [dates, setDates] = useState<Dates>(() =>
    held && !over
      ? { from: { on: held.on, at: held.at }, until: held.until ?? null }
      : {
          from: { on: addDays(today, 1), at: '09:00' },
          until: { on: addDays(today, 32), at: '09:00' },
        },
  );
  const { from, until } = dates;
  const problem = datesProblem(dates, timeZone, now);
  // From emptied: the field says to pick a day, and nothing else is said of the one it held.
  const [emptied, setEmptied] = useState(false);
  const draft = rule !== null && !isLive(rule);
  const hidesNow = (!draft || !startsNow(from, timeZone, now)) && !sectionHidden(site, section);
  const name = useMemo(() => sectionTitle(site, section), [site, section]);
  const shown = rule?.steps.find((s) => s.kind === SHOW_SECTION) as ShowSection | undefined;
  const set = () => {
    // The devices it is switched off on by itself stay off when it shows; hidden altogether, what the rule kept does.
    const except = sectionHidden(site, section)
      ? (shown?.except ?? [])
      : hiddenBelow(site, section);
    const about = {
      id: section.id,
      name,
      ...(except.length ? { except: [...except] } : {}),
      // A rule made before it could go live by itself keeps working as it did.
      ...(draft ? { draft } : {}),
    };
    const body = changedRule(rule, about, about, shortcut.rules, (s, rules) =>
      sectionDatesRule(s, dates, { timeZone, rules }),
    );
    void shortcut.set(rule, body).then((ok) => {
      if (!ok) return;
      onMove();
      // As it will be until the next of its days: hidden while it is still to go up, shown once it has.
      const up = draft && startsNow(from, timeZone, now);
      commit((s) => setSectionShown(s, section.id, up, up ? except : []));
      onClose();
    });
  };
  return (
    <ResponsivePopover
      open
      bare
      anchor={anchor}
      titleId={titleId}
      width={380}
      placement="side"
      onClose={onClose}
    >
      <form
        aria-labelledby={titleId}
        className="flex flex-col gap-4 p-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!problem && !shortcut.busy) set();
        }}
      >
        <div className="flex items-center gap-2">
          <h2
            id={titleId}
            className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-900 dark:text-slate-50"
          >
            Show Between Dates
          </h2>
          <HeaderCloseWell
            help={<HelpArticleLink article="automations" variant="header" />}
            closeLabel="Close Show Between Dates"
            onClose={onClose}
          />
        </div>
        <DateTimeFields
          label="From"
          value={from}
          onChange={(next) => setDates((d) => ({ ...d, from: next }))}
          onEmptied={setEmptied}
        />
        <UntilFields
          value={until}
          at={from.at}
          invalid={!!until && !whenBefore(from, until)}
          onChange={(next) => setDates((d) => ({ ...d, until: next }))}
        />
        <DatesBar today={today} from={from.on} until={until?.on ?? null} />
        {problem && !emptied ? (
          <p role="alert" className="text-xs text-red-700 dark:text-red-300">
            {problem}
          </p>
        ) : null}
        <p className="text-xs text-pretty text-slate-600 dark:text-slate-300">
          {draft
            ? until
              ? 'The site publishes on both days, with everything else changed by then. Leave Until empty to keep it up.'
              : 'The site publishes that day, with everything else changed by then. Pick Until to take it down again.'
            : until
              ? 'Only this section goes live on both days. Leave Until empty to keep it up.'
              : 'Only this section goes live that day. Pick Until to take it down again.'}
          {hidesNow
            ? ` It is hidden ${draft ? 'until then' : 'outside these dates'}. Visitors stop seeing it once you next publish.`
            : ''}
          {section.componentId
            ? ' This section is a component, so it shows and hides everywhere it is used.'
            : ''}
        </p>
        <TimeZoneNote timeZone={timeZone} />
        {shortcut.error ? (
          <p role="alert" className="text-xs text-red-700 dark:text-red-300">
            {shortcut.error}
          </p>
        ) : null}
        <div className="flex justify-end gap-2">
          <Button size="md" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" size="md" busy={shortcut.busy === 'set'} disabled={!!problem}>
            Set Dates
          </Button>
        </div>
      </form>
    </ResponsivePopover>
  );
}

/** The day it comes down, which may be none. */
function UntilFields({
  value,
  at,
  invalid,
  onChange,
}: {
  value: DateTime | null;
  /** The start's time, for a day picked where there was none. */
  at: string;
  invalid: boolean;
  onChange: (next: DateTime | null) => void;
}) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,7.5rem)] items-end gap-2">
      <PanelField label="Until">
        {(id) => (
          <DateInput
            id={id}
            compact
            className="h-9 rounded-lg"
            value={value?.on}
            invalid={invalid}
            clearLabel="Clear Until"
            onCommit={(on) => onChange(on ? { on, at: value?.at ?? at } : null)}
          />
        )}
      </PanelField>
      <PanelField label="Time">
        {(id) =>
          value ? (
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
          ) : (
            <TextInput
              id={id}
              compact
              className="h-9 rounded-lg"
              disabled
              value=""
              placeholder="No end"
              readOnly
            />
          )
        }
      </PanelField>
    </div>
  );
}

const days = (from: string, to: string): number =>
  Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

/** The stretch it shows for on a line that starts today. */
function DatesBar({ today, from, until }: { today: string; from: string; until: string | null }) {
  const start = Math.max(0, days(today, from));
  const end = until ? Math.max(start, days(today, until)) : null;
  // Room past the end, so the bar reads as a part of the line; with no end it runs off it.
  const span = Math.max(7, (end ?? start + 14) * 1.15);
  const pct = (n: number) => `${Math.min(100, (n / span) * 100)}%`;
  return (
    <div className="flex flex-col gap-1.5">
      <div aria-hidden className="relative h-2.5 rounded-full bg-slate-200 dark:bg-slate-700">
        <span
          className="absolute inset-y-0 rounded-full bg-brand-600 dark:bg-brand-400"
          style={{
            left: pct(start),
            right: end === null ? 0 : `calc(100% - ${pct(end)})`,
            minWidth: 6,
          }}
        />
        <span className="absolute -inset-y-1 left-0 w-0.5 rounded-full bg-slate-700 dark:bg-slate-200" />
      </div>
      <div className="flex items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
        <span aria-hidden>Today</span>
        <span role="status" className="font-medium text-slate-800 dark:text-slate-100">
          {until ? (days(from, until) >= 0 ? showingFor(from, until) : '') : 'Showing with no end'}
        </span>
      </div>
    </div>
  );
}

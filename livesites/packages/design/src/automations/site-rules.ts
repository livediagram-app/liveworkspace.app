// The rules the shortcuts write, and how each finds its own again (docs/specs/013-workspace/automations.md
// "Shortcuts"): ordinary rules, known by what they do and by nothing else, so one made in the builder is found and one
// edited into something else is not. Pure: the Publish panel, a connected section and a section's Visibility read it.

import {
  addDays,
  freeRuleName,
  dayText,
  weekdayOf,
  type AutomationClock,
  type AutomationOnDate,
  type AutomationScheduled,
} from '@liveworkspace/automations';
import {
  ON_DATE,
  weekdayName,
  type ItemPart,
  type ItemRuleBody,
} from '@liveworkspace/automations/item';
import {
  CONNECTED_CHANGED,
  PUBLISH_SITE,
  SHOW_SECTION,
  type ConnectedChanged,
  type SectionDevice,
  type ShowSection,
} from './website';

type Rule = Pick<ItemRuleBody, 'trigger' | 'conditions' | 'steps'>;
type Named = { id: string; name: string };

const publish: ItemPart = { kind: PUBLISH_SITE };
const body = (
  name: string,
  trigger: object,
  steps: ItemPart[],
  timeZone: string,
  rules: readonly Named[],
): ItemRuleBody => ({
  // The name is the person's to change; one taken gets the next free number, as a duplicate's does.
  name: freeRuleName(name, rules),
  trigger: trigger as ItemPart,
  conditions: [],
  steps,
  chain: false,
  timeZone,
});

export type DateTime = { on: string; at: AutomationClock };
type Made = { timeZone: string; rules: readonly Named[] };

/** Publish Later: once, on a day. */
export const publishLaterRule = (when: DateTime, made: Made): ItemRuleBody =>
  body(
    `Publish on ${dayText(when.on)}`,
    { kind: ON_DATE, ...when } satisfies AutomationOnDate,
    [publish],
    made.timeZone,
    made.rules,
  );

/** Publish on a Schedule: every week, on a day. */
export const publishWeeklyRule = (
  when: { day: number; at: AutomationClock },
  made: Made,
): ItemRuleBody =>
  body(
    `Publish Every ${weekdayName(when.day)}`,
    {
      kind: 'scheduled',
      every: 'week',
      days: [when.day],
      at: when.at,
    } satisfies AutomationScheduled,
    [publish],
    made.timeZone,
    made.rules,
  );

/** Republish When This Changes. */
export const republishRule = (source: { id: string; name: string }, made: Made): ItemRuleBody => {
  const name = source.name.trim() || 'Connected Content';
  return body(
    `Republish When ${name.slice(0, 32)} Changes`,
    { kind: CONNECTED_CHANGED, source: source.id, name } satisfies ConnectedChanged,
    [publish],
    made.timeZone,
    made.rules,
  );
};

/** Show Between Dates: up on one day, and down on another when it has one. It goes live by itself; `draft`, for a rule
 *  made before it could, changes the draft and publishes everything, as that rule always has. */
export const sectionDatesRule = (
  section: { id: string; name: string; except?: SectionDevice[]; draft?: boolean },
  dates: { from: DateTime; until: DateTime | null },
  made: Made,
): ItemRuleBody =>
  body(
    `Show ${section.name.slice(0, 32)} Between Dates`,
    {
      kind: ON_DATE,
      ...dates.from,
      ...(dates.until ? { until: dates.until } : {}),
    } satisfies AutomationOnDate,
    [
      {
        kind: SHOW_SECTION,
        section: section.id,
        show: true,
        name: section.name,
        ...(section.except?.length ? { except: section.except } : {}),
        ...(section.draft ? {} : { live: true as const }),
      } satisfies ShowSection,
      ...(section.draft ? [publish] : []),
    ],
    made.timeZone,
    made.rules,
  );

// ---- Found again -----------------------------------------------------------------------------------------------------

// Every action the rule may take, an If / Else's included.
const actionsOf = (rule: Rule): ItemPart[] =>
  rule.steps.flatMap((s) =>
    s.kind === 'if'
      ? [...((s['then'] ?? []) as ItemPart[]), ...((s['else'] ?? []) as ItemPart[])]
      : [s],
  );
const publishes = (rule: Rule): boolean => actionsOf(rule).some((a) => a.kind === PUBLISH_SITE);
// It does that and nothing else, whatever happens.
const onlyPublishes = (rule: Rule): boolean =>
  rule.conditions.length === 0 && rule.steps.length === 1 && rule.steps[0]!.kind === PUBLISH_SITE;

/** A rule a place is about. `own`: it does exactly what the shortcut writes, so its form can change it; else it does
 *  that and more, and only the builder can (Open Rule). */
export type Found<R> = { rule: R; own: boolean };

const best = <R extends Rule>(
  rules: readonly R[],
  about: (rule: R) => boolean,
  own: (rule: R) => boolean,
): Found<R> | null => {
  const all = rules.filter(about);
  const exact = all.find(own);
  if (exact) return { rule: exact, own: true };
  return all[0] ? { rule: all[0], own: false } : null;
};

/** The rule that publishes the site at a time: once (`later`) or on a schedule. */
export const publishTimeRule = <R extends Rule>(
  rules: readonly R[],
  which: 'later' | 'schedule',
): Found<R> | null => {
  const kind = which === 'later' ? ON_DATE : 'scheduled';
  const at = (r: R) => r.trigger.kind === kind;
  return best(
    rules,
    // A date that shows a section is that section's.
    (r) => at(r) && publishes(r) && !actionsOf(r).some((a) => a.kind === SHOW_SECTION),
    (r) =>
      onlyPublishes(r) &&
      (which === 'later'
        ? (r.trigger as unknown as AutomationOnDate).until === undefined
        : isWeekly(r.trigger as unknown as AutomationScheduled)),
  );
};
// One day a week, as the form offers.
const isWeekly = (t: AutomationScheduled): boolean => t.every === 'week' && t.days?.length === 1;

/** The rule that publishes when `source` changes: its own, or one about anything the site shows. */
export const republishRuleOf = <R extends Rule>(
  rules: readonly R[],
  source: string,
): Found<R> | null =>
  best(
    rules,
    (r) =>
      r.trigger.kind === CONNECTED_CHANGED &&
      (r.trigger['source'] === undefined || r.trigger['source'] === source) &&
      publishes(r),
    (r) => onlyPublishes(r) && r.trigger['source'] === source,
  );

/** The rule that shows or hides `section` on a date. */
export const sectionDatesRuleOf = <R extends Rule>(
  rules: readonly R[],
  section: string,
): Found<R> | null =>
  best(
    rules,
    (r) =>
      r.trigger.kind === ON_DATE &&
      actionsOf(r).some((a) => a.kind === SHOW_SECTION && a['section'] === section),
    (r) => {
      const [first, second] = r.steps;
      return (
        r.conditions.length === 0 &&
        first!.kind === SHOW_SECTION &&
        first!['show'] === true &&
        (first!['live'] === true
          ? r.steps.length === 1
          : r.steps.length === 2 && second!.kind === PUBLISH_SITE)
      );
    },
  );

/** The next day after `today` that falls on `weekday` (0 Sunday to 6 Saturday), never today. */
export const nextWeekday = (today: string, weekday: number): string =>
  addDays(today, (weekday - weekdayOf(today) + 7) % 7 || 7);

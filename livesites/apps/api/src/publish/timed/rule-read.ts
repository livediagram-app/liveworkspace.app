// What a rule says about its timed change, read from the rule alone (docs/specs/040-publishing/timed-changes.md
// "Dates"): its time round at a moment, and what it would put up. Used for what is coming, for an edit made while it
// is up, and for one whose time came while the site could not take it. Pure.
import {
  dateSpans,
  fillValues,
  sharedValue,
  type AutomationOnDate,
} from '@liveworkspace/automations';
import { isTimedStep, partsOfStep, stepAsks } from '@livesites/design/automations';
import type { TimedPart } from '@livesites/design/site';
import type { ItemRule } from '@liveworkspace/automations/item';

const onDate = (rule: Pick<ItemRule, 'trigger'>): AutomationOnDate | null =>
  rule.trigger.kind === 'on_date' ? (rule.trigger as unknown as AutomationOnDate) : null;

export type Round = { from: number; until: number | null };

/** The time round under way at `now`, or the last one over. Null before the first, or for a rule with no date. */
export function roundAt(rule: ItemRule, now: number): Round | null {
  const t = onDate(rule);
  if (!t) return null;
  const last = dateSpans(t, rule.timeZone, now)
    .filter((s) => s.start <= now)
    .at(-1);
  return last ? { from: last.start, until: last.end } : null;
}

/** The next to start after `now`. */
export function roundAfter(rule: ItemRule, now: number): Round | null {
  const t = onDate(rule);
  const next = t && dateSpans(t, rule.timeZone, now).find((s) => s.start > now);
  return next ? { from: next.start, until: next.end } : null;
}

export const isYearly = (rule: Pick<ItemRule, 'trigger'>): boolean => onDate(rule)?.yearly === true;

/** The steps that always run, in order: what the rule puts up whatever happens, or null when that depends on a
 *  condition, a wait or a value only a run can read. */
export function plainParts(
  rule: ItemRule,
  at: number,
  site: { name: string; url: string },
): TimedPart[] | null {
  const timed = rule.steps.filter(isTimedStep);
  const sure =
    rule.conditions.length === 0 &&
    timed.length > 0 &&
    !rule.steps.some((s) => s.kind === 'wait' || s.kind === 'if') &&
    !timed.some(stepAsks);
  if (!sure) return null;
  const shared = { person: '', rule: rule.name, now: at, timeZone: rule.timeZone };
  const fill = (words: string) =>
    fillValues(words, (name) =>
      name === 'item.name'
        ? site.name
        : name === 'item.url'
          ? site.url
          : (sharedValue(name, shared) ?? ''),
    );
  return timed.flatMap((s) => partsOfStep(s, fill));
}

/** What the rule would put up, its values left as they are written, for a card about one still to come. */
export const writtenParts = (rule: ItemRule): TimedPart[] =>
  rule.steps
    .flatMap((s) =>
      s.kind === 'if'
        ? [...((s['then'] ?? []) as typeof rule.steps), ...((s['else'] ?? []) as typeof rule.steps)]
        : [s],
    )
    .filter(isTimedStep)
    .flatMap((s) => partsOfStep(s, (w) => w));

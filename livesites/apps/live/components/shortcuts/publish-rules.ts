// Which of the site's rules the Publish panel's foot speaks for (docs/specs/013-workspace/automations.md "Shortcuts"):
// the one that publishes once on a day, and the one that publishes on a schedule. A day that has gone is done: its rule
// stays listed in Automations and is the one a new Publish Later sets again. And which stopped publishes still need
// someone, those the two lines don't say. Pure.

import { dateMoments, nextMoment, type AutomationOnDate } from '@liveworkspace/automations';
import { ON_DATE } from '@liveworkspace/automations/item';
import { publishTimeRule, type Found } from '@livesites/design/automations';
import type { ItemListedRule } from '@liveworkspace/automations-ui/item/plumbing';
import type { StoppedPublish } from '@livesites/api-schema/publish';

export type PublishRules = {
  later: Found<ItemListedRule> | null;
  schedule: Found<ItemListedRule> | null;
  /** A Publish Later whose day has gone, to set again rather than leave one more behind. */
  done: ItemListedRule | null;
};

type Stops = readonly StoppedPublish[];
const NO_STOPS: Stops = [];

const onDate = (rule: Pick<ItemListedRule, 'trigger'>): AutomationOnDate | null =>
  rule.trigger.kind === ON_DATE ? (rule.trigger as unknown as AutomationOnDate) : null;

/** A one-time rule whose last moment has gone: turned on, it would never run. */
export function timePassed(
  rule: Pick<ItemListedRule, 'trigger' | 'timeZone'>,
  now: number,
): boolean {
  const date = onDate(rule);
  return !!date && nextMoment(date, rule.timeZone, now) === null;
}

/** The stop was that of the rule's own time as it stands, not of a day it has since been moved from. */
export function stoppedAtItsTime(
  rule: Pick<ItemListedRule, 'trigger' | 'timeZone'>,
  stop: StoppedPublish,
): boolean {
  const date = onDate(rule);
  return !!date && stop.at >= dateMoments(date, rule.timeZone)[0]!;
}

// Its rule was given a new day since, which is somebody's answer to it.
const answered = (rule: ItemListedRule, stop: StoppedPublish, now: number): boolean =>
  !!onDate(rule) && rule.edited.at > stop.at && !timePassed(rule, now);

/** The rule's own stopped publish, while it still needs someone. */
export const stopOf = (
  rule: ItemListedRule,
  stops: Stops | undefined,
  now: number,
): StoppedPublish | undefined =>
  stops?.find((s) => s.ruleId === rule.id && !answered(rule, s, now));

/** The stopped publishes the lines don't say: another rule's of this site while it is there and not turned off, or
 *  another app's. */
export function otherStops(
  rules: readonly ItemListedRule[],
  stops: Stops | undefined,
  { later, schedule }: Pick<PublishRules, 'later' | 'schedule'>,
  now: number,
): StoppedPublish[] {
  const said = new Set([later?.rule.id, schedule?.rule.id]);
  return (stops ?? NO_STOPS).filter((stop) => {
    if (stop.ruleId === null) return true;
    const rule = rules.find((r) => r.id === stop.ruleId);
    return (
      !!rule && !said.has(rule.id) && (rule.enabled || !!rule.paused) && !answered(rule, stop, now)
    );
  });
}

/** `liveAt`: when the live build went up. A publish since a day that a rule missed has sent what it would have. */
export function publishRulesOf(
  rules: readonly ItemListedRule[],
  now: number,
  { stops, liveAt }: { stops?: Stops | undefined; liveAt?: number | null | undefined } = {},
): PublishRules {
  const missedAndSent = (r: ItemListedRule): boolean =>
    !r.enabled &&
    liveAt != null &&
    timePassed(r, now) &&
    dateMoments(onDate(r)!, r.timeZone).at(-1)! < liveAt;
  const gone = (r: ItemListedRule): boolean =>
    !!onDate(r) &&
    (r.enabled
      ? (r.stats.nextAt == null || r.stats.nextAt < now) && !stopOf(r, stops, now)
      : missedAndSent(r));
  // One still to come is never hidden behind one that was stopped.
  const line = (from: readonly ItemListedRule[], which: 'later' | 'schedule') =>
    publishTimeRule(
      from.filter((r) => !stopOf(r, stops, now)),
      which,
    ) ?? publishTimeRule(from, which);
  const past = publishTimeRule(rules.filter(gone), 'later');
  return {
    later: line(
      rules.filter((r) => !gone(r)),
      'later',
    ),
    schedule: line(rules, 'schedule'),
    done: past?.own ? past.rule : null,
  };
}

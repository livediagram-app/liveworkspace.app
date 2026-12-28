// The words and small reads of a run (automation-runner.ts): its id, the Audit Trail's first line, how a card is
// named on it, and what a rule's steps need before it plans (docs/specs/026-plan/automations.md "Runs, limits and
// loops", "Steps build on each other"). Pure.
import {
  cardRefOrKey,
  fieldName,
  githubTriggerWords,
  incomingTriggerWords,
  isTimeTrigger,
  itemTitle,
  prefixedCardRef,
  sha256,
  statusName,
  timeTriggerWords,
  waitWords,
  type AutomationEvent,
  type AutomationOutline,
  type AutomationRule,
  type AutomationStepLine,
  type Item,
  type ItemTypeDef,
} from '@liveplanner/items';
import type { AutomationPlan } from './automation-plan';

export const hex = (bytes: Uint8Array) =>
  Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');

export const runIdOf = async (eventId: string, ruleId: string): Promise<string> =>
  hex(await sha256(new TextEncoder().encode(`${eventId}:${ruleId}`)));

// The Audit Trail's first line: who did what to the card, or a time trigger's "Automation · Every Weekday at 9:00".
export function triggerLine(
  event: AutomationEvent,
  plan: AutomationPlan | null,
  rule: AutomationRule,
): AutomationStepLine {
  if (event.kind === 'time' && isTimeTrigger(rule.trigger))
    return { kind: 'trigger', text: `Automation · ${timeTriggerWords(rule.trigger)}` };
  // A run a Wait held, going on: "After waiting 2 days".
  if (event.kind === 'resume')
    return {
      kind: 'trigger',
      text: `After ${waitWords(event.waited ?? 1)
        .replace('Wait ', 'waiting ')
        .toLowerCase()}`,
    };
  // An Incoming Webhook call's: no person behind it.
  if (event.kind === 'incoming')
    return { kind: 'trigger', text: incomingTriggerWords(event.cards ?? 0) };
  // A GitHub delivery's: what the pull request did.
  if (event.kind === 'github' && event.github)
    return { kind: 'trigger', text: githubTriggerWords(event.github, event.pr), by: event.by };
  const who = event.by.name;
  const column = (s: string | undefined) =>
    s && plan ? statusName(plan.outline, s) : (s ?? 'no column');
  const text =
    event.kind === 'created'
      ? event.form
        ? `A form response made the card`
        : event.email
          ? `An email from ${event.email.from} made the card`
          : `${who} made the card`
      : event.kind === 'moved'
        ? `${who} moved it from ${column(event.from)} to ${column(event.to)}`
        : event.kind === 'changed'
          ? `${who} changed ${(event.fields ?? []).map((f) => (plan ? fieldName(plan.outline, f) : f)).join(', ')}`
          : event.kind === 'comment'
            ? `${who} commented`
            : `${who} ran the rule`;
  return { kind: 'trigger', text, by: event.by };
}

// A card as a run's notes name it: its number with its type's prefix ("T-12": item-types.md "Card number prefixes").
export const refOf = (card: { key: number; type: string }, types: readonly ItemTypeDef[]) =>
  cardRefOrKey(card, types);

// A card as a run names it on the Audit Trail and in its messages: its prefixed number as it ran ("F-12"), none when its
// type has no prefix (a type gone from the plan), so the run still names it once it is gone.
export const runCardOf = (c: Item, types: readonly ItemTypeDef[]) => {
  const ref = prefixedCardRef(c, types);
  return { id: c.id, key: c.key, ...(ref ? { ref } : {}), title: itemTitle(c) };
};

// A branch's failed cards, named: "Failed on T-12, T-14: Column qa is gone".
export const relatedFailure = (
  related: readonly { card: { key: number; type: string }; failed?: string }[],
  types: readonly ItemTypeDef[],
): string =>
  `Failed on ${related.map((r) => refOf(r.card, types)).join(', ')}: ${related[0]!.failed!}`;

// Whether a rule's steps read the plan's cards: a branch's related cards, or a Link Cards (the card it links, and a
// Blocked By loop); or a condition's saved filter on a Calculated field, worked out from
// other cards.
export const readsCards = (rule: AutomationRule, outline: AutomationOutline): boolean =>
  [rule, ...rule.steps].some(
    (s) =>
      'conditions' in s &&
      s.conditions.some(
        (c) =>
          c.kind === 'saved_filter' &&
          outline.savedFilters.some(
            (f) =>
              f.tab === c.tab &&
              f.filter.id === c.filter &&
              f.filter.filters?.some(
                (x) =>
                  x.by === 'field' &&
                  outline.types.some((t) =>
                    t.custom?.some((d) => d.id === x.field && d.kind === 'calculated'),
                  ),
              ),
          ),
      ),
  ) ||
  rule.steps.some(
    (s) =>
      s.kind === 'for' ||
      s.kind === 'link_card' ||
      (s.kind === 'if' && [...s.then, ...s.else].some((a) => a.kind === 'link_card')),
  );

// Whether a rule holds a Create Card (at its top level or in an If / Else): its run takes the new card's id and number
// before it plans.
export const makesCard = (rule: AutomationRule): boolean =>
  rule.steps.some(
    (s) =>
      s.kind === 'create_card' ||
      (s.kind === 'if' && [...s.then, ...s.else].some((a) => a.kind === 'create_card')),
  );

// Whether a rule's texts name `{{card.comments}}` (a cheap look at the stored rule; a name that only looks like it
// costs one read of the card's threads).
export const namesComments = (rule: AutomationRule): boolean =>
  JSON.stringify(rule.steps).includes('card.comments');

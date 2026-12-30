// What Automations says where a tier's limit shows, in every app (liveworkspace/docs/specs/018-automations/
// automations.md "Runs, limits and loops"; 019-subscription/subscription.md "What people see"; liveplanner's
// docs/specs/026-plan/automations.md "What the editor shows"): every sentence in one place, in the item's own word
// ("plan", "document", "Space"). The count and the limit in a sentence are always the ones the api answered; only what
// the tier above gives is read from the subscription contract. Each takes the reader's voice: the owner's tier is
// named only to someone who may know it, and the tier above only to someone who may move to it. The rules an item holds are its own fixed bound, the same on
// every tier, so their sentences name no tier and offer nothing. Pure.

import {
  monthResetDay,
  offerAbove,
  tierCount as count,
  tierPlural as plural,
  type TierVoice,
  type TierWords,
} from '@liveworkspace/subscription-ui/item-tier';

import { AUTOMATION_RUNS_PER_DAY } from '@liveworkspace/automations';

// --- Automation Runs ---

/** The owner's month of runs is used: "This month's automation runs are used. Rules run again on 1 December." and,
 *  for someone who may upgrade, "Pro has 2,000 a member a month." */
export function runsUsedWords(voice: TierVoice, now: number, locale?: string): TierWords {
  const above = offerAbove(voice, 'automationRunsPerMonth');
  return {
    sentence: `This month’s automation runs are used. Rules run again on ${monthResetDay(now, locale)}.`,
    offer: above ? `${above.name} has ${above.more} a month.` : '',
  };
}

/** From 80% of the month: "45 automation runs left this month. Pro gives you 2,000 a member a month." */
export function runsNearWords(left: number, voice: TierVoice): TierWords {
  const above = offerAbove(voice, 'automationRunsPerMonth');
  return {
    sentence: `${count(left)} automation ${plural(left, 'run', 'runs')} left this month.`,
    offer: above ? `${above.name} gives you ${above.more} a month.` : '',
  };
}

/** Run Rule refused: the owner's month used (automation_runs_used), else the item's fixed runs for the day. */
export function runsSpentToast(code: string, item: string, now: number, locale?: string): string {
  if (code === 'automation_runs_used')
    return `This month’s automation runs are used. Rules run again on ${monthResetDay(now, locale)}.`;
  return `This ${item} has used today’s ${count(AUTOMATION_RUNS_PER_DAY)} runs. Rules run again tomorrow.`;
}

/** Under a message step: what each message costs, with Pro on. */
export const MESSAGE_RUN_COST = 'Each message this step sends counts as one automation run.';

// --- Rules per item ---

/**
 * No rule may be added: the item holds its own fixed 50: "This plan has 50 rules, the most a plan can hold. Delete one
 * to add another." It may hold more than its bound (an item made before it).
 */
export function rulesFullWords(held: number, max: number, item: string): string {
  if (held > max)
    return `This ${item} has ${count(held)} rules, more than the ${count(max)} a ${item} can hold. It can add another once it has fewer than ${count(max)}.`;
  return `This ${item} has ${count(held)} ${plural(held, 'rule', 'rules')}, the most a ${item} can hold. Delete one to add another.`;
}

/** Why New Rule and the templates are off at the bound, as their tooltip. */
export function addRuleOffWords(max: number, item: string): string {
  return `This ${item} holds all ${count(max)} of its rules. Delete one to add another.`;
}

/** Why Duplicate is off at the bound, as its tooltip. */
export function duplicateOffWords(max: number, item: string): string {
  return `This ${item} holds all ${count(max)} of its rules. Delete one to duplicate this.`;
}

/** Why a rule that is off cannot be switched on while the item holds more rules than its bound (owner, 2026-11-22): its
 *  switch's tooltip, and a refused switch's toast. */
export function ruleOnOffWords(held: number, max: number, item: string): string {
  return `This ${item} has ${count(held)} rules, more than the ${count(max)} allowed. Delete ${count(held - max)} to switch this one on.`;
}

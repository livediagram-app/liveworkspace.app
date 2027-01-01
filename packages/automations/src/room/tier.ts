// What an item's tier sets of its Automations, in every app (liveworkspace/docs/specs/018-automations/automations.md
// "Runs, limits and loops"; liveworkspace/docs/specs/019-subscription/subscription.md "Tiers and limits"). With Pro on,
// Automation Runs are the OWNER's, over everything they own in every app (owner, 2026-11-22), spent from the owner's
// month as they go (item/run.ts). No tier limits how many rules an owner has: the runs are the gate. An item keeps its
// fixed bounds on every tier, a guest's item too: 1,000 runs a UTC day and 50 rules, abuse bounds that offer no upgrade.
// With Pro off the tier is null or off and only the fixed bounds hold.
//
// Who is told what (019 "What a collaborator is told"): the owner's numbers are the owner's and the owning team's
// alone; a guest's item names no owner, and says it is a guest's.
import {
  nextMonthStart,
  refusedByService,
  tierRefusal,
  type ItemTier,
  type OwnerScope,
} from '@liveworkspace/subscription';
import type { RunsUsed } from './automation-store';

/** What the Rules list says of the item's tier, beside its rules. */
export type AutomationsListTier = {
  runsPerDay: number;
  rulesMax: number;
  owner?: OwnerScope;
  guest?: true;
};

type Limited = { readonly runsPerDay: number; readonly rulesMax: number };

/** `tier`: the item's, with Pro on; null with it off. */
export function listTier(store: Limited, tier: ItemTier | null): AutomationsListTier {
  return {
    runsPerDay: store.runsPerDay,
    rulesMax: store.rulesMax,
    ...(tier?.owner ? { owner: tier.owner } : {}),
    ...(tier?.guest ? { guest: true as const } : {}),
  };
}

type Held = { readonly rulesMax: number; count(): number };

/** Whether the item holds all the rules it may (its own fixed bound), so no rule may be added. */
export const itemRulesFull = (store: Held): boolean => store.count() >= store.rulesMax;

/** Whether the item holds more rules than its own bound (one made before it), so none of its rules that is off may be
 *  switched on. At the bound exactly, every rule may be on. */
export const itemRulesOver = (store: Held): boolean => store.count() > store.rulesMax;

// --- Automation Runs: the owner's month ---

export { RUNS_USED } from '../words';

type MonthStore = { monthUsed(now: number): RunsUsed | null; runsUsed: RunsUsed | null };

/**
 * One of the owner's Automation Runs for a run about to act: true when the month is used (said by the service now,
 * or by the room within the minute), so the run does not start. Not metered (Pro off, a guest's item, nobody's),
 * out of reach or a request the service refused: the run goes on, bounded by the item's 1,000 a day. A refusal is
 * kept on the store, so the rest of the wake, Run Rule and an Incoming Webhook call ask nothing for a minute.
 */
export async function runsOfMonthUsed(
  store: MonthStore,
  tier: Pick<ItemTier, 'spend'> | null | undefined,
  at: number,
  // Taken together, or none of them: a change that goes up and comes down pays for both at once.
  runs = 1,
): Promise<boolean> {
  if (store.monthUsed(at)) return true;
  const spent = await (runs === 1
    ? tier?.spend('automationRuns')
    : tier?.spend('automationRuns', runs));
  if (!spent || spent.ok || refusedByService(spent)) return false;
  // One may be left where two were asked for: only a refused one says the month is used.
  if (runs > 1) return true;
  // Refused at a limit: never an unlimited one.
  store.runsUsed = { at, until: nextMonthStart(at), used: spent.used, max: spent.limit! };
  return true;
}

/** What a refusal for the owner's month says (429 automation_runs_used): its body in the tier's numbers, and the
 *  seconds until the month turns (UTC). Called once a refusal was kept on the store. */
export function runsUsedBody(
  store: MonthStore,
  tier: Pick<ItemTier, 'on' | 'guest'> | null | undefined,
  now: number,
): { body: { error: 'automation_runs_used' } & Record<string, unknown>; retryAfter: number } {
  const used = store.runsUsed!;
  return {
    body: {
      error: 'automation_runs_used',
      ...tierRefusal(tier, 'automationRunsPerMonth', used.used, used.max),
    },
    retryAfter: Math.max(1, Math.ceil((nextMonthStart(now) - now) / 1000)),
  };
}

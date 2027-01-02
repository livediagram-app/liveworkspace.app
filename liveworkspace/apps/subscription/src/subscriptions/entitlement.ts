// What an owner's row is worth at a moment (subscription.md "Entitlement"): the tier, its limits with the
// pooled ones multiplied by its seats, and the summary a person sees.

import {
  ENDED_SHOWN_MS,
  limitsFor,
  seatsFor,
  type Entitlement,
  type OwnerScope,
  type SubscriptionSummary,
  type Tier,
  type Usage,
} from '@liveworkspace/subscription';
import { freeLimits } from '../dev-limits';
import { withRetired } from '../retired-limits';
import { endedAt, isLive, liveUntil, stateAt, type SubscriptionRow } from './state';

/** The tier a row gives its owner at `now`. Any subscription is Pro, whichever tier a row from before the two tiers
 *  names. */
export function tierAt(row: SubscriptionRow | null, now: number): Tier {
  return row && isLive(row, now) ? 'pro' : 'free';
}

export function entitlementAt(
  owner: OwnerScope,
  row: SubscriptionRow | null,
  now: number,
): Entitlement {
  const tier = tierAt(row, now);
  // Free pools nothing, so its seats are 1, as the client's own Free answer has them.
  const seats = tier === 'pro' && row ? seatsFor(row.seats) : 1;
  const limits = withRetired(tier === 'free' ? freeLimits() : limitsFor(tier, seats));
  return { owner, tier, seats, limits };
}

/** That Pro ended lately, for "You're Back on Free": when. Nothing for an owner that never
 *  paid, one whose tier ended longer ago than is said, or one who dismissed it. */
function endedOf(row: SubscriptionRow | null, now: number): Pick<SubscriptionSummary, 'endedAt'> {
  const at = row && row.ended_seen !== 1 ? endedAt(row, now) : null;
  if (!row || at === null || now - at >= ENDED_SHOWN_MS) return {};
  return { endedAt: at };
}

/**
 * An owner's subscription as its owner or a member sees it. `members` is the space's joined members when known: on Free
 * its seats are what it would be billed for.
 */
export function summaryAt(
  owner: OwnerScope,
  row: SubscriptionRow | null,
  usage: Usage,
  now: number,
  members?: number,
): SubscriptionSummary {
  const entitlement = entitlementAt(owner, row, now);
  if (!row || entitlement.tier === 'free') {
    return {
      owner,
      tier: 'free',
      state: null,
      seats: seatsFor(members ?? 1),
      currency: null,
      amount: null,
      periodEnd: null,
      graceEnds: null,
      limits: entitlement.limits,
      usage,
      ...endedOf(row, now),
    };
  }
  const state = stateAt(row, now);
  return {
    owner,
    tier: entitlement.tier,
    state,
    seats: entitlement.seats,
    currency: row.currency,
    amount: row.unit_amount * entitlement.seats,
    // The day shown is the day it is true of: a cancelled subscription's last day, and while past due the day Pro
    // ends unless the payment is recovered, which is never before the paid period's own end.
    periodEnd: state === 'cancelling' ? liveUntil(row) : row.period_end,
    graceEnds: state === 'past_due' ? liveUntil(row) : null,
    limits: entitlement.limits,
    usage,
  };
}

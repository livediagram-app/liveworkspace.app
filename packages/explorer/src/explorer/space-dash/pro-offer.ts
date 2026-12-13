// What a Free space's Dashboard offers (liveworkspace/docs/specs/004-index/one-explorer.md "A space's Dashboard",
// Upgrade to Pro, Work Tracker 1757): whose plan it is, who is looking and what they may do, the limits Pro raises on
// this page. Plain data from the subscription the page already holds, so the
// card only draws it.

import {
  formatTierLimit,
  limitRow,
  TIER_NAMES,
  type LimitKey,
  type OwnerScope,
  type PaidTier,
  proHighlights,
  type ProHighlight,
} from '@liveworkspace/subscription';
import type { SubscriptionLoad } from '@liveworkspace/subscription-ui';

export type DashProOffer =
  /** My Work on Free: Upgrade to Pro. */
  | { kind: 'me'; owner: OwnerScope }
  /** A Free team's admin: Upgrade Team (or the organisation's Teams tab, ProCard decides). */
  | { kind: 'admin'; owner: OwnerScope }
  /** A Free team's member: Ask an Admin. */
  | { kind: 'member'; owner: OwnerScope };

/**
 * The offer for this space, or null: Pro off (`load` is `off`), the plan not read yet or unreadable, the space on a
 * paid tier (its own, a team's, or its organisation's coverage: `/me` reports a covered team as Pro for Teams), or a
 * team `/me` doesn't list. `team` null is My Work.
 */
export function dashProOffer(load: SubscriptionLoad, team: string | null): DashProOffer | null {
  if (load.status !== 'ready') return null;
  if (team === null) {
    const { personal } = load.me;
    return personal.tier === 'free' ? { kind: 'me', owner: personal.owner } : null;
  }
  const row = load.me.teams.find((t) => t.teamId === team);
  if (!row || row.tier !== 'free' || row.paidBy) return null;
  return { kind: row.role === 'admin' ? 'admin' : 'member', owner: row.owner };
}

/** One of the four things Pro adds that matter most: the shared list (@liveworkspace/subscription "highlights"). */
export type DashProFeature = ProHighlight;
export const dashProFeatures = proHighlights;

/** The paid tier a space would move to: Pro for My Work, Pro for Teams for a team. */
export const dashProTier = (offer: DashProOffer): PaidTier =>
  offer.kind === 'me' ? 'pro' : 'team';

/** The card's one line on what the paid tier adds. */
export function dashProLine(offer: DashProOffer): string {
  return offer.kind === 'me'
    ? `${TIER_NAMES.pro} raises your limits in every app.`
    : `${TIER_NAMES.team} raises the team’s limits in every app.`;
}

/** The plan the space is on, as the card names it. */
export const DASH_PRO_PLAN = `${TIER_NAMES.free} Plan`;

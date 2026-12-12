// What a Free space's Dashboard offers (liveworkspace/docs/specs/004-index/one-explorer.md "A space's Dashboard",
// Upgrade to Pro, Work Tracker 1757): whose plan it is, who is looking and what they may do, the limits Pro raises on
// this page, and how long Not Now keeps the card away. Plain data from the subscription the page already holds, so the
// card only draws it.

import {
  formatTierLimit,
  limitRow,
  TIER_NAMES,
  type LimitKey,
  type OwnerScope,
  type PaidTier,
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

/** The limits the card names: the ones this page shows (Image Storage, the Trash) and the one every app spends. */
export const DASH_PRO_LIMITS: readonly LimitKey[] = [
  'imageStorageBytes',
  'trashDays',
  'aiCreditsPerMonth',
];

export type DashProGain = {
  key: LimitKey;
  label: string;
  /** Free's figure and the paid tier's, as the comparison on Pricing words them ("500 MB", "25 GB a member"). */
  now: string;
  then: string;
};

/** Each named limit, Free's figure beside the tier the space would move to. */
export function dashProGains(tier: PaidTier): DashProGain[] {
  return DASH_PRO_LIMITS.map((key) => {
    const row = limitRow(key);
    return {
      key,
      label: row.label,
      now: formatTierLimit(row, 'free'),
      then: formatTierLimit(row, tier),
    };
  });
}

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

// ---------- Not Now ----------

/** How long Not Now keeps the card away from a space in this browser. */
export const DASH_PRO_SNOOZE_DAYS = 14;
const SNOOZE_MS = DASH_PRO_SNOOZE_DAYS * 24 * 60 * 60 * 1000;

/** The localStorage key for a space's Not Now: its team's id, or `personal` for My Work. */
export const dashProKey = (team: string | null): string =>
  `liveworkspace:explorer-dash-pro-hidden:${team ?? 'personal'}`;

/** Whether a Not Now stored as `stored` (ms, as text) still holds at `now`. A value that isn't a time holds nothing;
 *  one in the future (a clock set back) holds only until the snooze from now would end. */
export function dashProSnoozed(stored: string | null, now: number): boolean {
  if (stored === null) return false;
  const at = Number(stored);
  if (!Number.isFinite(at) || at <= 0) return false;
  return now - at < SNOOZE_MS && at - now < SNOOZE_MS;
}

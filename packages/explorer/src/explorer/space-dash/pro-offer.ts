// What a Free space's Dashboard offers (liveworkspace/docs/specs/004-index/one-explorer.md "A space's Dashboard",
// Upgrade to Pro, Work Tracker 1757): whose plan it is, who is looking and what they may do, the limits Pro raises on
// this page. Plain data from the subscription the page already holds, so the
// card only draws it.

import {
  formatTierLimit,
  limitRow,
  TIER_LIMITS,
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

/** One of the four things Pro adds that matter most (owner, 2026-12-12: the biggest steps up, not this page's own
 *  limits): a short title and its detail, each figure from the tiers' own table. */
export type DashProFeature = {
  key: 'history' | 'ai' | 'storage' | 'publish';
  title: string;
  detail: string;
};

export function dashProFeatures(tier: PaidTier): DashProFeature[] {
  const free = TIER_LIMITS.free;
  const paid = TIER_LIMITS[tier];
  const figure = (key: LimitKey, t: 'free' | PaidTier) => formatTierLimit(limitRow(key), t);
  const each = tier === 'team' ? ' a member' : '';
  // The figure alone ("25 GB"), without the per-member words the comparison adds.
  const storage = (t: 'free' | PaidTier) =>
    figure('imageStorageBytes', t).replace(/ a member$/, '');
  const times = Math.round(paid.aiCreditsPerMonth / free.aiCreditsPerMonth);
  return [
    {
      key: 'history',
      title:
        paid.historyDays === null
          ? 'Unlimited Version History'
          : `${paid.historyDays} Days of History`,
      detail: `Every snapshot kept, not just ${free.historyDays} days`,
    },
    {
      key: 'ai',
      title: `${times}× the AI`,
      detail: `${paid.aiCreditsPerMonth} credits a month${each}, up from ${free.aiCreditsPerMonth}`,
    },
    {
      key: 'storage',
      title: `${storage(tier)} of Storage${tier === 'team' ? ' Each' : ''}`,
      detail: `For images and files, up from ${storage('free')}`,
    },
    {
      key: 'publish',
      title: 'Publish to the Web',
      detail: 'Public roadmaps and knowledgebases',
    },
  ];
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

// The four biggest steps up a paid tier gives over Free (owner, 2026-12-12: the biggest steps up, not one page's own
// limits): a space Dashboard's Upgrade to Pro (liveworkspace/docs/specs/004-index/one-explorer.md), the organisation's
// Teams tab, and the welcome's Pro step (liveworkspace/docs/specs/003-accounts/onboarding.md). Each figure from the
// tiers' own table, so a change to a limit changes every place that names it.

import { formatTierLimit, limitRow } from './rows';
import type { PaidTier } from './prices';
import { TIER_LIMITS, type LimitKey } from './tiers';

export type ProHighlight = {
  key: 'history' | 'ai' | 'storage' | 'publish';
  title: string;
  detail: string;
};

/** History's step up in words: unlimited, or a number of days. */
export const historyTitle = (days: number | null): string =>
  days === null ? 'Unlimited Version History' : `${days} Days of History`;

export function proHighlights(tier: PaidTier): ProHighlight[] {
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
      title: historyTitle(paid.historyDays),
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

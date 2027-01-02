// What the pricing page's two cards list (liveworkspace/docs/specs/019-subscription/subscription.md "The pricing page"):
// Free's in two groups, and every feature Pro has over Free in four. Every figure is read from the limits the product
// enforces, never typed in, and a test holds the cards to every limit Pro raises.

import {
  formatAmount,
  formatTierLimit,
  limitRow,
  TIER_LIMITS,
  type LimitKey,
  type Tier,
} from '@liveworkspace/subscription';

export type PricingFeature = { key: LimitKey | 'apps'; words: string };
export type PricingFeatureGroup = { title: string; features: readonly PricingFeature[] };

/** A tier's figure for a counted limit, bare: "2,000", "5 GB", "30 days". */
function figure(key: LimitKey, tier: Tier): string {
  const value = TIER_LIMITS[tier][key];
  return typeof value === 'number'
    ? formatAmount(limitRow(key), value)
    : formatTierLimit(limitRow(key), tier);
}

const counted = (key: LimitKey, tier: Tier, words: (figure: string) => string): PricingFeature => ({
  key,
  words: words(figure(key, tier)),
});
const named = (key: LimitKey, words: string): PricingFeature => ({ key, words });

export const FREE_FEATURES: readonly PricingFeatureGroup[] = [
  {
    title: 'What You Get',
    features: [
      counted('spaceMembers', 'free', (n) => `Up to ${n} members in a space`),
      { key: 'apps', words: 'Every app, with unlimited items' },
      counted('historyDays', 'free', (n) => `${n} of version history`),
      counted('imageStorageBytes', 'free', (n) => `${n} of file storage`),
    ],
  },
  {
    title: 'Each Month',
    features: [
      counted('automationRunsPerMonth', 'free', (n) => `${n} automation runs`),
      counted('callMinutesPerMonth', 'free', (n) => `${n} call minutes`),
      counted('formResponsesPerMonth', 'free', (n) => `${n} form responses`),
      counted(
        'aiCreditsPerMonth',
        'free',
        (n) => `${n} AI credits, or add your own key to a space`,
      ),
    ],
  },
];

export const PRO_FEATURES: readonly PricingFeatureGroup[] = [
  {
    title: 'Each Member Adds, for Everyone to Share',
    features: [
      counted('automationRunsPerMonth', 'pro', (n) => `${n} automation runs a month`),
      counted('callMinutesPerMonth', 'pro', (n) => `${n} call minutes a month`),
      counted('formResponsesPerMonth', 'pro', (n) => `${n} form responses a month`),
      counted(
        'aiCreditsPerMonth',
        'pro',
        (n) => `${n} AI credits a month, or add your own key to a space`,
      ),
      counted('imageStorageBytes', 'pro', (n) => `${n} of file storage`),
    ],
  },
  {
    title: 'Only on Pro',
    features: [
      named('publicRoadmaps', 'Public roadmaps'),
      named('publicKnowledgebases', 'Public knowledgebases'),
      named('customDomains', 'Custom domains for your sites'),
      named('calendarFeeds', 'Plan dates in your own calendar'),
      named('driveSync', 'Google Drive sync'),
      named('githubDiagrams', 'Diagrams kept in GitHub'),
      named('ownRatingScale', 'Your own rating scale for reviews'),
    ],
  },
  {
    title: 'Unlimited',
    features: [
      named('spaceMembers', 'Members in a space'),
      named('emailToBoardPerMonth', 'Emails to a board'),
      named('historyDays', 'Version history'),
      named('personReviews', 'Reviews for each person'),
    ],
  },
  {
    title: 'More Room, Kept for Longer',
    features: [
      counted(
        'walkthroughMaxMs',
        'pro',
        (n) =>
          `${n.replace(' minutes', '-minute')} walkthroughs, ${figure('walkthroughsStored', 'pro')} stored`,
      ),
      counted('trashDays', 'pro', (n) => `${n} in the Trash`),
      counted('readerInsights', 'pro', (n) => `${n} of reader insights`),
      counted('aiKnowledgeHistoryDays', 'pro', (n) => `${n} of AI knowledge history`),
    ],
  },
];

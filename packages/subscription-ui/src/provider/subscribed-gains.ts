// What a new subscription changed, for the notice that greets it (subscription.md "Back from the checkout"). Every
// figure is the contract's, so the notice can never promise a number the service does not enforce.
import { formatAmount, limitRow, TIER_LIMITS, type PaidTier } from '@liveworkspace/subscription';

/** One thing gained: the words that lead, in bold, and the rest of the sentence. */
type Gain = { key: string; lead: string; rest: string };

const amount = (tier: PaidTier | 'free', key: Parameters<typeof limitRow>[0]): string => {
  const value = TIER_LIMITS[tier][key];
  return typeof value === 'number' ? formatAmount(limitRow(key), value) : '';
};

/** The three gains said on the way back from a checkout: more runs, room for more people, and more AI, images and
 *  history. The monthly ones are each member's, shared by the space. */
export function subscribedGains(tier: PaidTier): readonly Gain[] {
  return [
    {
      key: 'runs',
      lead: `${amount(tier, 'automationRunsPerMonth')} automation runs a month`,
      rest: ` for each member, up from ${amount('free', 'automationRunsPerMonth')}.`,
    },
    {
      key: 'members',
      lead: 'As many people as you like',
      rest: `, up from ${TIER_LIMITS.free.spaceMembers}.`,
    },
    {
      key: 'room',
      lead: `${amount(tier, 'aiCreditsPerMonth')} AI credits a month and ${amount(tier, 'imageStorageBytes')} of file storage`,
      rest: ' for each member, and every version kept.',
    },
  ];
}

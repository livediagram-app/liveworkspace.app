// subscription.md "The pricing page": the Pro card lists every feature Pro has over Free, from the enforced limits.
import { describe, expect, it } from 'vitest';
import { LIMIT_ROWS, TIER_LIMITS } from '@liveworkspace/subscription';
import { FREE_FEATURES, PRO_FEATURES } from './pricing-features';

const words = (groups: typeof PRO_FEATURES) =>
  groups.flatMap((group) => group.features.map((feature) => feature.words));

describe('the pricing cards’ lists', () => {
  it('the Pro card names every compared limit Pro raises', () => {
    const named = new Set(PRO_FEATURES.flatMap((group) => group.features.map((f) => f.key)));
    // Stored walkthroughs share the line their length has.
    named.add('walkthroughsStored');
    const raised = LIMIT_ROWS.filter(
      (row) => row.compared !== false && TIER_LIMITS.free[row.key] !== TIER_LIMITS.pro[row.key],
    ).map((row) => row.key);
    expect(raised.filter((key) => !named.has(key))).toEqual([]);
  });

  it('says the picked design’s words, with the limits’ own figures', () => {
    expect(words(FREE_FEATURES)).toEqual([
      'Up to 5 members in a space',
      'Every app, with unlimited items',
      '7 days of version history',
      '500 MB of file storage',
      '250 automation runs',
      '1,000 call minutes',
      '100 form responses',
      '50 AI credits, or add your own key to a space',
    ]);
    expect(words(PRO_FEATURES)).toEqual([
      '2,000 automation runs a month',
      '2,000 call minutes a month',
      '500 form responses a month',
      '300 AI credits a month, or add your own key to a space',
      '5 GB of file storage',
      'Public roadmaps',
      'Public knowledgebases',
      'Custom domains for your sites',
      'Plan dates in your own calendar',
      'Google Drive sync',
      'Diagrams kept in GitHub',
      'Your own rating scale for reviews',
      'Members in a space',
      'Emails to a board',
      'Version history',
      'Reviews for each person',
      '30-minute walkthroughs, 250 stored',
      '30 days in the Trash',
      '180 days of reader insights',
      '1 year of AI knowledge history',
    ]);
  });
});

// subscription.md "Tiers and limits": a limit that is no more is still answered, on for every tier, for what was deployed
// or opened before it went.
import { expect, it } from 'vitest';
import { isRetiredLimit, withRetired } from './retired-limits';
import { entitlementAt, summaryAt } from './subscriptions/entitlement';

it('answers a rating scale of one’s own as allowed on Free, to an app and to a page', () => {
  const held = { ownRatingScale: true, personReviews: 2 };
  expect(entitlementAt('p:user_ada', null, 0)).toMatchObject({ tier: 'free', limits: held });
  expect(summaryAt('p:user_ada', null, {}, 0)).toMatchObject({ tier: 'free', limits: held });
});

it('never writes over a limit there is, and knows its own', () => {
  expect(withRetired({ ownRatingScale: false })).toEqual({ ownRatingScale: false });
  expect(isRetiredLimit('ownRatingScale')).toBe(true);
  for (const other of ['personReviews', 'toString', null, 4])
    expect(isRetiredLimit(other)).toBe(false);
});

// When someone's payment for a subscription began (subscription.md "Whose card pays"): accounts goes by it to tell someone
// who left while they paid from someone who had left before. Only from what is Stripe's own and never changes as the
// subscription is synced, renewed, resumed or moved to another card; null, never a guess, where that doesn't say.

import type { StripeSubscription } from './api';

/** `paying_since` in a subscription's metadata: ms, as a checkout writes it, or a day, as a person does by hand. */
function said(value: string | undefined): number | null {
  const text = value?.trim();
  if (!text) return null;
  const at = /^\d{12,14}$/.test(text) ? Number(text) : Date.parse(text);
  return Number.isFinite(at) ? at : null;
}

/** When `account`'s payment began, in ms: as their checkout opened, or for one from before that was sent, as Stripe made
 *  the subscription, when they are who started it (`by`). Anyone else's began some time after that, and nobody knows
 *  when. */
export function payingSince(
  sub: StripeSubscription,
  account: string,
  by: string | undefined,
): number | null {
  return said(sub.metadata.paying_since) ?? (by === account ? sub.created * 1000 : null);
}

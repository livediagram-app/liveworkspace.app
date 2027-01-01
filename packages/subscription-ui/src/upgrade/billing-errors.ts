// What to say when the subscription service refuses a checkout or the billing portal (the contract's
// SUBSCRIPTION_ERRORS), or cannot be reached.
import { SubscriptionRequestError } from '@liveworkspace/subscription';

const REFUSALS: Record<string, string> = {
  unauthorised: 'You’re signed out. Sign in and try again.',
  not_team_admin: 'Only an admin of this space can subscribe it or manage its billing.',
  already_subscribed:
    'This is already subscribed. Someone has added a card for it, and nothing was charged to yours. Reload the page to see who pays.',
  not_subscribed: 'There is no subscription here to manage yet.',
  not_payer:
    'Only the person whose card pays can open this space’s billing. Reload the page to see who that is.',
  billing_unavailable: 'Subscriptions can’t be bought or changed here yet. Nothing was charged.',
  accounts_unavailable:
    'Couldn’t confirm you’re an admin of this space just now. Try again in a moment.',
  invalid_state:
    'That can’t be done to this subscription as it is now. Reload the page to see where it stands.',
  rate_limited: 'Too many tries in a row. Wait a minute and try again.',
};

export function billingErrorMessage(error: unknown): string {
  const code = error instanceof SubscriptionRequestError ? error.code : '';
  return REFUSALS[code] ?? 'Couldn’t reach billing. Check your connection and try again.';
}

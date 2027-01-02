// Billing sits behind one provider interface (subscription.md "Billing"). A provider sends a person to its checkout
// and to its billing portal. What happens there comes back its own way: the mock's pages write the row
// (`subscribed`, `applyChange`, src/subscriptions), and Stripe's webhooks have it read from Stripe (./stripe/sync.ts).

import type { Currency, PayerScope } from '@liveworkspace/subscription';
import { environmentOf, type Env } from '../env';
import type { SubscriptionRow } from '../subscriptions/state';
import { mockProvider } from './mock';
import { stripeApi } from './stripe/api';
import { STRIPE, stripeConfig } from './stripe/config';
import { stripeProvider } from './stripe/provider';

export type CheckoutStart = {
  owner: PayerScope;
  /** The person's or the space's name, as the checkout shows it. */
  ownerName: string;
  /** The space paid for, as Stripe's checkout and invoices name it: "My Work" for one not converted yet. */
  spaceName: string;
  seats: number;
  currency: Currency;
  /** One seat's monthly amount. */
  unitAmount: number;
  returnTo: string;
  /** The account starting the checkout. */
  by: string;
  /** That account's email, which the checkout fills in, or null when its sign-in carries none. */
  email: string | null;
  /** The subscription this one takes over from, set to end, and when its paid month does: the first charge. Null for a
   *  space on Free; a null `firstChargeAt` is charged at once. */
  takesOver: { subscription: string; firstChargeAt: number | null } | null;
};

export type PortalOpen = {
  owner: PayerScope;
  ownerName: string;
  returnTo: string;
  by: string;
  /** The payer's own customer, or null for a subscription whose payer isn't known. */
  customer: string | null;
};

export type BillingProvider = {
  name: string;
  /** Where to send the person to pay, that a checkout open for the space was paid meanwhile, or that none could be
   *  kept as others were started. */
  startCheckout: (
    start: CheckoutStart,
    now: number,
  ) => Promise<{ url: string } | 'already_subscribed' | 'billing_unavailable'>;
  /** Where to send the person to manage what they pay for, or that the provider can't say yet. */
  openPortal: (open: PortalOpen, now: number) => Promise<{ url: string } | 'billing_unavailable'>;
  /** Sets the subscription a row holds to end with its period, and writes the row from it. */
  cancel: (row: SubscriptionRow, now: number) => Promise<'cancelled' | 'not_subscribed'>;
};

type ProviderEnv = Pick<
  Env,
  | 'BILLING_PROVIDER'
  | 'ENVIRONMENT'
  | 'STRIPE_SECRET_KEY'
  | 'STRIPE_WEBHOOK_SECRET'
  | 'STRIPE_PRICE_PRO'
  | 'STRIPE_PRICE_LEGACY'
  | 'STRIPE_PORTAL_CONFIGURATION'
>;

/** What BILLING_PROVIDER says, lower case, or `none`. */
function named(env: Pick<Env, 'BILLING_PROVIDER'>): string {
  return env.BILLING_PROVIDER?.trim().toLowerCase() || 'none';
}

/**
 * Whether the mock provider may be used: BILLING_PROVIDER names it AND this is not production. The mock takes no
 * card, so in production it would give Pro away: whatever the var says there, it does not exist.
 */
export function isMock(env: ProviderEnv): boolean {
  return named(env) === 'mock' && environmentOf(env) !== 'production';
}

/** Whether Stripe is the provider: BILLING_PROVIDER names it and it has everything it needs (./stripe/config.ts). */
function isStripe(env: ProviderEnv): boolean {
  return named(env) === STRIPE && stripeConfig(env) !== null;
}

/** The provider in use, as `/me` names it: `stripe`, `mock`, or `none` for no provider this Worker has here. */
export function providerName(env: ProviderEnv): string {
  if (isStripe(env)) return STRIPE;
  return isMock(env) ? 'mock' : 'none';
}

/** The provider BILLING_PROVIDER names, or null for none, one this Worker does not know, one missing what it needs,
 *  or the mock in production: it fails closed, and says so in the log. */
export function billingProvider(env: Env, fetcher: typeof fetch = fetch): BillingProvider | null {
  const stripe = named(env) === STRIPE ? stripeConfig(env) : null;
  if (stripe)
    return stripeProvider(env.SUBSCRIPTION_DB, stripe, stripeApi(stripe.secretKey, fetcher));
  if (isMock(env)) return mockProvider(env);
  console.error(
    `[subscription] BILLING_PROVIDER is "${named(env)}" in ${environmentOf(env)}: no provider exists for it here (Stripe needs its key, webhook secret and its Price; the mock never does in production), so checkout and the portal answer 503`,
  );
  return null;
}

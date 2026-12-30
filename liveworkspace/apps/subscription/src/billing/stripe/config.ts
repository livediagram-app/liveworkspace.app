// What the Stripe provider needs to exist (subscription.md "Billing"): its key, its webhook secret and its Price.
// Missing any, there is no Stripe provider, and checkout and the portal say billing is unavailable.

import type { Env } from '../../env';

export const STRIPE = 'stripe';

export type StripeConfig = {
  secretKey: string;
  webhookSecret: string;
  /** What Pro is sold at: one member's month. */
  price: string;
  /** Prices Pro was sold at before (the £8 Pro for one person): a subscription still on one is Pro, and none is ever
   *  sold at one again. */
  legacyPrices: readonly string[];
  portalConfiguration: string | null;
};

type StripeEnv = Pick<
  Env,
  | 'STRIPE_SECRET_KEY'
  | 'STRIPE_WEBHOOK_SECRET'
  | 'STRIPE_PRICE_PRO'
  | 'STRIPE_PRICE_LEGACY'
  | 'STRIPE_PORTAL_CONFIGURATION'
>;

const read = (value: string | undefined) => value?.trim() || null;

export function stripeConfig(env: StripeEnv): StripeConfig | null {
  const secretKey = read(env.STRIPE_SECRET_KEY);
  const webhookSecret = read(env.STRIPE_WEBHOOK_SECRET);
  const price = read(env.STRIPE_PRICE_PRO);
  if (!secretKey || !webhookSecret || !price) return null;
  return {
    secretKey,
    webhookSecret,
    price,
    legacyPrices: (env.STRIPE_PRICE_LEGACY ?? '')
      .split(',')
      .map((id) => id.trim())
      .filter((id) => id !== '' && id !== price),
    portalConfiguration: read(env.STRIPE_PORTAL_CONFIGURATION),
  };
}

/** Whether a Price is one of ours: Pro's own, or one it was sold at before. */
export function isOurPrice(config: StripeConfig, priceId: string): boolean {
  return priceId === config.price || config.legacyPrices.includes(priceId);
}

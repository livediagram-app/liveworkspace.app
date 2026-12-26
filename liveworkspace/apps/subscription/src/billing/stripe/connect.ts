// Stripe as this Worker has it: its settings and a caller of its API, or null where Stripe is not the provider or is
// missing something it needs. For what runs outside a request to the provider (the sweep, organisations, gone owners).

import type { Env } from '../../env';
import { stripeApi, type StripeCall } from './api';
import { STRIPE, stripeConfig, type StripeConfig } from './config';

export type Stripe = { config: StripeConfig; call: StripeCall } | null;

export function stripeOf(env: Env, fetcher: typeof fetch): Stripe {
  const config = env.BILLING_PROVIDER?.trim().toLowerCase() === STRIPE ? stripeConfig(env) : null;
  return config ? { config, call: stripeApi(config.secretKey, fetcher) } : null;
}

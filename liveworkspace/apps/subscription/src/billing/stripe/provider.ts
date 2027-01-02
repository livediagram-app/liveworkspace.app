// The Stripe provider (subscription.md "Stripe"): Subscribe opens Stripe Checkout, with Managed Payments so Stripe is
// the seller, and Manage Billing opens Stripe's billing portal. What happens there comes back by webhook
// (./webhook.ts), never by these calls.

import { isPayerScope } from '@liveworkspace/subscription';
import { STRIPE_CHECKOUT_TTL_MS } from '../../config';
import { cancelUrl } from '../cancel-url';
import type { BillingProvider, CheckoutStart } from '../provider';
import {
  StripeError,
  type StripeCall,
  type StripeCheckoutSession,
  type StripeSubscription,
} from './api';
import { STRIPE, type StripeConfig } from './config';
import { readStripeCustomer, rememberOpenCheckout } from './customers';
import { customerOfPayer, isAnothers } from '../../payers/store';
import { syncSubscription } from './sync';

/** What a checkout tells Stripe of the subscription it makes: whose it is, whose card, and when it is first charged.
 *  Apart from the rest, so scripts/stripe-clock.ts makes its subscriptions with exactly these. */
export function sendsAtCheckout(
  start: Pick<CheckoutStart, 'owner' | 'by' | 'spaceName' | 'unitAmount' | 'takesOver'>,
  now: number,
) {
  const anchor = start.takesOver?.firstChargeAt;
  const firstCharge = anchor ? Math.ceil(anchor / 1000) : undefined;
  const metadata = {
    owner: start.owner,
    by: start.by,
    // Whose card it is (subscription.md "Whose card pays"). A subscription without it is from before that was kept.
    payer: start.by,
    // Since when: whoever is in the space now and leaves before they press Pay has left it too.
    paying_since: now,
    // Our page said, by the button, what the space's other admins may do about it.
    told_admins: 1,
    unit_amount: start.unitAmount,
    takes_over: start.takesOver?.subscription,
    first_charge_at: firstCharge,
  };
  return {
    metadata,
    description: `Pro: ${start.spaceName}`,
    // Taking over from someone's paid month: nothing is charged for what is left of it.
    ...(firstCharge
      ? { billing_cycle_anchor: firstCharge, proration_behavior: 'none' as const }
      : {}),
  };
}

/** The fields of a new Checkout Session. Pure, for the tests to read. */
function checkoutFields(
  config: StripeConfig,
  start: CheckoutStart,
  customer: string | null,
  now: number,
) {
  const subscription = sendsAtCheckout(start, now);
  return {
    mode: 'subscription',
    line_items: [{ price: config.price, quantity: start.seats }],
    currency: start.currency.toLowerCase(),
    // Stripe is the merchant of record: it works out and files the tax, which every price includes.
    managed_payments: { enabled: true },
    customer: customer ?? undefined,
    // A first checkout fills in the email of whoever starts it; a customer they have already has its own.
    customer_email: customer ? undefined : (start.email ?? undefined),
    client_reference_id: start.owner,
    success_url: start.returnTo,
    cancel_url: cancelUrl(start.returnTo),
    expires_at: Math.floor((now + STRIPE_CHECKOUT_TTL_MS) / 1000),
    metadata: subscription.metadata,
    subscription_data: subscription,
  };
}

/** Expires a checkout, and answers whether it was open: false for one Stripe expired already, or paid. */
export async function expireCheckout(call: StripeCall, session: string): Promise<boolean> {
  try {
    await call('POST', `/checkout/sessions/${encodeURIComponent(session)}/expire`);
    return true;
  } catch (error) {
    if (!(error instanceof StripeError) || error.status >= 500) throw error;
    return false;
  }
}

/**
 * The checkout an owner had open, expired so it can't be paid as well as the new one. Answers whether it was paid
 * already: then its subscription is written now, and no new checkout is made.
 */
async function closeOpenCheckout(
  db: D1Database,
  config: StripeConfig,
  call: StripeCall,
  session: string,
  now: number,
): Promise<boolean> {
  if (await expireCheckout(call, session)) return false;
  // Not open any more: expired by Stripe, or paid.
  const read = await call<StripeCheckoutSession & { status?: string }>(
    'GET',
    `/checkout/sessions/${encodeURIComponent(session)}`,
  );
  if (read.status !== 'complete' || !read.subscription) return false;
  await syncSubscription(db, config, call, read.subscription, now);
  return true;
}

// How often a checkout is started again because another was started under it.
const CHECKOUT_TRIES = 3;

export function stripeProvider(
  db: D1Database,
  config: StripeConfig,
  call: StripeCall,
): BillingProvider {
  return {
    name: STRIPE,
    async startCheckout(start, now) {
      for (let tries = 0; tries < CHECKOUT_TRIES; tries++) {
        const held = await readStripeCustomer(db, start.owner);
        if (held?.open_checkout && (held.open_checkout_expires ?? 0) > now) {
          const paid = await closeOpenCheckout(db, config, call, held.open_checkout, now);
          if (paid) return 'already_subscribed';
        }
        // Their own customer or a new one, never the last payer's: a customer's card and invoices are its person's.
        // A My Work's is its owner's, but for one put back after another admin's card paid for it.
        const mine =
          start.owner.startsWith('p:') &&
          held?.customer &&
          !(await isAnothers(db, start.owner, held.customer, start.by));
        const customer = mine ? held.customer : await customerOfPayer(db, start.owner, start.by);
        const session = await call<StripeCheckoutSession>(
          'POST',
          '/checkout/sessions',
          checkoutFields(config, start, customer, now),
        );
        if (!session.url) throw new Error('Stripe made a checkout without a link');
        const kept = await rememberOpenCheckout(
          db,
          start.owner,
          {
            session: session.id,
            by: start.by,
            expires: now + STRIPE_CHECKOUT_TTL_MS,
            before: held?.open_checkout ?? null,
          },
          now,
        );
        if (kept) return { url: session.url };
        // Another was started at the same moment: this one can't be paid as well, and that one is expired next.
        await expireCheckout(call, session.id);
      }
      return 'billing_unavailable';
    },
    async openPortal(open) {
      const customer = open.customer ?? (await readStripeCustomer(db, open.owner))?.customer;
      // A subscriber's customer is kept by the webhook that made them one: none means Stripe has not been heard from.
      if (!customer) return 'billing_unavailable';
      const session = await call<{ url: string }>('POST', '/billing_portal/sessions', {
        customer,
        return_url: open.returnTo,
        configuration: config.portalConfiguration ?? undefined,
      });
      return { url: session.url };
    },
    async cancel(row, now) {
      const id = row.provider_ref!;
      try {
        await call('POST', `/subscriptions/${encodeURIComponent(id)}`, {
          cancel_at_period_end: true,
        });
      } catch (error) {
        // Over at Stripe already, which the row is about to say: anything else is a failure.
        if (!(error instanceof StripeError) || (error.status !== 404 && error.status !== 400))
          throw error;
      }
      const synced = await syncSubscription(db, config, call, id, now);
      const state = typeof synced === 'string' ? null : synced.row.state;
      if (state === 'active' || state === 'past_due') throw new Error('Stripe did not cancel it');
      return state === 'cancelling' ? 'cancelled' : 'not_subscribed';
    },
  };
}

/**
 * Sets a space's Stripe subscription to `seats` (subscription.md "Stripe": seats follow its joined members), charged
 * for the rest of the month on the next invoice, and answers whether Stripe took it. One set to end keeps the seats it
 * was paid for, since nothing more is billed for it; and before the first charge of one that took over a paid month,
 * seats change for nothing. The row is written from what Stripe then holds.
 */
export async function setStripeSeats(
  db: D1Database,
  config: StripeConfig,
  call: StripeCall,
  subscriptionId: string,
  seats: number,
  now: number,
): Promise<boolean> {
  const path = `/subscriptions/${encodeURIComponent(subscriptionId)}`;
  const sub = await call<StripeSubscription>('GET', path);
  const item = sub.items?.data?.[0];
  if (!item || !isPayerScope(sub.metadata?.owner)) return false;
  if (sub.cancel_at_period_end || sub.cancel_at !== null) return false;
  if (item.quantity !== seats) {
    const unbilled = Number(sub.metadata.first_charge_at ?? 0) * 1000 > now;
    await call('POST', path, {
      items: [{ id: item.id, quantity: seats }],
      proration_behavior: unbilled ? 'none' : 'create_prorations',
    });
  }
  await syncSubscription(db, config, call, subscriptionId, now);
  return true;
}

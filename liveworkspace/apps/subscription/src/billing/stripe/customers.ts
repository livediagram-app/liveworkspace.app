// `stripe_customers` (migrations/0001_subscription.sql): each owner's first Stripe customer, and the one checkout an owner
// may have open (subscription.md "Stripe", "Checkout"). Who pays as which customer is `subscription_payers`
// (src/payers/store.ts): this one is read only for a My Work's not converted yet, always its owner's, and for a subscription from before that.

import type { PayerScope } from '@liveworkspace/subscription';
import { heldSql } from '../../spaces';

type StripeCustomerRow = {
  owner: PayerScope;
  customer: string | null;
  open_checkout: string | null;
  open_checkout_expires: number | null;
  open_checkout_by: string | null;
};

export function readStripeCustomer(
  db: D1Database,
  owner: PayerScope,
): Promise<StripeCustomerRow | null> {
  return db
    .prepare(
      `SELECT owner, customer, open_checkout, open_checkout_expires, open_checkout_by FROM stripe_customers
       WHERE owner = ${heldSql('?1')}`,
    )
    .bind(owner)
    .first<StripeCustomerRow>();
}

/** The statement that keeps an owner's customer. A customer once kept is never replaced by another. */
export function rememberCustomer(
  db: D1Database,
  owner: PayerScope,
  customer: string,
  now: number,
): D1PreparedStatement {
  return db
    .prepare(
      `INSERT INTO stripe_customers (owner, customer, updated_at) VALUES (${heldSql('?1')}, ?2, ?3)
       ON CONFLICT (owner) DO UPDATE SET customer = COALESCE(stripe_customers.customer, excluded.customer),
         updated_at = excluded.updated_at`,
    )
    .bind(owner, customer, now);
}

/** Keeps the checkout now open for an owner, in place of `before`, the one read as open. False when another was started
 *  meanwhile: that one stands, and this one is the caller's to close. */
export async function rememberOpenCheckout(
  db: D1Database,
  owner: PayerScope,
  {
    session,
    by,
    expires,
    before,
  }: { session: string; by: string; expires: number; before: string | null },
  now: number,
): Promise<boolean> {
  const kept = await db
    .prepare(
      `INSERT INTO stripe_customers (owner, open_checkout, open_checkout_expires, open_checkout_by, updated_at)
       VALUES (${heldSql('?1')}, ?2, ?3, ?4, ?5)
       ON CONFLICT (owner) DO UPDATE SET open_checkout = excluded.open_checkout,
         open_checkout_expires = excluded.open_checkout_expires, open_checkout_by = excluded.open_checkout_by,
         updated_at = excluded.updated_at
       WHERE stripe_customers.open_checkout IS ?6`,
    )
    .bind(owner, session, expires, by, now, before)
    .run();
  return kept.meta.changes === 1;
}

/** The statement that forgets an owner's open checkout, once it is paid. */
export function clearOpenCheckout(
  db: D1Database,
  owner: PayerScope,
  now: number,
): D1PreparedStatement {
  return db
    .prepare(
      `UPDATE stripe_customers SET open_checkout = NULL, open_checkout_expires = NULL, open_checkout_by = NULL,
         updated_at = ?2 WHERE owner = ${heldSql('?1')}`,
    )
    .bind(owner, now);
}

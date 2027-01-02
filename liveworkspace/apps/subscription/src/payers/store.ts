// `subscription_payers` (migrations/0004_payers.sql): whose card pays for each subscription, and what became of it once
// they left (subscription.md "Whose card pays").

import type { OrganisationScope, PayerScope } from '@liveworkspace/subscription';
import { heldSql, namedSql } from '../spaces';
import type { SubscriptionRow } from '../subscriptions/state';

/** Why a subscription from before payers were kept has none (./work-out.ts). */
export type UnknownWhy = 'card_changed' | 'left_unconfirmed' | 'nobody_named';

export type PayerRow = {
  subscription: string;
  owner: PayerScope;
  provider: string;
  account: string | null;
  unknown_why: UnknownWhy | null;
  customer: string | null;
  paying_since: number | null;
  checked_at: number;
  held_at: number | null;
  left_at: number | null;
  stopped_at: number | null;
  pro_until: number | null;
  replaced_at: number | null;
  over_at: number | null;
  handed_to: string | null;
  told_payer_at: number | null;
  told_admins_at: number | null;
  reminded_at: number | null;
  /** From when their space's other admins may cancel it or pay instead: once they have been told. */
  admins_from: number | null;
  admins_asked_at: number;
  /** The other admin who cancelled it, until whoever pays is told (./notices.ts `tellAboutCancel`). */
  cancelled_by: string | null;
  cancelled_at: number | null;
  created_at: number;
  updated_at: number;
};

export function readPayer(db: D1Database, subscription: string): Promise<PayerRow | null> {
  return db
    .prepare('SELECT * FROM subscription_payers WHERE subscription = ?')
    .bind(subscription)
    .first<PayerRow>();
}

/** The payer of the subscription an owner's row holds, or null for one never looked for. */
export async function payerOf(
  db: D1Database,
  row: SubscriptionRow | null,
): Promise<PayerRow | null> {
  return row?.provider_ref ? readPayer(db, row.provider_ref) : null;
}

/** The statement that reads the payers of several scopes a request names, for a page's batch. */
export function payersOfStatement(
  db: D1Database,
  owners: readonly PayerScope[],
): D1PreparedStatement {
  return db
    .prepare(
      `SELECT * FROM subscription_payers
       WHERE owner IN (SELECT ${namedSql('value')} FROM json_each(?)) AND replaced_at IS NULL`,
    )
    .bind(JSON.stringify(owners));
}

// A payer is only written for the subscription its owner's row holds: a sync that lost its write to another writes none.
const HELD = `EXISTS (SELECT 1 FROM subscriptions WHERE owner = ${heldSql('?2')} AND provider_ref = ?1 AND provider = ?3)`;

/** The statement that keeps who pays, for the batch that writes the row, after it. Someone once known is never replaced:
 *  a subscription has one payer for as long as it runs. */
export function notePayerStatement(
  db: D1Database,
  payer: {
    subscription: string;
    owner: PayerScope;
    provider: string;
    account: string | null;
    why?: UnknownWhy | null;
    customer: string | null;
    /** When `account`'s payment began, or null when that isn't known: never when it is written down here. */
    since: number | null;
    /** Whether the page they paid from said what the other admins may do. */
    told?: boolean;
  },
  now: number,
): D1PreparedStatement {
  return db
    .prepare(
      `INSERT INTO subscription_payers
         (subscription, owner, provider, account, unknown_why, customer, paying_since, checked_at, created_at, updated_at, admins_from)
       SELECT ?1, ${heldSql('?2')}, ?3, ?4, ?5, ?6, ?8, ?7, ?7, ?7, ?9 WHERE ${HELD}
       ON CONFLICT (subscription) DO UPDATE SET
         account = COALESCE(subscription_payers.account, excluded.account),
         unknown_why = CASE WHEN COALESCE(subscription_payers.account, excluded.account) IS NULL
           THEN excluded.unknown_why END,
         customer = COALESCE(excluded.customer, subscription_payers.customer),
         paying_since = CASE WHEN COALESCE(subscription_payers.account, excluded.account) IS excluded.account
           THEN COALESCE(subscription_payers.paying_since, excluded.paying_since)
           ELSE subscription_payers.paying_since END,
         checked_at = CASE WHEN subscription_payers.account IS NULL THEN excluded.checked_at
           ELSE subscription_payers.checked_at END,
         admins_from = COALESCE(subscription_payers.admins_from, excluded.admins_from),
         updated_at = excluded.updated_at`,
    )
    .bind(
      payer.subscription,
      payer.owner,
      payer.provider,
      payer.account,
      payer.why ?? null,
      payer.customer,
      now,
      payer.since,
      payer.told ? now : null,
    );
}

/** The statement that puts away the subscription `held` once `by` has taken its place in the owner's row, for the same
 *  batch, after it. Due at once in the sweep, which makes sure that it takes no more. `over`: nothing of it is left at a provider (the mock's). */
export function replacedStatement(
  db: D1Database,
  held: SubscriptionRow,
  by: { subscription: string; provider: string },
  now: number,
  over = false,
): D1PreparedStatement {
  return db
    .prepare(
      `INSERT INTO subscription_payers
         (subscription, owner, provider, replaced_at, over_at, checked_at, created_at, updated_at)
       SELECT ?4, ${heldSql('?2')}, ?5, ?6, ?7, 0, ?6, ?6 WHERE ${HELD}
       ON CONFLICT (subscription) DO UPDATE SET replaced_at = excluded.replaced_at, checked_at = 0,
         over_at = COALESCE(excluded.over_at, subscription_payers.over_at), updated_at = excluded.updated_at`,
    )
    .bind(
      by.subscription,
      held.owner,
      by.provider,
      held.provider_ref,
      held.provider,
      now,
      over ? now : null,
    );
}

/** Marks a payer as having left. False when they were marked already. */
export async function markLeft(
  db: D1Database,
  subscription: string,
  now: number,
): Promise<boolean> {
  const marked = await db
    .prepare(
      `UPDATE subscription_payers SET left_at = ?2, held_at = NULL, checked_at = 0, updated_at = ?2
       WHERE subscription = ?1 AND left_at IS NULL`,
    )
    .bind(subscription, now)
    .run();
  return marked.meta.changes === 1;
}

/** Notes that the provider was looked at now, and what it showed: that nothing more can be taken, that it is over. */
export async function noteChecked(
  db: D1Database,
  subscription: string,
  found: { stopped: boolean; over: boolean },
  now: number,
): Promise<void> {
  await db
    .prepare(
      `UPDATE subscription_payers SET checked_at = ?2, updated_at = ?2,
         stopped_at = CASE WHEN ?3 THEN COALESCE(stopped_at, ?2) ELSE stopped_at END,
         over_at = CASE WHEN ?4 THEN COALESCE(over_at, ?2) ELSE over_at END
       WHERE subscription = ?1`,
    )
    .bind(subscription, now, found.stopped ? 1 : 0, found.over ? 1 : 0)
    .run();
}

/** Notes who is about to cancel what somebody else pays for, so that person is told of it. Not for a request from before the
 *  last was told of: that is the same cancel. */
export async function noteCancelledBy(
  db: D1Database,
  subscription: string,
  account: string,
  now: number,
): Promise<void> {
  await db
    .prepare(
      `UPDATE subscription_payers SET cancelled_by = ?2, cancelled_at = ?3
       WHERE subscription = ?1 AND (cancelled_at IS NULL OR cancelled_at < ?3)`,
    )
    .bind(subscription, account, now)
    .run();
}

/** Keeps how long Pro lasts for one about to be cancelled at once: before it is, so its webhook finds it. */
export async function keepProUntil(
  db: D1Database,
  subscription: string,
  until: number,
): Promise<void> {
  await db
    .prepare(
      'UPDATE subscription_payers SET pro_until = COALESCE(pro_until, ?2) WHERE subscription = ?1',
    )
    .bind(subscription, until)
    .run();
}

/** The statements that note which of its spaces an organisation takes on next (`waiting`), and no others. */
export function handedToStatements(
  db: D1Database,
  organisation: OrganisationScope,
  waiting: readonly PayerScope[],
): D1PreparedStatement[] {
  const list = JSON.stringify(waiting);
  return [
    db
      .prepare(
        `UPDATE subscription_payers SET handed_to = ?1
         WHERE owner IN (SELECT value FROM json_each(?2)) AND replaced_at IS NULL`,
      )
      .bind(organisation, list),
    db
      .prepare(
        `UPDATE subscription_payers SET handed_to = NULL
         WHERE handed_to = ?1 AND owner NOT IN (SELECT value FROM json_each(?2))`,
      )
      .bind(organisation, list),
  ];
}

/** Whether a customer of `owner`'s is somebody's other than `account`: a card and its invoices are its person's alone. */
export async function isAnothers(
  db: D1Database,
  owner: PayerScope,
  customer: string,
  account: string,
): Promise<boolean> {
  const theirs = await db
    .prepare(
      `SELECT 1 AS found FROM subscription_payers
       WHERE owner = ${heldSql('?1')} AND customer = ?2 AND account != ?3 LIMIT 1`,
    )
    .bind(owner, customer, account)
    .first();
  return theirs !== null;
}

/** The Stripe customer `account` paid for `owner` as before, so their invoices stay together; null for their first. */
export async function customerOfPayer(
  db: D1Database,
  owner: PayerScope,
  account: string,
): Promise<string | null> {
  const held = await db
    .prepare(
      `SELECT customer FROM subscription_payers
       WHERE owner = ${heldSql('?1')} AND account = ?2 AND customer IS NOT NULL ORDER BY created_at DESC LIMIT 1`,
    )
    .bind(owner, account)
    .first<{ customer: string }>();
  return held?.customer ?? null;
}

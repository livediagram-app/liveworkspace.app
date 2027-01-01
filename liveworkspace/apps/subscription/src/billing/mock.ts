// The mock billing provider (subscription.md "Billing"): it keeps everything in this Worker's database and takes no
// card. Its checkout and portal are pages of the site (`/subscription/checkout`, `/subscription/billing`), which
// read and act on a session here by its id. The id is the secret, as a hosted checkout's link is.

import type { Currency, PayerScope, PaidTier } from '@liveworkspace/subscription';
import { MOCK_CHECKOUT_TTL_MS, MOCK_PORTAL_TTL_MS } from '../config';
import { siteOrigin, type Env } from '../env';
import { canLeaveSql, heldSql } from '../spaces';
import { applyChange } from '../subscriptions/store';
import type { BillingProvider } from './provider';
import type { PayerAsked } from '@liveworkspace/auth-client';

export const MOCK = 'mock';

export type MockCheckoutRow = {
  id: string;
  owner: PayerScope;
  owner_name: string;
  tier: PaidTier;
  seats: number;
  currency: Currency;
  unit_amount: number;
  return_to: string;
  created_by: string;
  created_at: number;
  expires_at: number;
};

export type MockPortalRow = {
  id: string;
  owner: PayerScope;
  owner_name: string;
  return_to: string;
  created_by: string;
  created_at: number;
  expires_at: number;
};

/** 32 random bytes as base64url: 43 characters nobody can guess. */
export function sessionId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '');
}

const SESSION_ID = /^[A-Za-z0-9_-]{43}$/;

export function isSessionId(value: string): boolean {
  return SESSION_ID.test(value);
}

/** A checkout, expired or not: one that is stays until the sweep drops it. */
export function readMockCheckout(db: D1Database, id: string): Promise<MockCheckoutRow | null> {
  return db
    .prepare('SELECT * FROM mock_checkout_sessions WHERE id = ?')
    .bind(id)
    .first<MockCheckoutRow>();
}

/** The checkouts these people have open for spaces, and since when, as accounts is asked about them. */
export const openMockCheckoutsBy = (
  db: D1Database,
  people: readonly string[],
  now: number,
  limit: number,
) =>
  db
    .prepare(
      `SELECT id AS session, owner, created_by AS account, created_at AS since FROM mock_checkout_sessions
       WHERE created_by IN (SELECT value FROM json_each(?)) AND expires_at > ?
         AND ${canLeaveSql('owner', 'created_by')} LIMIT ?`,
    )
    .bind(JSON.stringify(people), now, limit)
    .all<PayerAsked & { session: string }>();

/** The statement that expires one checkout, or whatever an owner has open, as Stripe's are. */
export function closeMockCheckouts(
  db: D1Database,
  which: { session: string } | { owner: PayerScope },
  now: number,
): D1PreparedStatement {
  const [match, value] =
    'session' in which ? ['id = ?2', which.session] : [`owner = ${heldSql('?2')}`, which.owner];
  return db
    .prepare(`UPDATE mock_checkout_sessions SET expires_at = ?1 WHERE ${match} AND expires_at > ?1`)
    .bind(now, value);
}

/** The statement that ends a checkout, for a batch or on its own. */
export function endMockCheckout(db: D1Database, id: string): D1PreparedStatement {
  return db.prepare('DELETE FROM mock_checkout_sessions WHERE id = ?').bind(id);
}

/** A portal session that has not expired, or null. */
export function readMockPortal(
  db: D1Database,
  id: string,
  now: number,
): Promise<MockPortalRow | null> {
  return db
    .prepare('SELECT * FROM mock_portal_sessions WHERE id = ? AND expires_at > ?')
    .bind(id, now)
    .first<MockPortalRow>();
}

export function mockProvider(env: Env): BillingProvider {
  const db = env.SUBSCRIPTION_DB;
  const site = siteOrigin(env);
  return {
    name: MOCK,
    async startCheckout(start, now) {
      const id = sessionId();
      const opened = db
        .prepare(
          `INSERT INTO mock_checkout_sessions
             (id, owner, owner_name, tier, seats, currency, unit_amount, return_to, created_by, created_at, expires_at)
           VALUES (?1, ${heldSql('?2')}, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)`,
        )
        .bind(
          id,
          start.owner,
          start.ownerName,
          'pro',
          start.seats,
          start.currency,
          start.unitAmount,
          start.returnTo,
          start.by,
          now,
          now + MOCK_CHECKOUT_TTL_MS,
        );
      // One open for an owner at a time, as at Stripe: the last is closed as this one opens.
      await db.batch([closeMockCheckouts(db, { owner: start.owner }, now), opened]);
      return { url: `${site}/subscription/checkout?session=${id}` };
    },
    async openPortal(open, now) {
      const id = sessionId();
      await db
        .prepare(
          `INSERT INTO mock_portal_sessions (id, owner, owner_name, return_to, created_by, created_at, expires_at)
           VALUES (?1, ${heldSql('?2')}, ?3, ?4, ?5, ?6, ?7)`,
        )
        .bind(id, open.owner, open.ownerName, open.returnTo, open.by, now, now + MOCK_PORTAL_TTL_MS)
        .run();
      return { url: `${site}/subscription/billing?session=${id}` };
    },
    async cancel(row, now) {
      const done = await applyChange(db, row.owner, { kind: 'cancel' }, now);
      return typeof done === 'string' ? 'not_subscribed' : 'cancelled';
    },
  };
}

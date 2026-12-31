// The `subscriptions` table: one row per owner that has ever subscribed. Every read here is by the primary key, and every
// owner taken is one written down earlier, in either form of its space (src/spaces.ts `heldSql`), but where it says not.

import type { OrganisationScope, PayerScope } from '@liveworkspace/subscription';
import { heldSql, namedSql } from '../spaces';
import { changed, isLive, type SubscriptionChange, type SubscriptionRow } from './state';

export const SUBSCRIPTION_COLUMNS = [
  'owner',
  'tier',
  'state',
  'seats',
  'currency',
  'unit_amount',
  'period_start',
  'period_end',
  'anchor_day',
  'grace_end',
  'cancel_at_period_end',
  'provider',
  'provider_ref',
  'subscribed_by',
  'seats_checked_at',
  'ended_at',
  'ended_seen',
  'created_at',
  'updated_at',
] as const satisfies (keyof SubscriptionRow)[];
const COLUMNS = SUBSCRIPTION_COLUMNS.join(', ');

/** An owner's row, or null when it has never subscribed. One indexed read. */
export function readSubscription(
  db: D1Database,
  owner: PayerScope,
): Promise<SubscriptionRow | null> {
  return db
    .prepare(`SELECT ${COLUMNS} FROM subscriptions WHERE owner = ${heldSql('?1')}`)
    .bind(owner)
    .first<SubscriptionRow>();
}

/** The row of a scope a request names, with the owner it is under: both from one statement, so a space converted at that
 *  moment is never read as Free. */
export async function readNamed<S extends PayerScope>(
  db: D1Database,
  named: S,
): Promise<{ owner: S; row: SubscriptionRow | null }> {
  const read = await db
    .prepare(
      `SELECT n.owner AS under, s.* FROM (SELECT ${namedSql('?1')} AS owner) n
       LEFT JOIN subscriptions s ON s.owner = n.owner`,
    )
    .bind(named)
    .first<SubscriptionRow & { under: S }>();
  const { under, ...row } = read!;
  return { owner: under, row: row.owner === null ? null : row };
}

/** The statement that reads several owners' rows, for a batch. At most 90 owners: D1 binds no more than 100. */
export function subscriptionsOf(
  db: D1Database,
  owners: readonly PayerScope[],
): D1PreparedStatement {
  const marks = owners.map(() => '?').join(', ');
  return db
    .prepare(`SELECT ${COLUMNS} FROM subscriptions WHERE owner IN (${marks})`)
    .bind(...owners);
}

// What an owner's row is known by, for a write that must land only on the row it was worked out from.
const KNOWN_BY = [
  'updated_at',
  'state',
  'seats',
  'period_end',
  'cancel_at_period_end',
  'provider_ref',
  'ended_seen',
] as const;

/** The statement that writes a new subscription over whatever the owner had (a first one, or one after an earlier
 *  one ended), for a batch or on its own. Given `over`, what the owner's row was when it was read (null for none), it
 *  writes nothing if the row is any other by now. */
export function writeSubscriptionStatement(
  db: D1Database,
  row: SubscriptionRow,
  over?: SubscriptionRow | null,
): D1PreparedStatement {
  const values = SUBSCRIPTION_COLUMNS.map((column) => row[column]);
  const owner = heldSql('?1');
  const known = KNOWN_BY.map((column, at) => `${column} IS ?${values.length + 1 + at}`);
  const guard =
    over === undefined
      ? '1'
      : over === null
        ? `NOT EXISTS (SELECT 1 FROM subscriptions WHERE owner = ${owner})`
        : `EXISTS (SELECT 1 FROM subscriptions WHERE owner = ${owner} AND ${known.join(' AND ')})`;
  return db
    .prepare(
      `INSERT INTO subscriptions (${COLUMNS})
       SELECT ${owner}, ${values
         .slice(1)
         .map((_, at) => `?${at + 2}`)
         .join(', ')} WHERE ${guard}
       ON CONFLICT (owner) DO UPDATE SET
         tier = excluded.tier, state = excluded.state, seats = excluded.seats, currency = excluded.currency,
         unit_amount = excluded.unit_amount, period_start = excluded.period_start, period_end = excluded.period_end,
         anchor_day = excluded.anchor_day, grace_end = excluded.grace_end, cancel_at_period_end = excluded.cancel_at_period_end,
         provider = excluded.provider, provider_ref = excluded.provider_ref, subscribed_by = excluded.subscribed_by,
         seats_checked_at = excluded.seats_checked_at, ended_at = excluded.ended_at,
         ended_seen = excluded.ended_seen, updated_at = excluded.updated_at`,
    )
    .bind(...values, ...(over ? KNOWN_BY.map((column) => over[column]) : []));
}

/** The provider of a covered team's row, which mirrors its organisation's (src/organisations.ts). */
export const ORGANISATION_PROVIDER = 'organisation';

/** The statement that ends at once every row an organisation keeps for a team not in `keep`. */
export function endMirrorsStatement(
  db: D1Database,
  owner: OrganisationScope,
  keep: readonly PayerScope[],
  now: number,
): D1PreparedStatement {
  return db
    .prepare(
      `UPDATE subscriptions SET state = 'ended', ended_at = ?1, updated_at = ?1
       WHERE provider = 'organisation' AND provider_ref = ?2 AND state != 'ended'
         AND owner NOT IN (SELECT value FROM json_each(?3))`,
    )
    .bind(now, owner, JSON.stringify(keep));
}

/** Why a change was not made: the owner has no subscription, or its state does not allow the change. */
type ChangeRefusal = 'not_subscribed' | 'invalid_state';

/**
 * Applies a provider's report to an owner's subscription and answers the row as it now is. The write only lands on
 * the row the change was worked out from (same state and period), so two reports at once can't both apply.
 */
export async function applyChange(
  db: D1Database,
  owner: PayerScope,
  change: SubscriptionChange,
  now: number,
): Promise<SubscriptionRow | ChangeRefusal> {
  const row = await readSubscription(db, owner);
  if (!row) return 'not_subscribed';
  const patch = changed(row, change, now);
  if (!patch) return 'invalid_state';
  // A change lands on a live row, or ends it now: either way nothing has been dismissed about how it stands.
  const next: SubscriptionRow = { ...row, ...patch, ended_seen: 0, updated_at: now };
  const written = await db
    .prepare(
      `UPDATE subscriptions SET state = ?, seats = ?, period_start = ?, period_end = ?, grace_end = ?,
         cancel_at_period_end = ?, seats_checked_at = ?, ended_at = ?, ended_seen = 0, updated_at = ?
       WHERE owner = ? AND state = ? AND period_end = ? AND updated_at = ?`,
    )
    .bind(
      next.state,
      next.seats,
      next.period_start,
      next.period_end,
      next.grace_end,
      next.cancel_at_period_end,
      next.seats_checked_at,
      next.ended_at,
      next.updated_at,
      row.owner,
      row.state,
      row.period_end,
      row.updated_at,
    )
    .run();
  return written.meta.changes === 1 ? next : 'invalid_state';
}

/**
 * The owner has read "You're Back on Free" (subscription.md): the ending their row holds is not said again, in any
 * browser. Nothing is written for an owner with no row or one that is live, so a paid tier's next ending is said.
 */
export async function dismissEnded(db: D1Database, owner: PayerScope, now: number): Promise<void> {
  const row = await readSubscription(db, owner);
  if (!row || isLive(row, now) || row.ended_seen === 1) return;
  await db
    .prepare(
      'UPDATE subscriptions SET ended_seen = 1 WHERE owner = ? AND state = ? AND period_end = ?',
    )
    .bind(row.owner, row.state, row.period_end)
    .run();
}

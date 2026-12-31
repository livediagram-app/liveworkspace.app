// A My Work becomes an ordinary space (003-accounts/own-space.md): everything this service keeps under `p:<x>` is kept
// under `t:my_<x>` from then on, in one batch. So no spend, limit or page ever finds it between the two, and nobody is
// charged again: the subscription is the same one, only its row's owner changes.
//
// It may be run again, by two at once too. The second finds nothing under the old name, and what was kept to put it back
// is only ever written the first time.

import { liveUntilSql } from '../meters/limits';
import { COUNTED, KEPT, runSteps, statementsFor, type KeptTable, type Step } from './rows';

const FIRST_TIME = `NOT EXISTS (SELECT 1 FROM own_spaces WHERE person_id = ?3 AND converted_at IS NOT NULL)`;

const keep = (table: KeptTable) => {
  const { id, columns } = KEPT[table];
  return `INSERT OR IGNORE INTO own_space_undo (person_id, tbl, owner, id, was)
    SELECT ?3, '${table}', owner, ${id}, json_object(${columns.map((c) => `'${c}', ${c}`).join(', ')})
    FROM ${table} WHERE owner IN (?1, ?2) AND ${FIRST_TIME}`;
};

// Two rows for one space is not a state this service makes, but it must never cost anyone what they paid for. The one
// kept is live, else a card pays for it, else it lasts longest, else it is the My Work's.
const rank = (s: string) => `${liveUntilSql(s)} > ?4, ${s}.provider = 'stripe', ${liveUntilSql(s)}`;
const BOTH = 'FROM subscriptions p, subscriptions t WHERE p.owner = ?1 AND t.owner = ?2';
const OLD_KEPT = `COALESCE((SELECT (${rank('p')}) >= (${rank('t')}) ${BOTH}), 1)`;

/** The other of the two, where it is paid for as well: it takes no new month (src/payers/leaving.ts stops it, next
 *  sweep), as with any subscription another has taken the place of. */
const STOP_THE_OTHER = `INSERT INTO subscription_payers
    (subscription, owner, provider, replaced_at, over_at, checked_at, created_at, updated_at)
  SELECT s.provider_ref, ?2, s.provider, ?4, CASE WHEN s.provider = 'stripe' THEN NULL ELSE ?4 END, 0, ?4, ?4
  FROM subscriptions s
  WHERE s.owner = CASE WHEN ${OLD_KEPT} THEN ?2 ELSE ?1 END AND ${liveUntilSql('s')} > ?4
    AND s.provider IN ('stripe', 'mock') AND s.provider_ref IS NOT NULL
    AND EXISTS (SELECT 1 ${BOTH} AND p.provider_ref IS NOT t.provider_ref)
  ON CONFLICT (subscription) DO UPDATE SET replaced_at = excluded.replaced_at, checked_at = 0,
    over_at = COALESCE(subscription_payers.over_at, excluded.over_at), updated_at = excluded.updated_at`;

/**
 * Whose card pays for a My Work is its owner's, which until now went without saying. In an ordinary space it must be
 * written down, or any admin could open the billing page: at once, since the sweep that works payers out may not have
 * come to this one. They have paid since the subscription began, and were in the space all along.
 */
const NAME_ITS_PAYER = `INSERT INTO subscription_payers
    (subscription, owner, provider, account, customer, paying_since, checked_at, created_at, updated_at)
  SELECT s.provider_ref, ?1, s.provider, ?3, c.customer, s.created_at, 0, ?4, ?4
  FROM subscriptions s LEFT JOIN stripe_customers c ON c.owner = s.owner
  WHERE s.owner = ?1 AND s.state != 'ended' AND s.provider IN ('stripe', 'mock') AND s.provider_ref IS NOT NULL
  ON CONFLICT (subscription) DO UPDATE SET
    paying_since = COALESCE(subscription_payers.paying_since,
      CASE WHEN COALESCE(subscription_payers.account, excluded.account) = excluded.account
        THEN excluded.paying_since END),
    account = COALESCE(subscription_payers.account, excluded.account), unknown_why = NULL,
    customer = COALESCE(subscription_payers.customer, excluded.customer), updated_at = excluded.updated_at
  WHERE subscription_payers.account IS NULL OR subscription_payers.paying_since IS NULL
    OR (subscription_payers.customer IS NULL AND excluded.customer IS NOT NULL)`;

const checkout = (column: string) =>
  `${column} = CASE WHEN excluded.open_checkout IS NULL THEN stripe_customers.${column} ELSE excluded.${column} END`;
const MOVE_CUSTOMER = `INSERT INTO stripe_customers
    (owner, customer, open_checkout, open_checkout_expires, open_checkout_by, updated_at)
  SELECT ?2, customer, open_checkout, open_checkout_expires, open_checkout_by, updated_at
  FROM stripe_customers WHERE owner = ?1
  ON CONFLICT (owner) DO UPDATE SET
    customer = CASE WHEN ${OLD_KEPT}
      THEN COALESCE(excluded.customer, stripe_customers.customer)
      ELSE COALESCE(stripe_customers.customer, excluded.customer) END,
    ${['open_checkout', 'open_checkout_expires', 'open_checkout_by'].map(checkout).join(', ')},
    updated_at = MAX(stripe_customers.updated_at, excluded.updated_at)`;

const addUp = (
  table: string,
  part: string,
) => `INSERT INTO ${table} (owner, meter, ${part}, used, updated_at)
  SELECT ?2, meter, ${part}, used, updated_at FROM ${table} WHERE owner = ?1
  ON CONFLICT (owner, meter, ${part}) DO UPDATE SET used = used + excluded.used,
    updated_at = MAX(updated_at, excluded.updated_at)`;

/** Moves everything under `p:<personId>` to `t:my_<personId>`, and sets which space is their own. Answers how many rows
 *  moved, by kind: none for one done before. */
export async function convertOwnSpace(
  db: D1Database,
  personId: string,
  ownSpaceId: string,
  now: number,
): Promise<Record<string, number>> {
  const sql = statementsFor(db, personId, now, ownSpaceId);
  const gone = (table: string) => sql(`DELETE FROM ${table} WHERE owner = ?1`);
  const steps: Step[] = [
    ...(Object.keys(KEPT) as KeptTable[]).map((table) => sql(keep(table))),
    sql(NAME_ITS_PAYER),
    { counted: 'stopped', statement: sql(STOP_THE_OTHER) },
    { counted: 'customers', statement: sql(MOVE_CUSTOMER) },
    gone('stripe_customers'),
    // Someone who subscribed before keeps the day they first did.
    sql(`UPDATE subscriptions SET created_at = (SELECT MIN(p.created_at, t.created_at) ${BOTH})
      WHERE owner IN (?1, ?2) AND EXISTS (SELECT 1 ${BOTH})`),
    sql(`DELETE FROM subscriptions WHERE owner = CASE WHEN ${OLD_KEPT} THEN ?2 ELSE ?1 END
      AND EXISTS (SELECT 1 FROM subscriptions WHERE owner = ?1)`),
    {
      counted: 'subscriptions',
      statement: sql('UPDATE subscriptions SET owner = ?2 WHERE owner = ?1'),
    },
    {
      counted: 'payers',
      statement: sql('UPDATE subscription_payers SET owner = ?2 WHERE owner = ?1'),
    },
    ...COUNTED.flatMap(([table, part]): Step[] => [
      { counted: table, statement: sql(addUp(table, part)) },
      gone(table),
    ]),
    {
      counted: 'gauge_entries',
      statement: sql(`INSERT OR IGNORE INTO gauge_entries (owner, gauge, key, created_at)
        SELECT ?2, gauge, key, created_at FROM gauge_entries WHERE owner = ?1`),
    },
    gone('gauge_entries'),
    // One a member a day: the same request under both names is one.
    {
      counted: 'requests',
      statement: sql('UPDATE OR REPLACE team_requests SET team = ?2 WHERE team = ?1'),
    },
    sql('UPDATE mock_checkout_sessions SET owner = ?2 WHERE owner = ?1'),
    sql('UPDATE mock_portal_sessions SET owner = ?2 WHERE owner = ?1'),
    // Stripe is told the new name after this, by ./stripe-name.ts, or by the sweep if that never happens.
    sql(`INSERT OR IGNORE INTO own_space_stripe (person_id) SELECT ?3 WHERE ${FIRST_TIME} AND EXISTS
      (SELECT 1 FROM subscriptions WHERE owner = ?2 AND provider = 'stripe' AND state != 'ended')`),
    // Last of all: until here, every statement above reads it as not done.
    sql(`INSERT INTO own_spaces (person_id, space_id, converted_at) VALUES (?3, ?5, ?4)
      ON CONFLICT (person_id) DO UPDATE SET space_id = excluded.space_id,
        converted_at = COALESCE(own_spaces.converted_at, excluded.converted_at)`),
  ];
  const moved = await runSteps(db, steps);
  if (moved.stopped)
    console.error(
      '[subscription] a space had two paid subscriptions: one is kept and the other takes no new month. Check whether to refund it',
      { personId },
    );
  return moved;
}

const HOLDS = (table: string, column = 'owner') =>
  `EXISTS (SELECT 1 FROM ${table} WHERE ${column} = ?1)`;

/**
 * Sets which space is someone's own, and moves nothing: what they had as My Work stays the space made for them. For
 * someone with nothing here yet (a new account) there is nothing to move, so their space is an ordinary one at once.
 */
export async function pointOwnSpace(
  db: D1Database,
  personId: string,
  ownSpaceId: string,
  now: number,
): Promise<void> {
  const sql = statementsFor(db, personId, now, ownSpaceId);
  const held = [
    HOLDS('subscriptions'),
    HOLDS('stripe_customers'),
    HOLDS('subscription_payers'),
    HOLDS('spend_counters'),
    HOLDS('item_usage'),
    HOLDS('gauge_entries'),
    HOLDS('team_requests', 'team'),
  ].join(' OR ');
  await sql(`INSERT INTO own_spaces (person_id, space_id, converted_at)
    SELECT ?3, ?5, CASE WHEN ${held} THEN NULL ELSE ?4 END WHERE 1
    ON CONFLICT (person_id) DO UPDATE SET space_id = excluded.space_id,
      converted_at = COALESCE(own_spaces.converted_at, excluded.converted_at)`).run();
}

/** What the space made for someone holds, under both names together: the same before and after it is converted.
 *  `plan` is what the job compares (liveworkspace/apps/accounts/src/own-spaces/job.ts). */
export async function countOwnSpace(
  db: D1Database,
  personId: string,
  now: number,
): Promise<Record<string, number | string>> {
  const sum = (table: string) =>
    `(SELECT COALESCE(SUM(used), 0) FROM ${table} WHERE owner IN (?1, ?2))`;
  const counts = await statementsFor(
    db,
    personId,
    now,
  )(
    `SELECT
    (SELECT CASE WHEN COUNT(*) > 0 THEN 'pro' ELSE 'free' END FROM subscriptions s WHERE s.owner IN (?1, ?2) AND ${liveUntilSql('s')} > ?4) AS plan,
    (SELECT COUNT(*) > 0 FROM subscriptions WHERE owner IN (?1, ?2)) AS subscribed,
    (SELECT COUNT(*) > 0 FROM stripe_customers WHERE owner IN (?1, ?2)) AS customers,
    ${sum('spend_counters')} AS spend_counters, ${sum('item_usage')} AS item_usage,
    (SELECT COUNT(DISTINCT gauge || ' ' || key) FROM gauge_entries WHERE owner IN (?1, ?2)) AS gauge_entries,
    (SELECT COUNT(DISTINCT account || ' ' || day) FROM team_requests WHERE team IN (?1, ?2)) AS requests`,
  ).first<Record<string, number | string>>();
  return counts!;
}

// Undoing ./convert.ts, for an account the job found something wrong with: the rows are under `p:<x>` again, as they were,
// with whatever was used, published or paid since added on. In one batch, as converting is, and safe to run again.
//
// Rows that were under `t:my_<x>` before it was converted go back there too, and what they had is taken off again. One
// thing is not undone: where there were two subscriptions, the one kept is the one put back, never swapped for one that had
// ended, and the other still takes no new month.

import { COUNTED, KEPT, runSteps, statementsFor, type KeptTable, type Step } from './rows';

/** Whether there is anything to put back: not for someone no longer in the space made for them, who would be let back into
 *  its billing by it. */
const CONVERTED = `EXISTS (SELECT 1 FROM own_spaces WHERE person_id = ?3 AND converted_at IS NOT NULL
  AND space_id = substr(?2, 3))`;

/** The row of `table` kept for `owner` whose key is this one's, as `u`. */
const kept = (table: KeptTable, owner: '?1' | '?2', id = KEPT[table].id) =>
  `FROM own_space_undo u WHERE u.person_id = ?3 AND u.tbl = '${table}' AND u.owner = ${owner} AND u.id = ${id}`;
const was = (table: KeptTable, owner: '?1' | '?2', column: string) =>
  `(SELECT json_extract(u.was, '$.${column}') ${kept(table, owner)})`;

/** Writes the kept row of a table with one row an owner back under `owner`. */
const restored = (table: KeptTable, owner: '?1' | '?2') => {
  const { columns } = KEPT[table];
  return `INSERT OR IGNORE INTO ${table} (owner, ${columns.join(', ')})
    SELECT ${owner}, ${columns.map((c) => `json_extract(u.was, '$.${c}')`).join(', ')} ${kept(table, owner)}
    AND ${CONVERTED}`;
};

const takeOff = (table: 'spend_counters' | 'item_usage', part: string): string[] => {
  const theirs = `COALESCE(${was(table, '?2', 'used')}, 0)`;
  // Nothing used since: the row is as it was, its time too.
  const unused = `used = ${theirs} + COALESCE(${was(table, '?1', 'used')}, -1)`;
  return [
    `INSERT INTO ${table} (owner, meter, ${part}, used, updated_at)
      SELECT ?1, meter, ${part}, MAX(used - ${theirs}, 0),
        CASE WHEN ${unused} THEN ${was(table, '?1', 'updated_at')} ELSE updated_at END
      FROM ${table} WHERE owner = ?2 AND ${CONVERTED}
        AND (used > ${theirs} OR EXISTS (SELECT 1 ${kept(table, '?1')}))
      ON CONFLICT (owner, meter, ${part}) DO UPDATE SET used = used + excluded.used`,
    `UPDATE ${table} SET used = ${was(table, '?2', 'used')}, updated_at = ${was(table, '?2', 'updated_at')}
      WHERE owner = ?2 AND ${CONVERTED} AND EXISTS (SELECT 1 ${kept(table, '?2')})`,
    `DELETE FROM ${table} WHERE owner = ?2 AND ${CONVERTED} AND NOT EXISTS (SELECT 1 ${kept(table, '?2')})`,
  ];
};

/** Puts the space made for `personId` back under them. Answers how many rows went back, by kind. */
export async function putBackOwnSpace(
  db: D1Database,
  personId: string,
  now: number,
): Promise<Record<string, number>> {
  const sql = statementsFor(db, personId, now);
  const bothWere = (table: KeptTable) =>
    `(SELECT COUNT(*) FROM own_space_undo WHERE person_id = ?3 AND tbl = '${table}') = 2`;
  const steps: Step[] = [
    // The other subscription goes back where it was only if it isn't the one kept: that one is what the space has.
    {
      counted: 'subscriptions',
      statement: sql(
        `UPDATE OR REPLACE subscriptions SET owner = ?1 WHERE owner = ?2 AND ${CONVERTED}`,
      ),
    },
    sql(`${restored('subscriptions', '?2')} AND ${bothWere('subscriptions')}
      AND json_extract(u.was, '$.provider_ref') IS NOT
        (SELECT provider_ref FROM subscriptions WHERE owner = ?1)`),
    // Two customers were one row, so each is what it was.
    sql(
      `DELETE FROM stripe_customers WHERE owner = ?2 AND ${CONVERTED} AND ${bothWere('stripe_customers')}`,
    ),
    sql(`${restored('stripe_customers', '?1')} AND ${bothWere('stripe_customers')}`),
    sql(`${restored('stripe_customers', '?2')} AND ${bothWere('stripe_customers')}`),
    {
      counted: 'customers',
      statement: sql(`UPDATE OR REPLACE stripe_customers SET owner = ?1
        WHERE owner = ?2 AND ${CONVERTED} AND NOT ${bothWere('stripe_customers')}`),
    },
    {
      counted: 'payers',
      statement: sql(`UPDATE subscription_payers SET owner = ?1 WHERE owner = ?2 AND ${CONVERTED}`),
    },
    ...COUNTED.flatMap(([table, part]): Step[] => {
      const [add, ...rest] = takeOff(table, part);
      return [{ counted: table, statement: sql(add!) }, ...rest.map(sql)];
    }),
    // One published since goes back too, and one taken down since stays down.
    {
      counted: 'gauge_entries',
      statement: sql(`INSERT OR IGNORE INTO gauge_entries (owner, gauge, key, created_at)
        SELECT ?1, gauge, key, COALESCE(${was('gauge_entries', '?1', 'created_at')}, created_at)
        FROM gauge_entries WHERE owner = ?2 AND ${CONVERTED}
          AND (EXISTS (SELECT 1 ${kept('gauge_entries', '?1')})
            OR NOT EXISTS (SELECT 1 ${kept('gauge_entries', '?2')}))`),
    },
    sql(`DELETE FROM gauge_entries WHERE owner = ?2 AND ${CONVERTED}
      AND NOT EXISTS (SELECT 1 ${kept('gauge_entries', '?2')})`),
    {
      counted: 'requests',
      statement: sql(
        `UPDATE OR REPLACE team_requests SET team = ?1 WHERE team = ?2 AND ${CONVERTED}`,
      ),
    },
    sql(`UPDATE mock_checkout_sessions SET owner = ?1 WHERE owner = ?2 AND ${CONVERTED}`),
    sql(`UPDATE mock_portal_sessions SET owner = ?1 WHERE owner = ?2 AND ${CONVERTED}`),
    // Stripe hears the old name again, as it heard the new one.
    sql(`INSERT OR IGNORE INTO own_space_stripe (person_id) SELECT ?3 WHERE ${CONVERTED} AND EXISTS
      (SELECT 1 FROM subscriptions WHERE owner = ?1 AND provider = 'stripe' AND state != 'ended')`),
    sql(`DELETE FROM own_space_undo WHERE person_id = ?3 AND ${CONVERTED}`),
    // Last of all, as every statement above reads it. A pointer to another space stays: they are in that one now.
    sql('DELETE FROM own_spaces WHERE person_id = ?3 AND space_id = substr(?2, 3)'),
  ];
  return runSteps(db, steps);
}

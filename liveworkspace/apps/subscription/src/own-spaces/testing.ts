// What the own space's tests share. Not a `.test.ts` file, so vitest doesn't collect it.

import type { DatabaseSync } from 'node:sqlite';

const TABLES = [
  'subscriptions',
  'stripe_customers',
  'subscription_payers',
  'spend_counters',
  'item_usage',
  'gauge_entries',
  'mock_checkout_sessions',
  'mock_portal_sessions',
];

/** Ada's space in the old form, whatever happened in it since: as one that was never converted reads. */
export function oldForm(sql: DatabaseSync): void {
  for (const table of TABLES)
    sql.exec(`UPDATE ${table} SET owner = 'p:user_ada' WHERE owner = 't:my_user_ada'`);
  sql.exec(`UPDATE team_requests SET team = 'p:user_ada' WHERE team = 't:my_user_ada'`);
  sql.exec(`DELETE FROM own_spaces WHERE person_id = 'user_ada'`);
}

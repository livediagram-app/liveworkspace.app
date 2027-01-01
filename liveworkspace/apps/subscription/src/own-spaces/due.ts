// Whose Stripe subscription may still name their space the other way (003-accounts/own-space.md): noted here with the rows,
// and told by ./stripe-name.ts.

import type { PayerScope } from '@liveworkspace/subscription';
import { heldSql } from '../spaces';

/** The statement that notes it for the space `said` names at Stripe, where its rows are under the other name by now. For
 *  any other space it writes nothing. */
export const stripeNameDue = (db: D1Database, said: PayerScope): D1PreparedStatement =>
  db
    .prepare(
      `INSERT OR IGNORE INTO own_space_stripe (person_id)
       SELECT CASE WHEN substr(?1, 1, 2) = 'p:' THEN substr(?1, 3) ELSE substr(?1, 6) END
       WHERE ${heldSql('?1')} != ?1`,
    )
    .bind(said);

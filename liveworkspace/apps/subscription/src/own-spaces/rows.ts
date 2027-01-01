// What both ways of moving a My Work's rows share (./convert.ts, ./put-back.ts): the binds every statement counts from, and
// the tables' other columns.

import { myWorkId } from '@liveworkspace/api-schema/my-work';
import { personScope, teamScope } from '@liveworkspace/subscription';
import { SUBSCRIPTION_COLUMNS } from '../subscriptions/store';

/** The statements of one person's batch. Each is written over the same numbered binds: ?1 the rows' owner before
 *  (`p:<x>`), ?2 after (`t:my_<x>`), ?3 the person, ?4 now, ?5 their own space. */
export function statementsFor(
  db: D1Database,
  personId: string,
  now: number,
  ownSpaceId = myWorkId(personId),
): (sql: string) => D1PreparedStatement {
  const binds = [personScope(personId), teamScope(myWorkId(personId)), personId, now, ownSpaceId];
  // A statement is bound no further than the last it names.
  return (sql) =>
    db
      .prepare(sql)
      .bind(...binds.slice(0, binds.findLastIndex((_, at) => sql.includes(`?${at + 1}`)) + 1));
}

/** Each table whose rows are kept in `own_space_undo`: what tells its rows apart under one owner, and its columns. */
export const KEPT = {
  subscriptions: { id: `''`, columns: SUBSCRIPTION_COLUMNS.filter((column) => column !== 'owner') },
  stripe_customers: {
    id: `''`,
    columns: [
      'customer',
      'open_checkout',
      'open_checkout_expires',
      'open_checkout_by',
      'updated_at',
    ],
  },
  spend_counters: {
    id: `meter || ' ' || month`,
    columns: ['meter', 'month', 'used', 'updated_at'],
  },
  item_usage: { id: `meter || ' ' || item`, columns: ['meter', 'item', 'used', 'updated_at'] },
  gauge_entries: { id: `gauge || ' ' || key`, columns: ['gauge', 'key', 'created_at'] },
} as const;
export type KeptTable = keyof typeof KEPT;

/** The counted tables: rows of one thing add up. */
export const COUNTED = [
  ['spend_counters', 'month'],
  ['item_usage', 'item'],
] as const;

/** A batch's statements, some with a name to answer by how many rows they changed. */
export type Step = D1PreparedStatement | { counted: string; statement: D1PreparedStatement };

/** Runs the steps as one batch, and answers how many rows each named one changed. */
export async function runSteps(
  db: D1Database,
  steps: readonly Step[],
): Promise<Record<string, number>> {
  const results = await db.batch(steps.map((step) => ('counted' in step ? step.statement : step)));
  return Object.fromEntries(
    steps.flatMap((step, at) =>
      'counted' in step ? [[step.counted, results[at]?.meta.changes ?? 0]] : [],
    ),
  );
}

// What several owners have used of every limit, read together (subscription.md "What people see"): this month's
// spend, and what each holds of every gauge. One batch
//  for all the owners, never a read per owner. What media holds for them is media's to say (src/media-usage.ts).

import {
  isGauge,
  isSpendMeter,
  monthKey,
  type OwnerScope,
  type Usage,
} from '@liveworkspace/subscription';
import { namedSql } from '../spaces';
import { SUBSCRIPTION_COLUMNS } from '../subscriptions/store';
import type { SubscriptionRow } from '../subscriptions/state';

type Counted = { named: OwnerScope; meter: string; used: number };

/** Each by the scope it was asked by. */
type OwnersRead = {
  /** The owner each one's rows are under (src/spaces.ts). */
  under: Map<OwnerScope, OwnerScope>;
  subscriptions: Map<OwnerScope, SubscriptionRow>;
  usage: Map<OwnerScope, Usage>;
  /** What the statements handed in as `beside` answered, in their order. */
  beside: D1Result[];
};

// The scopes asked about, each with the owner its rows are under. One batch reads them all, so nothing is seen half moved.
const ASKED = `WITH asked(named, owner) AS (SELECT value, ${namedSql('value')} FROM json_each(?1))`;

/** Every owner's subscription row and usage. Owners with neither are simply absent from the maps. `beside` are
 *  statements of the caller's own to read in the same batch, so a page's read stays one round trip. */
export async function readOwners(
  db: D1Database,
  owners: readonly OwnerScope[],
  now: number,
  beside: readonly D1PreparedStatement[] = [],
): Promise<OwnersRead> {
  const list = JSON.stringify([...new Set(owners)]);
  const [under, subscriptions, spent, counted, ...rest] = await db.batch([
    db.prepare(`${ASKED} SELECT named, owner FROM asked`).bind(list),
    db
      .prepare(
        `${ASKED} SELECT a.named, ${SUBSCRIPTION_COLUMNS.map((c) => `s.${c}`).join(', ')}
         FROM asked a CROSS JOIN subscriptions s ON s.owner = a.owner`,
      )
      .bind(list),
    db
      .prepare(
        `${ASKED} SELECT a.named, c.meter, c.used
         FROM asked a CROSS JOIN spend_counters c ON c.owner = a.owner AND c.month = ?2`,
      )
      .bind(list, monthKey(now)),
    db
      .prepare(
        `${ASKED} SELECT a.named, g.gauge AS meter, COUNT(*) AS used
         FROM asked a CROSS JOIN gauge_entries g ON g.owner = a.owner GROUP BY a.named, g.gauge`,
      )
      .bind(list),
    ...beside,
  ]);
  const usage = new Map<OwnerScope, Usage>();
  const usageOf = (owner: OwnerScope): Usage => {
    let used = usage.get(owner);
    if (!used) usage.set(owner, (used = {}));
    return used;
  };
  for (const row of spent!.results as Counted[])
    if (isSpendMeter(row.meter)) usageOf(row.named)[row.meter] = { used: row.used };
  for (const row of counted!.results as Counted[])
    if (isGauge(row.meter)) usageOf(row.named)[row.meter] = { used: row.used };
  const rows = subscriptions!.results as (SubscriptionRow & { named: OwnerScope })[];
  return {
    under: new Map(
      (under!.results as { named: OwnerScope; owner: OwnerScope }[]).map((row) => [
        row.named,
        row.owner,
      ]),
    ),
    subscriptions: new Map(rows.map(({ named, ...row }) => [named, row])),
    usage,
    beside: rest,
  };
}

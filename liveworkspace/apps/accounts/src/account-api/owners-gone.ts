// `POST /api/account/internal/owners/gone` (accounts.md "The API"): for the subscription service, whether each payer
// (`p:<account>`, `t:<team>`, `o:<organisation>`) still stands. It cancels a paid subscription on `gone`, so `gone` is
// said only of what this database shows to be gone, and `unknown` of anything else.
import { USER_ID } from '../ids.ts';

// The most owners one call may ask about.
export const MAX_OWNER_STANDINGS = 100;

type OwnerStanding = 'here' | 'gone' | 'unknown';

/**
 * - A team or an organisation is gone when its row says it was deleted (one merged into another is). No row: unknown.
 * - An account's row goes with it, so it is gone when its id is an account's and no row has it. A database with no
 *   account at all is no word on any of them, so there it is unknown.
 */
export async function ownerStandings(
  db: D1Database,
  owners: readonly string[],
): Promise<Record<string, OwnerStanding>> {
  const idsOf = (kind: string) =>
    JSON.stringify(owners.filter((owner) => owner.startsWith(kind)).map((o) => o.slice(2)));
  const [users, anyone, teams, organisations] = await db.batch<{
    id: string;
    deletedAt?: number | null;
  }>([
    db
      .prepare('SELECT id FROM "user" WHERE id IN (SELECT value FROM json_each(?))')
      .bind(idsOf('p:')),
    db.prepare('SELECT id FROM "user" LIMIT 1'),
    db
      .prepare('SELECT id, deletedAt FROM team WHERE id IN (SELECT value FROM json_each(?))')
      .bind(idsOf('t:')),
    db
      .prepare(
        'SELECT id, deletedAt FROM organisation WHERE id IN (SELECT value FROM json_each(?))',
      )
      .bind(idsOf('o:')),
  ]);
  const accounts = new Set(users!.results.map((row) => row.id));
  const populated = anyone!.results.length > 0;
  const dated = new Map<string, OwnerStanding>();
  for (const [kind, rows] of [
    ['t:', teams!.results],
    ['o:', organisations!.results],
  ] as const) {
    for (const row of rows) dated.set(`${kind}${row.id}`, row.deletedAt ? 'gone' : 'here');
  }
  const standing = (owner: string): OwnerStanding => {
    if (!owner.startsWith('p:')) return dated.get(owner) ?? 'unknown';
    const id = owner.slice(2);
    if (accounts.has(id)) return 'here';
    return populated && USER_ID.test(id) ? 'gone' : 'unknown';
  };
  return Object.fromEntries(owners.map((owner) => [owner, standing(owner)]));
}

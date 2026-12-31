// `POST /api/account/internal/payers/standing` (accounts.md "Telling billing"): for the subscription service, how each
// person whose card pays stands to what it pays for. It stops a card on `gone`, so `gone` is said only of what this
// database shows, and `unknown` of anything else.
import { USER_ID } from '../ids.ts';

export type PayerAsked = { owner: string; account: string };
type PayerStanding = 'admin' | 'member' | 'gone' | 'unknown';

type Row = {
  at: number;
  account: string | null;
  space: string | null;
  deletedAt: number | null;
  role: string | null;
  runs: string | null;
};

/** What a payer is to a space or an organisation, one row each, in no order. */
const STANDINGS = `SELECT j.key AS at, u.id AS account, COALESCE(t.id, o.id) AS space,
    COALESCE(t.deletedAt, o.deletedAt) AS deletedAt, m.role AS role, a.userId AS runs
  FROM json_each(?1) j
  LEFT JOIN "user" u ON u.id = json_extract(j.value, '$.account')
  LEFT JOIN team t ON 't:' || t.id = json_extract(j.value, '$.owner') AND t.id = json_extract(j.value, '$.id')
  LEFT JOIN organisation o ON 'o:' || o.id = json_extract(j.value, '$.owner') AND o.id = json_extract(j.value, '$.id')
  LEFT JOIN team_member m ON m.teamId = t.id AND m.userId = u.id AND m.status = 'joined'
  LEFT JOIN organisation_admin a ON a.organisationId = COALESCE(o.id, t.organisationId) AND a.userId = u.id`;

/**
 * - A space's: `admin` for its joined admin or its organisation's admin, `member` for another joined member.
 * - An organisation's: `admin` for one of its admins. It has no members of its own.
 * - Anyone else is `gone`, someone with no account any more included, unless the database has no account at all.
 * - A space or an organisation that is deleted or that this database doesn't have: `unknown`. Its own going is another
 *   question (owners-gone.ts).
 */
export async function payerStandings(
  db: D1Database,
  payers: readonly PayerAsked[],
): Promise<PayerStanding[]> {
  const asked = payers.map(({ owner, account }) => ({ owner, account, id: owner.slice(2) }));
  const [found, anyone] = await db.batch<Row>([
    db.prepare(STANDINGS).bind(JSON.stringify(asked)),
    db.prepare('SELECT id AS account FROM "user" LIMIT 1'),
  ]);
  const populated = anyone!.results.length > 0;
  const standings: PayerStanding[] = payers.map(() => 'unknown');
  for (const row of found!.results) {
    const { account } = payers[row.at]!;
    if (!row.space || row.deletedAt || !populated || !USER_ID.test(account)) continue;
    standings[row.at] =
      row.runs || row.role === 'admin' ? 'admin' : row.role === 'member' ? 'member' : 'gone';
  }
  return standings;
}

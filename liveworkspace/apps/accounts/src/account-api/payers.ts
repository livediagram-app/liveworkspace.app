// `POST /api/account/internal/payers/standing` (accounts.md "Telling billing"): for the subscription service, how each
// person whose card pays stands to what it pays for. It stops a card on `gone`, so `gone` is said only of what this
// database shows, and `unknown` of anything else.
import { USER_ID } from '../ids.ts';
import { DELETED_MEMBER_EMAIL } from '../teams/members.ts';

/** `since`: when their payment began, in ms, or null when the service doesn't know. */
export type PayerAsked = { owner: string; account: string; since: number | null };
type PayerStanding = 'admin' | 'member' | 'gone' | 'unknown';

type Row = {
  at: number;
  account: string | null;
  space: string | null;
  organisation: string | null;
  deletedAt: number | null;
  role: string | null;
  runs: string | null;
  leftAt: number | null;
};

// `leftAt`: when their latest place in the space ended. A row has an account's id once it was joined, and keeps it as it
// becomes `removed`, whose `updatedAt` nothing moves on afterwards (teams/members.ts). A closed account's lost its id with
// the account, and says so in place of its address: whose it was is no longer known, only that such a one went.
/** What a payer is to a space or an organisation, one row each, in no order. */
const STANDINGS = `SELECT j.key AS at, u.id AS account, COALESCE(t.id, o.id) AS space, o.id AS organisation,
    COALESCE(t.deletedAt, o.deletedAt) AS deletedAt, m.role AS role, a.userId AS runs,
    CASE WHEN u.id IS NULL
      THEN (SELECT MAX(r.updatedAt) FROM team_member r WHERE r.teamId = t.id AND r.status = 'removed'
        AND r.userId IS NULL AND r.email = ?2)
      ELSE (SELECT MAX(r.updatedAt) FROM team_member r WHERE r.teamId = t.id AND r.status = 'removed'
        AND r.userId = u.id) END AS leftAt
  FROM json_each(?1) j
  LEFT JOIN "user" u ON u.id = json_extract(j.value, '$.account')
  LEFT JOIN team t ON 't:' || t.id = json_extract(j.value, '$.owner') AND t.id = json_extract(j.value, '$.id')
  LEFT JOIN organisation o ON 'o:' || o.id = json_extract(j.value, '$.owner') AND o.id = json_extract(j.value, '$.id')
  LEFT JOIN team_member m ON m.teamId = t.id AND m.userId = u.id AND m.status = 'joined'
  LEFT JOIN organisation_admin a ON a.organisationId = COALESCE(o.id, t.organisationId) AND a.userId = u.id`;

function standingOf(
  row: Row,
  since: number | null,
): { standing: PayerStanding; recorded: boolean } {
  const { role, runs, leftAt } = row;
  if (row.organisation) return { standing: runs ? 'admin' : 'gone', recorded: false };
  if (role) return { standing: runs || role === 'admin' ? 'admin' : 'member', recorded: false };
  // They were in it while they paid, and are out: running its organisation doesn't make them pay for it.
  if (leftAt !== null && since !== null && leftAt >= since)
    return { standing: 'gone', recorded: true };
  if (runs) return { standing: 'admin', recorded: false };
  return { standing: 'gone', recorded: leftAt !== null && since === null };
}

/**
 * - A space's, joined: `admin` for its admin or its organisation's admin, `member` for another.
 * - Not joined, and their place in it ended at or after `since`: `gone`, its organisation's admin or not.
 * - Not joined, its organisation's admin otherwise (they never joined, had left before they paid, or `since` isn't
 *   known): `admin`, until they stop being that.
 * - An organisation's: `admin` for one of its admins. It has no members of its own.
 * - Anyone else is `gone`, someone with no account any more included, unless the database has no account at all.
 * - A space or an organisation that is deleted or that this database doesn't have: `unknown`. Its own going is another
 *   question (owners-gone.ts).
 *
 * `recorded`, of a `gone`: whether a row here shows the leaving, which a database that had lost its people would not.
 */
export async function payerStandings(
  db: D1Database,
  payers: readonly PayerAsked[],
): Promise<{ payers: PayerStanding[]; recorded: boolean[] }> {
  const asked = payers.map(({ owner, account }) => ({ owner, account, id: owner.slice(2) }));
  const [found, anyone] = await db.batch<Row>([
    db.prepare(STANDINGS).bind(JSON.stringify(asked), DELETED_MEMBER_EMAIL),
    db.prepare('SELECT id AS account FROM "user" LIMIT 1'),
  ]);
  const populated = anyone!.results.length > 0;
  const standings: PayerStanding[] = payers.map(() => 'unknown');
  const recorded = payers.map(() => false);
  for (const row of found!.results) {
    const { account, since } = payers[row.at]!;
    if (!row.space || row.deletedAt || !populated || !USER_ID.test(account)) continue;
    const answer = standingOf(row, since);
    standings[row.at] = answer.standing;
    recorded[row.at] = answer.recorded;
  }
  return { payers: standings, recorded };
}

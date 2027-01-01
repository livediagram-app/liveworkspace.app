// Who made a file that a My Work holds as its owner's (liveworkspace/docs/specs/003-accounts/blueprints/own-space.md "Whose
// each file is"). Until a My Work is converted every file in it is stored as its owner's, whoever made it, so `items.made_by`
// says who did: null its owner, an account somebody else, `unknown` nobody can say. It is written as the file is made and by
// every move that changes whose it is.
//
// Files from before it was kept are settled once a space (`settleMakers`), from the event log, which keeps 30 days. Until
// theirs is, MAKER and UNKNOWN read the same events.

import { EVENT_RETENTION_MS } from '@liveworkspace/index-client';
import { budgetSpent, type Budget } from './budget';
import type { Env } from './env';

type Db = D1Database;

/** `made_by` of a file other people may have made, with no record left of who did. */
export const UNKNOWN_MAKER = 'unknown';

/** Only an account is somebody a file can go home to: never a guest, nor a closed account's `deleted`. */
export const isAccount = (id: string): boolean => id.startsWith('user_');

const EVENT = (key: string) =>
  `CASE WHEN json_valid(e.detail) THEN json_extract(e.detail, '$.${key}') END`;

// The item's own events that say whose it is, by `events_item`: it was made, or a move changed whose it was, or somebody
// else took it out of a team. A move that left its owner, made by them or by nobody (a space ending), says nothing new: they
// may only be bringing back what they took out, so the event before it decides. Archiving names one team twice, and is no
// move of that kind.
const SAYS = (
  i: string,
) => `FROM events e WHERE e.item_id = ${i}.id AND (e.type IN ('created', 'synced')
    OR (e.type = 'moved' AND (${EVENT('fromOwnerId')} IS NOT NULL
      OR (e.actor_id IS NOT NULL AND e.actor_id IS NOT ${i}.owner_id
        AND ${EVENT('fromTeamId')} IS NOT NULL AND ${EVENT('fromTeamId')} IS NOT ${EVENT('teamId')}))))`;

// What the last of them says, by the rules a move follows (item-moves.ts): what its owner took into their own space is
// theirs; what somebody else brought there is whoever's it was, or theirs when it came from a My Work.
const LAST_SAYS = (i: string) => `(SELECT CASE
      WHEN e.type <> 'moved' THEN e.actor_id
      WHEN e.actor_id = ${i}.owner_id THEN NULL
      WHEN e.actor_id IS NULL OR ${EVENT('fromTeamId')} IS NOT NULL THEN ${EVENT('fromOwnerId')}
      ELSE e.actor_id END
    ${SAYS(i)} ORDER BY e.occurred_at DESC, e.id DESC LIMIT 1)`;

// Its owner's My Work is still to be settled. `and`: on that row, `b`.
const WAITING = (i: string, and = '') => `EXISTS (SELECT 1 FROM maker_backfill b
    WHERE b.space_id = 'my_' || ${i}.owner_id AND b.done_at IS NULL${and})`;

/** SQL: the account that made the item `i` (a table or alias of `items`), when it isn't its owner; else null. */
export const MAKER = (i: string) => `(SELECT m.maker FROM (SELECT CASE
      WHEN ${i}.made_by IS NOT NULL THEN CASE WHEN ${i}.team_id IS NULL THEN ${i}.made_by END
      WHEN ${WAITING(i)} THEN ${LAST_SAYS(i)} END AS maker) m
   WHERE substr(m.maker, 1, 5) = 'user_' AND m.maker <> ${i}.owner_id)`;

// A space shared for no longer than events are kept has one for everything anybody else did in it.
const LONGER_THAN_EVENTS = ` AND b.shared_at < unixepoch() * 1000 - ${EVENT_RETENTION_MS}`;

/** SQL: whether other people may have made the item `i`, its owner's as far as anything says. */
export const UNKNOWN = (i: string) => `(${i}.made_by IS '${UNKNOWN_MAKER}' OR (${i}.made_by IS NULL
    AND ${WAITING(i, LONGER_THAN_EVENTS)}
    AND (${i}.team_id IS NULL OR EXISTS (SELECT 1 FROM own_space_undo u
      WHERE u.person_id = ${i}.owner_id AND u.what = 'item' AND u.row_id = ${i}.id))
    AND NOT EXISTS (SELECT 1 ${SAYS(i)})))`;

/** SQL: `made_by` of `items` where nobody else is known to have made it: the mark stays wherever the file goes. */
export const STILL_UNKNOWN = `CASE WHEN ${UNKNOWN('items')} THEN '${UNKNOWN_MAKER}' END`;

/** SQL: `made_by` of `items` moved into a My Work that holds it as its owner's. `maker`: SQL for whose it is there
 *  (item-moves.ts `makerAfterMove`). */
export const MADE_BY_HELD = (maker: string): string => `COALESCE(${maker}, ${STILL_UNKNOWN})`;

/** SQL: the same, moved anywhere else. `owner_id` says whose it is there; who made it stays, for when it comes back. One
 *  leaving a My Work still to be settled has it written down from its events now, which the move would hide. */
export const MADE_BY_LEFT = `CASE WHEN ${UNKNOWN('items')} THEN '${UNKNOWN_MAKER}'
    WHEN items.made_by IS NULL AND items.team_id IS NULL THEN ${MAKER('items')} ELSE items.made_by END`;

/** SQL: `made_by` of `items` going to `person`'s My Work, theirs there, by their own move or a space's end. One they still
 *  own is one they took out and bring back: it keeps whoever made it. Anyone else's is theirs from now on. `person`: SQL. */
export const MADE_BY_BACK = (person: string): string => `CASE WHEN items.owner_id = ${person}
    THEN COALESCE(NULLIF(items.made_by, ${person}), ${STILL_UNKNOWN}) ELSE ${STILL_UNKNOWN} END`;

/** Writes down who made each file `personId`'s My Work held before makers were kept, and that it is done: those they had
 *  taken out to another space too, for when they bring one back. In the form a converted space has, the maker is the owner. Does nothing for a space with nothing to settle, or settled already. */
export const settleMakers = (db: Db, personId: string, now = Date.now()): D1PreparedStatement[] => [
  db
    .prepare(
      `UPDATE items SET
         owner_id = CASE WHEN team_id = 'my_' || ?1 THEN COALESCE(${MAKER('items')}, owner_id) ELSE owner_id END,
         made_by = CASE WHEN ${UNKNOWN('items')} THEN '${UNKNOWN_MAKER}' WHEN team_id IS NOT 'my_' || ?1 THEN ${MAKER('items')} END
       WHERE owner_id = ?1 AND made_by IS NULL
         AND EXISTS (SELECT 1 FROM maker_backfill b WHERE b.space_id = 'my_' || ?1 AND b.done_at IS NULL)
         AND (${UNKNOWN('items')} OR ${MAKER('items')} IS NOT NULL)`,
    )
    .bind(personId),
  db
    .prepare(
      `UPDATE maker_backfill SET done_at = ?2 WHERE space_id = 'my_' || ?1 AND done_at IS NULL`,
    )
    .bind(personId, now),
];

// Spaces a run settles at most; the rest wait for the next.
const SPACES_PER_RUN = 100;

/** The spaces shared since the migration looked, once (its row `''`). */
const lookAgain = (db: Db, now: number): D1PreparedStatement[] => [
  db.prepare(
    `INSERT OR IGNORE INTO maker_backfill (space_id, shared_at)
     SELECT team_id, MIN(occurred_at) FROM team_audit_events
      WHERE team_id >= 'my_' AND team_id < 'my\`'
        AND type IN ('my_work_shared', 'team_invite_sent', 'team_joined', 'team_member_removed')
        AND EXISTS (SELECT 1 FROM maker_backfill WHERE space_id = '' AND done_at IS NULL)
      GROUP BY team_id`,
  ),
  db
    .prepare(`UPDATE maker_backfill SET done_at = ? WHERE space_id = '' AND done_at IS NULL`)
    .bind(now),
];

/** The frequent cron: settles the spaces still waiting, each whole in one batch, while the budget lasts. Once none is, one
 *  read of an empty index. Answers how many it settled, and whether any is left. */
export async function backfillMakers(
  env: Env,
  budget: Budget,
  now = Date.now(),
): Promise<{ spaces: number; left: boolean }> {
  const db = env.INDEX_DB;
  const waiting = async () =>
    (
      await db
        .prepare(
          'SELECT space_id AS id FROM maker_backfill WHERE done_at IS NULL ORDER BY space_id LIMIT ?',
        )
        .bind(SPACES_PER_RUN + 1)
        .all<{ id: string }>()
    ).results.map((row) => row.id);
  let ids = await waiting();
  if (ids[0] === '') {
    await db.batch(lookAgain(db, now));
    ids = await waiting();
  }
  let spaces = 0;
  for (const id of ids.slice(0, SPACES_PER_RUN)) {
    if (budgetSpent(budget)) break;
    budget.calls--;
    await db.batch(settleMakers(db, id.slice('my_'.length), now));
    spaces++;
  }
  return { spaces, left: ids.length > spaces };
}

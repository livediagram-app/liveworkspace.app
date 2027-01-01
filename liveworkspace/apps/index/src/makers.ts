// Who made a file that a My Work holds as its owner's (liveworkspace/docs/specs/003-accounts/own-space.md "Converting the
// ones from before"). Until a My Work is converted every file in it is stored as its owner's, whoever made it, so the event
// log is the only thing that says: who created it, or the last move that made it somebody else's. The log keeps 30 days. A
// file it says nothing of is the owner's.

const EVENT = (e: string, key: string) =>
  `CASE WHEN json_valid(${e}.detail) THEN json_extract(${e}.detail, '$.${key}') END`;

/** SQL: the account that made the item `i` (a table or alias of `items`), when it isn't its owner; else null. By the rules
 *  a move follows (item-moves.ts `placedAfterMove`): what its owner took into their own space is theirs; what somebody else
 *  brought there is whoever's it was, or theirs when it came from a My Work. A guest, or someone whose account is closed
 *  (`deleted` in the log), is nobody a file can go home to. Reads the item's own events, by `events_item`. */
export const MAKER = (i: string) => `(SELECT m.maker FROM (
    SELECT CASE
        WHEN e.type <> 'moved' THEN e.actor_id
        WHEN e.actor_id = ${i}.owner_id THEN NULL
        WHEN e.actor_id IS NULL OR ${EVENT('e', 'fromTeamId')} IS NOT NULL THEN ${EVENT('e', 'fromOwnerId')}
        ELSE e.actor_id END AS maker
      FROM events e
     WHERE e.item_id = ${i}.id AND (e.type IN ('created', 'synced')
       OR (e.type = 'moved' AND ${EVENT('e', 'fromOwnerId')} IS NOT NULL))
     ORDER BY e.occurred_at DESC, e.id DESC LIMIT 1) m
   WHERE substr(m.maker, 1, 5) = 'user_' AND m.maker <> ${i}.owner_id)`;

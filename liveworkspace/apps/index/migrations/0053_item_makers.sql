-- Who made each file a My Work holds as its owner's (liveworkspace/docs/specs/003-accounts/blueprints/own-space.md "Whose
-- each file is"). Additive only: no row's owner, place or content changes.

-- Null: its owner. An account: who made it, while the item is in the old form (no team). `unknown`: other people could write
-- there, and no record says who did.
ALTER TABLE items ADD COLUMN made_by TEXT;
-- Closing an account takes its id off what it made; few rows have one.
CREATE INDEX items_made_by ON items (made_by) WHERE made_by IS NOT NULL;

-- The My Works other people had been added to before makers were kept, each settled once (makers.ts `backfillMakers`), before
-- the event log forgets.
CREATE TABLE maker_backfill (
  space_id  TEXT    NOT NULL PRIMARY KEY,
  -- When somebody was first added, as far as the audit log says.
  shared_at INTEGER NOT NULL,
  done_at   INTEGER
);
CREATE INDEX maker_backfill_waiting ON maker_backfill (space_id) WHERE done_at IS NULL;
-- `''` is no space: the first run looks again, for those shared between this file and the code.
INSERT INTO maker_backfill (space_id, shared_at)
  SELECT '', 0
  UNION ALL
  SELECT team_id, MIN(occurred_at) FROM team_audit_events
   WHERE team_id >= 'my_' AND team_id < 'my`'
     AND type IN ('my_work_shared', 'team_invite_sent', 'team_joined', 'team_member_removed')
   GROUP BY team_id;

-- The one record older than the event log: a move out of a team, which that team's audit log keeps a year. By the rules a
-- move follows (item-moves.ts): what the owner took into their own space from somebody else is theirs, what somebody else
-- brought is whoever's it was. The owner bringing what was already theirs says nothing: they may have taken it out of their
-- My Work before (makers.ts `SAYS`). Only where the event log, which is newer, says nothing. One read of the audit log, then each file by its id.
UPDATE items SET made_by = m.maker
FROM (
  SELECT i.id, CASE
      WHEN a.actor_id = i.owner_id THEN i.owner_id
      WHEN substr(json_extract(a.detail, '$.fromOwnerId'), 1, 5) = 'user_' THEN json_extract(a.detail, '$.fromOwnerId')
      ELSE i.owner_id END AS maker,
    ROW_NUMBER() OVER (PARTITION BY i.id ORDER BY a.occurred_at DESC, a.id DESC) AS n
  FROM team_audit_events a CROSS JOIN items i ON i.id = a.item_id
  WHERE a.type = 'moved' AND json_valid(a.detail)
    AND json_extract(a.detail, '$.fromTeamId') IS NOT NULL AND json_extract(a.detail, '$.teamId') IS NULL
    AND (json_extract(a.detail, '$.fromOwnerId') IS NOT NULL OR a.actor_id <> i.owner_id)
    AND i.team_id IS NULL
    AND EXISTS (SELECT 1 FROM maker_backfill b WHERE b.space_id = 'my_' || i.owner_id)
    AND NOT EXISTS (SELECT 1 FROM events e WHERE e.item_id = i.id AND (e.type IN ('created', 'synced')
      OR (e.type = 'moved' AND CASE WHEN json_valid(e.detail) THEN
        COALESCE(json_extract(e.detail, '$.fromOwnerId'), json_extract(e.detail, '$.fromTeamId')) END IS NOT NULL)))
) m
WHERE m.n = 1 AND items.id = m.id;

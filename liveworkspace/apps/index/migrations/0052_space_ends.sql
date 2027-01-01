-- A person's own space ending as they asked (liveworkspace/docs/specs/003-accounts/blueprints/ending-a-space.md).
-- Additive only.

-- A space whose ending is under way: here from when the index first hears of it until nothing of it is left to do.
CREATE TABLE space_ends (
  space_id  TEXT    NOT NULL PRIMARY KEY,
  person_id TEXT    NOT NULL,
  asked_at  INTEGER NOT NULL
);
CREATE INDEX space_ends_person ON space_ends (person_id);

-- Each time somebody was told how many files go for good and asked for it. One a request, never shared or changed, so a
-- second press takes nothing from the first. Accounts names the one it agreed to once the space has ended; without that
-- none of its files is deleted.
CREATE TABLE space_end_lists (
  ticket    TEXT    NOT NULL PRIMARY KEY,
  space_id  TEXT    NOT NULL,
  person_id TEXT    NOT NULL,
  asked_at  INTEGER NOT NULL
);
CREATE INDEX space_end_lists_space ON space_end_lists (space_id);
CREATE INDEX space_end_lists_person ON space_end_lists (person_id);
CREATE INDEX space_end_lists_asked ON space_end_lists (asked_at);

-- The files they were told go for good: these, and no other.
CREATE TABLE space_end_items (
  ticket  TEXT NOT NULL REFERENCES space_end_lists (ticket) ON DELETE CASCADE,
  item_id TEXT NOT NULL,
  PRIMARY KEY (ticket, item_id)
) WITHOUT ROWID;

-- Who made a file that the space held as its owner's until it was converted (makers.ts), where that is somebody else: it is
-- theirs from then on, and this is what lets the account be put back all the same. Null for the owner's own.
ALTER TABLE own_space_undo ADD COLUMN made_by TEXT;
CREATE INDEX own_space_undo_made_by ON own_space_undo (made_by) WHERE made_by IS NOT NULL;

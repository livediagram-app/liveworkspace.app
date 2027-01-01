-- A person's own space ending as they asked (liveworkspace/docs/specs/003-accounts/blueprints/ending-a-space.md). A row is
-- here from when they were told how many files go, or the index first hears of the ending, until nothing of it is left to do.
-- Additive only.
CREATE TABLE space_ends (
  space_id  TEXT    NOT NULL PRIMARY KEY,
  person_id TEXT    NOT NULL,
  -- Which count the files below are. Accounts names it once the space has ended; without it none of them is deleted.
  ticket    TEXT,
  asked_at  INTEGER NOT NULL
);
CREATE INDEX space_ends_person ON space_ends (person_id);
CREATE INDEX space_ends_asked ON space_ends (asked_at);

-- The files they were told go for good: these, and no other.
CREATE TABLE space_end_items (
  space_id TEXT NOT NULL REFERENCES space_ends (space_id) ON DELETE CASCADE,
  item_id  TEXT NOT NULL,
  PRIMARY KEY (space_id, item_id)
) WITHOUT ROWID;

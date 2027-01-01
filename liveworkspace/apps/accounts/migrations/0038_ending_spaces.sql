-- Deleting and leaving any space, and the default space for new files (liveworkspace/docs/specs/003-accounts/
-- ending-a-space.md). Additive only: with no row in either, nothing changes for anyone.

-- Where a person's new files go when nothing says where. No row: their own space.
CREATE TABLE default_space (
  person_id TEXT    NOT NULL PRIMARY KEY,
  space_id  TEXT    NOT NULL,
  chosen_at INTEGER NOT NULL
);

-- What someone who deleted their own space chose for the files they made in it, written in the batch that deletes it. The
-- index reads it as it empties the space, however late that is.
CREATE TABLE space_end (
  space_id  TEXT    NOT NULL PRIMARY KEY,
  person_id TEXT    NOT NULL,
  choice    TEXT    NOT NULL CHECK (choice IN ('move', 'delete')),
  -- For `move`: where to.
  to_space  TEXT,
  -- For `delete`: which count at the index they agreed to, and how many files it was.
  ticket    TEXT,
  files     INTEGER,
  ended_at  INTEGER NOT NULL,
  -- When the index said every file had gone where it belongs.
  done_at   INTEGER
);
CREATE INDEX space_end_open ON space_end (person_id) WHERE done_at IS NULL;

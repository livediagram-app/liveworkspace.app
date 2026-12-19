-- A team's Google Drive mirror (liveworkspace/docs/specs/005-drive/drive.md "A team's mirror"): one row per team whose
-- work is mirrored, set and cleared by the Drive service with its key (`/app/teams/:id/drive`), each change written
-- in the same batch as its team audit row. After a write, the index reads it by primary key for the teams the write
-- touched, and signals only those, so a team with no mirror costs nothing. Only adds a table.
CREATE TABLE drive_teams (
  team_id TEXT    PRIMARY KEY,
  -- When it was first set.
  since   INTEGER NOT NULL
);

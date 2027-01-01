-- A person's own space (liveworkspace/docs/specs/003-accounts/own-space.md): which space a request by them means when it
-- names none, kept here so a write never asks accounts. No row: their work is still in the old form (their own scope
-- `p:<id>`, no team). Additive only; what converts an account is the job, never this file.
CREATE TABLE own_spaces (
  -- An account, or a guest.
  person_id    TEXT    NOT NULL PRIMARY KEY,
  -- Their own space now: the one made for them (`my_<person_id>`), or a new one once an admin took them out of it.
  space_id     TEXT    NOT NULL,
  -- When what they had moved into the space made for them; every row of theirs written since names its space.
  converted_at INTEGER NOT NULL
);
CREATE INDEX own_spaces_space ON own_spaces (space_id);

-- What each row converted said before, so an account can be put back (own-space-runbook.md). Written in the batch that
-- changes the row; a row goes when its account is put back, or closes.
CREATE TABLE own_space_undo (
  person_id TEXT NOT NULL,
  -- `item` or `folder`.
  what      TEXT NOT NULL CHECK (what IN ('item', 'folder')),
  row_id    TEXT NOT NULL,
  owner_id  TEXT NOT NULL,
  team_id   TEXT,
  scope     TEXT NOT NULL,
  PRIMARY KEY (person_id, what, row_id)
);

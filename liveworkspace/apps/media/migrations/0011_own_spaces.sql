-- A person's own space (liveworkspace/docs/specs/006-media/media.md "A person's own space"). Additive only: what
-- converts an account is the job in accounts, never this file.
--
-- Which space is each person's own. `converted_at` is null while their gallery is still kept under their bare account id
-- (`x`); set, it is the space's (`team:my_x`).
CREATE TABLE IF NOT EXISTS own_spaces (
  person_id    TEXT NOT NULL PRIMARY KEY,
  space_id     TEXT NOT NULL,
  converted_at INTEGER
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS own_spaces_space_idx ON own_spaces (space_id);

-- The account whose personal gallery or library a row came from: only that person sees it when browsing. Null: everyone
-- in its space does.
ALTER TABLE images ADD COLUMN private_to TEXT;
ALTER TABLE library_items ADD COLUMN private_to TEXT;

-- What each converted row said before, so an account can be put back. Written in the batch that changes the row; gone when
-- the account is put back or closes.
CREATE TABLE IF NOT EXISTS own_space_undo (
  person_id TEXT NOT NULL,
  what      TEXT NOT NULL CHECK (what IN ('image', 'library')),
  row_id    TEXT NOT NULL,
  -- An image's old owner; a Library item's old scope and scope_id.
  scope     TEXT,
  owner     TEXT NOT NULL,
  PRIMARY KEY (person_id, what, row_id)
) WITHOUT ROWID;

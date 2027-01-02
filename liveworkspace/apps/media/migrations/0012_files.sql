-- Files in the Explorer (liveworkspace/docs/specs/006-media/files.md "Storage"). Additive only: nothing that was here
-- changes, and the code before this one never reads it. A table of their own, so nothing that reads or sweeps `images`
-- (the gallery, references, the daily unused-image sweep) can ever come to a file.

CREATE TABLE files (
  -- The item's id in the index.
  id           TEXT    NOT NULL PRIMARY KEY,
  -- Where its bytes are in the bucket: random, never in an address, and another for each try at the upload.
  storage_key  TEXT    NOT NULL UNIQUE,
  -- The space whose File Storage it counts against, as a gallery is named: `team:<space>`, a person's own included.
  owner        TEXT    NOT NULL,
  uploader     TEXT    NOT NULL,
  -- `uploading`: its bytes are on their way, its size what was declared. `stored`: every byte is here, its item not known
  -- to be made. `kept`: it has its item.
  state        TEXT    NOT NULL CHECK (state IN ('uploading', 'stored', 'kept')),
  byte_size    INTEGER NOT NULL,
  -- From its first bytes (@liveworkspace/files sniff.ts): what it is served as, and which viewer opens it.
  content_type TEXT    NOT NULL DEFAULT 'application/octet-stream',
  file_group   TEXT    NOT NULL DEFAULT 'other',
  -- What it was called as it was sent and where it was to go, for the item made once its bytes are here.
  name         TEXT    NOT NULL,
  folder_id    TEXT,
  -- Its size in pixels, its length, its pages (JSON, readFileMeta).
  meta         TEXT    NOT NULL DEFAULT '{}',
  -- When its thumbnail was made, and the thumbnail's type; null for none.
  thumb_at     INTEGER,
  thumb_type   TEXT,
  created_at   INTEGER NOT NULL
);
CREATE INDEX files_owner_idx ON files (owner, state, created_at, byte_size);
CREATE INDEX files_waiting_idx ON files (created_at) WHERE state <> 'kept';

-- Bytes to delete from the bucket: written in the same batch as the row that named them goes, so a delete that fails, or a
-- try that lands after a later one took its place, leaves nothing behind.
CREATE TABLE file_drops (
  storage_key TEXT    NOT NULL PRIMARY KEY,
  at          INTEGER NOT NULL
) WITHOUT ROWID;
CREATE INDEX file_drops_at_idx ON file_drops (at);

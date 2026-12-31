-- Pictures follow their file (liveworkspace/docs/specs/006-media/media.md "Pictures follow their file").
--
-- What a document names and what it holds, where the two differ: its content says `image_id`, and it shows `held_id`,
-- the copy its space keeps. The file itself is never rewritten. No app: a file that moves is the index's, whose ids are
-- one set across the apps, and an app may show another's file.
CREATE TABLE IF NOT EXISTS moved_refs (
  document TEXT NOT NULL,
  image_id TEXT NOT NULL,
  held_id  TEXT NOT NULL,
  PRIMARY KEY (document, image_id)
) WITHOUT ROWID;

-- The one row that keeps the place in the index's list of moves (`after_at`, `after_id`), the one run at a time
-- (`lease_until`, `kicks`) and the one-time walk of older pictures (`walk_*`).
CREATE TABLE IF NOT EXISTS picture_moves (
  id               INTEGER PRIMARY KEY CHECK (id = 1),
  after_at         INTEGER NOT NULL DEFAULT 0,
  after_id         TEXT    NOT NULL DEFAULT '',
  lease_until      INTEGER NOT NULL DEFAULT 0,
  kicks            INTEGER NOT NULL DEFAULT 0,
  walk_started_at  INTEGER,
  walk_cursor      TEXT    NOT NULL DEFAULT '',
  walk_finished_at INTEGER
);

-- When a picture came to its gallery with a file (null: uploaded there), and when its gallery let it go (its owner is
-- then `left:<gallery>`).
ALTER TABLE images ADD COLUMN arrived_at INTEGER;
ALTER TABLE images ADD COLUMN left_at INTEGER;

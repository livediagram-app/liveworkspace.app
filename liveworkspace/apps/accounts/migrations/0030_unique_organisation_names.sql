-- Organisation names are unique (liveworkspace/docs/specs/003-accounts/organisations.md "Organisation names are unique",
-- Work Tracker 1753): compared ignoring case, accents and extra spaces, held by a unique index on the name's key over
-- live organisations. Written by hand, like 0029.
--
-- The key is the accounts Worker's (`organisationNameKey`: NFKD, accents dropped, lower case, spaces collapsed). SQL
-- can't fold accents, so here only plain-ASCII names are keyed (lower case, spaces collapsed, trimmed: the Worker's
-- answer for those names); the rest are keyed by the Worker's keying pass right after (its frequent cron, and before any
-- name check), which renames one that clashes the same way.
--
-- Existing duplicates are kept and never merged: the first of each name (by createdAt, then id) keeps it, each later
-- one is renamed "<name> (n)", its admins are told and its audit log records the rename. A later one whose new name is
-- taken or too long is left unkeyed, for the Worker's pass to rename.

-- The name's key; null until keyed (and for a deleted organisation, which the index leaves out anyway).
ALTER TABLE organisation ADD COLUMN nameKey TEXT;

-- What an organisation's admins and the people asking it are told (organisations.md "Telling people"), shown in their
-- Inbox until dismissed, kept 90 days. Names are as they were when it happened.
CREATE TABLE organisation_notice (
  id               TEXT    NOT NULL PRIMARY KEY,
  userId           TEXT    NOT NULL REFERENCES "user" (id) ON DELETE CASCADE,
  kind             TEXT    NOT NULL
                   CHECK (kind IN ('request_declined', 'request_approved', 'team_moved_out', 'renamed_duplicate')),
  organisationId   TEXT,
  organisationName TEXT    NOT NULL,
  teamId           TEXT,
  teamName         TEXT,
  -- renamed_duplicate: the name it had.
  previousName     TEXT,
  createdAt        INTEGER NOT NULL,
  dismissedAt      INTEGER
);
CREATE INDEX organisation_notice_user_idx ON organisation_notice (userId, createdAt) WHERE dismissedAt IS NULL;
CREATE INDEX organisation_notice_age_idx ON organisation_notice (createdAt);

-- Every live plain-ASCII organisation, its key, and its place among those with the same key. A working table, dropped
-- at the end. The seven nested replaces collapse a run of up to 128 spaces (names are at most 80 characters).
CREATE TABLE organisation_name_rank AS
  SELECT id, name, k, ROW_NUMBER() OVER (PARTITION BY k ORDER BY createdAt, id) AS n
  FROM (
    SELECT id, name, createdAt,
           lower(trim(replace(replace(replace(replace(replace(replace(replace(name,
             '  ', ' '), '  ', ' '), '  ', ' '), '  ', ' '), '  ', ' '), '  ', ' '), '  ', ' '))) AS k
    FROM organisation
    WHERE deletedAt IS NULL AND name NOT GLOB '*[^ -~]*'
  );

-- The first of each name keeps it.
UPDATE organisation SET nameKey = (SELECT r.k FROM organisation_name_rank r WHERE r.id = organisation.id)
WHERE id IN (SELECT id FROM organisation_name_rank WHERE n = 1);

-- Each later one is renamed "<name> (n)" where that name is free (no first holds its key) and fits 80 characters.
-- Two renamed ones never share a key: each ends in its own " (n)" after its own name's key.
CREATE TABLE organisation_name_fix AS
  SELECT r.id, r.name AS previousName, trim(r.name) || ' (' || r.n || ')' AS name,
         r.k || ' (' || r.n || ')' AS k
  FROM organisation_name_rank r
  WHERE r.n > 1
    AND length(trim(r.name) || ' (' || r.n || ')') <= 80
    AND NOT EXISTS (SELECT 1 FROM organisation_name_rank f WHERE f.n = 1 AND f.k = r.k || ' (' || r.n || ')');

UPDATE organisation
SET name = (SELECT f.name FROM organisation_name_fix f WHERE f.id = organisation.id),
    nameKey = (SELECT f.k FROM organisation_name_fix f WHERE f.id = organisation.id),
    updatedAt = CAST(strftime('%s', 'now') AS INTEGER) * 1000
WHERE id IN (SELECT id FROM organisation_name_fix);

-- Its admins are told, in their Inbox.
INSERT INTO organisation_notice (id, userId, kind, organisationId, organisationName, previousName, createdAt)
  SELECT 'renamed:' || f.id || ':' || a.userId, a.userId, 'renamed_duplicate', f.id, f.name, f.previousName,
         CAST(strftime('%s', 'now') AS INTEGER) * 1000
  FROM organisation_name_fix f JOIN organisation_admin a ON a.organisationId = f.id;

-- Its audit log records the rename (the event the Worker's renames write: `renamed`, `from`, `reason`).
INSERT OR IGNORE INTO index_events_outbox (id, body, createdAt)
  SELECT 'organisation_changed:' || f.id || ':renamed:0030',
         json_object(
           'id', 'organisation_changed:' || f.id || ':renamed:0030',
           'type', 'organisation_changed',
           'actorId', NULL,
           'actorName', NULL,
           'title', f.name,
           'detail', json_object('teamId', f.id, 'change', 'renamed', 'from', f.previousName,
                                 'reason', 'duplicate_name'),
           'at', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
         CAST(strftime('%s', 'now') AS INTEGER) * 1000
  FROM organisation_name_fix f;

DROP TABLE organisation_name_fix;
DROP TABLE organisation_name_rank;

-- No two live organisations share a key. A deleted or merged one's name is free again.
CREATE UNIQUE INDEX organisation_name_key_uq ON organisation (nameKey)
  WHERE deletedAt IS NULL AND nameKey IS NOT NULL;
-- The Worker's keying pass: live organisations not yet keyed, oldest first.
CREATE INDEX organisation_unkeyed_idx ON organisation (createdAt, id)
  WHERE deletedAt IS NULL AND nameKey IS NULL;

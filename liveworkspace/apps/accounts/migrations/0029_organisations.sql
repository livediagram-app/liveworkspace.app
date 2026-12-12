-- Organisations (liveworkspace/docs/specs/003-accounts/organisations.md, Work Tracker 1540): a parent for teams with one
-- place to run them and pay for them. Every team belongs to exactly one organisation; an organisation has admins, and
-- its members are the people in its teams. Written by hand, like 0002.
--
-- Every existing team moves into an organisation of its own, named by the team's free-text organisation line (or the
-- team's name when it has none), and the team's joined admins become that organisation's admins. Nothing is lost: the
-- team, its members, its line and its rows stay as they were; only `team.organisationId` is filled in.

-- An organisation. Deleting one (merged into another) leaves a tombstone, `deletedAt`, and where it went.
CREATE TABLE organisation (
  id         TEXT    NOT NULL PRIMARY KEY,
  name       TEXT    NOT NULL,
  createdAt  INTEGER NOT NULL,
  updatedAt  INTEGER NOT NULL,
  deletedAt  INTEGER,
  -- The organisation this one was merged into, once it was.
  mergedInto TEXT    REFERENCES organisation (id)
);

-- An organisation's admins. Its members are not rows: they are the joined people of its teams. An admin need not be
-- in any team. An organisation never loses its last admin (the write that removes one checks it).
CREATE TABLE organisation_admin (
  organisationId TEXT    NOT NULL REFERENCES organisation (id),
  userId         TEXT    NOT NULL REFERENCES "user" (id) ON DELETE CASCADE,
  createdAt      INTEGER NOT NULL,
  PRIMARY KEY (organisationId, userId)
) WITHOUT ROWID;
CREATE INDEX organisation_admin_user_idx ON organisation_admin (userId);

-- The team's organisation. Null only for a row made before this migration and not yet filled in below.
ALTER TABLE team ADD COLUMN organisationId TEXT REFERENCES organisation (id);
CREATE INDEX team_organisation_idx ON team (organisationId) WHERE deletedAt IS NULL;

-- A request an organisation's admins answer: a member asking to join one of its teams (`join_team`), or a team's admin
-- asking for their team to move into it (`add_team`). One open request per kind, team and person.
CREATE TABLE organisation_request (
  id             TEXT    NOT NULL PRIMARY KEY,
  organisationId TEXT    NOT NULL REFERENCES organisation (id),
  kind           TEXT    NOT NULL CHECK (kind IN ('join_team', 'add_team')),
  teamId         TEXT    NOT NULL REFERENCES team (id),
  userId         TEXT    NOT NULL REFERENCES "user" (id) ON DELETE CASCADE,
  status         TEXT    NOT NULL CHECK (status IN ('open', 'accepted', 'refused')),
  createdAt      INTEGER NOT NULL,
  answeredAt     INTEGER,
  answeredBy     TEXT
);
CREATE INDEX organisation_request_open_idx ON organisation_request (organisationId, createdAt)
  WHERE status = 'open';
CREATE UNIQUE INDEX organisation_request_open_uq ON organisation_request (kind, teamId, userId)
  WHERE status = 'open';
CREATE INDEX organisation_request_user_idx ON organisation_request (userId);

-- Every existing team, deleted ones too, into an organisation of its own. The organisation's id is the team's with a
-- prefix, so the move is repeatable and names no random value.
INSERT INTO organisation (id, name, createdAt, updatedAt, deletedAt)
  SELECT 'org_' || id, COALESCE(NULLIF(TRIM(organisation), ''), name), createdAt, createdAt, deletedAt
  FROM team WHERE organisationId IS NULL;
UPDATE team SET organisationId = 'org_' || id WHERE organisationId IS NULL;
INSERT OR IGNORE INTO organisation_admin (organisationId, userId, createdAt)
  SELECT t.organisationId, m.userId, m.createdAt
  FROM team_member m JOIN team t ON t.id = m.teamId
  WHERE m.role = 'admin' AND m.status = 'joined' AND m.userId IS NOT NULL AND t.deletedAt IS NULL;

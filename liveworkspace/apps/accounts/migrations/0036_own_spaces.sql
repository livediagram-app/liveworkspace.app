-- A person's own space is an ordinary one (liveworkspace/docs/specs/003-accounts/own-space.md). Additive only: applying
-- this changes nothing for anyone, as every switch below starts off.

-- The mark: 1 for a space made for a person. It is in no organisation, and can't be deleted yet.
ALTER TABLE team ADD COLUMN madeForPerson INTEGER NOT NULL DEFAULT 0;

-- Which space is someone's own: the one a request that names none means. An account's or a guest's; no row until theirs is
-- an ordinary space.
CREATE TABLE own_space (
  person_id    TEXT    NOT NULL PRIMARY KEY,
  space_id     TEXT    NOT NULL,
  -- 0: made before the person had a name, so still "My Space", and it takes the first one they give.
  named        INTEGER NOT NULL DEFAULT 1,
  made_at      INTEGER NOT NULL,
  -- From when the other services may move what is theirs into it: at once for a new account; for one that had tokens
  -- before it did, once those have run out. NULL: the conversion job says when.
  ready_at     INTEGER,
  -- When every service had taken it as it is now. NULL: they are to be told (again).
  told_at      INTEGER,
  -- Its new name, for someone who had a My Work before: since when, and when they closed the notice.
  renamed_at   INTEGER,
  name_seen_at INTEGER
);
CREATE INDEX own_space_space ON own_space (space_id);
CREATE INDEX own_space_untold ON own_space (ready_at) WHERE told_at IS NULL;

-- What is turned on (own-space-runbook.md): `signups`, `guests` and `job`. No row is off, so turning one off is one
-- statement and no deploy.
CREATE TABLE own_space_switch (
  name        TEXT    NOT NULL PRIMARY KEY CHECK (name IN ('signups', 'guests', 'job')),
  is_on       INTEGER NOT NULL DEFAULT 0,
  changed_at  INTEGER NOT NULL,
  -- The job's: one run at a time.
  lease_until INTEGER
);

-- The conversion job: one row an account asked for, which keeps its place through a crash.
CREATE TABLE own_space_job (
  person_id   TEXT    NOT NULL PRIMARY KEY,
  action      TEXT    NOT NULL DEFAULT 'convert' CHECK (action IN ('convert', 'dry_run', 'put_back')),
  state       TEXT    NOT NULL DEFAULT 'queued'
                CHECK (state IN ('queued', 'waiting', 'converting', 'done', 'counted', 'put_back', 'failed', 'cleared')),
  queued_at   INTEGER NOT NULL,
  -- When its space was made, which the wait for older tokens runs from.
  made_at     INTEGER,
  finished_at INTEGER,
  -- What the services counted, as JSON.
  before      TEXT,
  after       TEXT,
  -- How long its steps took, the wait apart.
  ms          INTEGER NOT NULL DEFAULT 0,
  tries       INTEGER NOT NULL DEFAULT 0,
  error       TEXT,
  -- The name its shared My Work had, for putting it back.
  old_name    TEXT
);
CREATE INDEX own_space_job_state ON own_space_job (state, queued_at);

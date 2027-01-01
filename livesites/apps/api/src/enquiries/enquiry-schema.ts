// The tables Enquiries are kept in (docs/specs/040-publishing/blueprints/enquiries.md "Tables"), a step of the site's
// own schema (site-room/site-schema.ts). No trigger and no outbox key: a kept answer is no edit of the site. Nothing that
// copies, exports or snapshots a site names these tables, and nothing may start to.
export const ENQUIRY_SCHEMA = `
CREATE TABLE IF NOT EXISTS enquiries (
  id           TEXT    PRIMARY KEY,
  section      TEXT    NOT NULL,
  page         TEXT    NOT NULL,
  at           INTEGER NOT NULL,
  answers      TEXT    NOT NULL,
  state        TEXT    NOT NULL CHECK (state IN ('new', 'unsent', 'sent')),
  reason       TEXT    NULL,
  places       TEXT    NOT NULL DEFAULT '{}',
  rules        TEXT    NOT NULL DEFAULT '{}',
  tries        INTEGER NOT NULL DEFAULT 1,
  raised_at    INTEGER NOT NULL,
  retry_at     INTEGER NULL,
  replied_at   INTEGER NULL,
  replied_by   TEXT    NULL,
  delete_after INTEGER NOT NULL
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS enquiries_by_at ON enquiries (at, id);
CREATE INDEX IF NOT EXISTS enquiries_by_state ON enquiries (state, raised_at);
CREATE INDEX IF NOT EXISTS enquiries_by_retry ON enquiries (retry_at) WHERE retry_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS enquiries_by_end ON enquiries (delete_after);
CREATE TABLE IF NOT EXISTS enquiry_forms (
  section TEXT    PRIMARY KEY,
  rule    TEXT    NOT NULL,
  at      INTEGER NOT NULL,
  moved   INTEGER NOT NULL DEFAULT 0,
  seen    INTEGER NOT NULL DEFAULT 0
) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS enquiry_notes (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
) WITHOUT ROWID;
`;

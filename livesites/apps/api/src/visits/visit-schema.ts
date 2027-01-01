// The counts' tables (docs/specs/040-publishing/blueprints/site-dashboard.md "Tables"), a step of the site's own schema
// (site-room/site-schema.ts): daily totals, never a row for a visitor. They sit apart from the site's content, so a
// count is not an edit: nothing is saved, synced, copied or sent to the index for one.
export const VISIT_SCHEMA = `
CREATE TABLE IF NOT EXISTS visit_pages (
  day    TEXT    NOT NULL,
  page   TEXT    NOT NULL,
  views  INTEGER NOT NULL,
  visits INTEGER NOT NULL,
  PRIMARY KEY (day, page)
) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS visit_referrers (
  day    TEXT    NOT NULL,
  page   TEXT    NOT NULL,
  name   TEXT    NOT NULL,
  visits INTEGER NOT NULL,
  PRIMARY KEY (day, page, name)
) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS answer_totals (
  section TEXT    PRIMARY KEY,
  answers INTEGER NOT NULL
) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS answers_seen (
  person  TEXT    NOT NULL,
  section TEXT    NOT NULL,
  seen    INTEGER NOT NULL,
  PRIMARY KEY (person, section)
) WITHOUT ROWID;
`;

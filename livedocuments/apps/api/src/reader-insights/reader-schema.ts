// Reader Insights' tables (docs/specs/012-collaboration/reader-insights.md "What is recorded"; blueprint RI1), schema
// step 27 of the document's SQLite (document-schema.ts). Every statement is IF NOT EXISTS, so a room that already ran
// it runs it harmlessly. They live in the document's own storage, so a document deleted for good takes them with it.
//
// `reader_views` is one open: `kind` says what may be kept of its reader (RI2): a `named` reader's account id in
// `person`; an `anonymous` reader's one-way hash in `reader_key` (or none); a `private` reader nothing at all, and no
// pages. `reader_view_pages` is each page an open counted and its time. `reader_insights` is the switch: no row is on.

export const READER_INSIGHTS_SCHEMA = `
CREATE TABLE IF NOT EXISTS reader_views (
  id          TEXT    PRIMARY KEY,
  kind        TEXT    NOT NULL CHECK (kind IN ('named', 'anonymous', 'private')),
  person      TEXT    NULL,
  reader_key  TEXT    NULL,
  opened_at   INTEGER NOT NULL,
  seen_at     INTEGER NOT NULL,
  ended       INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS reader_views_by_opened ON reader_views (opened_at);

CREATE TABLE IF NOT EXISTS reader_view_pages (
  view_id  TEXT    NOT NULL REFERENCES reader_views (id) ON DELETE CASCADE,
  tab_id   TEXT    NOT NULL,
  page_id  TEXT    NOT NULL,
  ms       INTEGER NOT NULL,
  PRIMARY KEY (view_id, tab_id, page_id)
);
CREATE INDEX IF NOT EXISTS reader_view_pages_by_page ON reader_view_pages (tab_id, page_id);

CREATE TABLE IF NOT EXISTS reader_insights (
  id   INTEGER PRIMARY KEY CHECK (id = 1),
  on_  INTEGER NOT NULL
);
`;

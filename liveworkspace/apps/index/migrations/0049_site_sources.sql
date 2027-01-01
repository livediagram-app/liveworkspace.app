-- Site sources (liveworkspace/docs/specs/004-index/site-sources.md, Work Tracker 2112): which items, and folders of
-- articles, a livesites site wants word of, for a rule of one author. A site with no rule that starts when connected
-- content changes has no row. `source_id` is an item's or a folder's id, so it references neither: a row whose source
-- has gone matches nothing and goes with the site's next push. `chain` is the chain of a rule's step that wrote to the
-- source, and `chain_at` when, so the save it makes never starts the site's rule again. One new table; nothing
-- existing changes.
CREATE TABLE site_sources (
  site_id   TEXT    NOT NULL REFERENCES items (id) ON DELETE CASCADE,
  source_id TEXT    NOT NULL,
  person_id TEXT    NOT NULL,
  chain     TEXT    NULL,
  chain_at  INTEGER NULL,
  PRIMARY KEY (site_id, source_id, person_id)
) WITHOUT ROWID;
-- A content save's lookup, by the item saved and the folder it is in.
CREATE INDEX site_sources_source ON site_sources (source_id);
-- A closed account's rows.
CREATE INDEX site_sources_person ON site_sources (person_id);

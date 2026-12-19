-- A suggested edit can be a removal (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "What an item pushes",
-- blueprints/inbox.md, Work Tracker 1856): liveknowledge pushes `kind: 'remove'` for an agent's suggestion with only a
-- before (Work Tracker 1680), and 0027_collab_suggestions.sql's CHECK took only `replace` and `append`. SQLite can't
-- change a CHECK in place, so `collab_suggestions` is rebuilt with the same columns and every row, its CHECK taking
-- `remove` too, and its two indexes made again as 0027 made them.
--
-- Nothing references `collab_suggestions`, so dropping the old table cascades nowhere; its own reference to `items`
-- is kept. Every statement is one plain INSERT ... SELECT or DDL. D1 runs the file as one transaction: all of it or none.

CREATE TABLE collab_suggestions_next (
  app           TEXT    NOT NULL,
  item_id       TEXT    NOT NULL REFERENCES items (id) ON DELETE CASCADE,
  tab_id        TEXT    NOT NULL,
  tab_name      TEXT    NOT NULL DEFAULT '',
  suggestion_id TEXT    NOT NULL,
  owner_id      TEXT    NULL,
  agent         TEXT    NOT NULL,
  reason        TEXT    NOT NULL DEFAULT '',
  kind          TEXT    NOT NULL CHECK (kind IN ('replace', 'append', 'remove')),
  before_text   TEXT    NOT NULL DEFAULT '',
  after_text    TEXT    NOT NULL,
  created_at    INTEGER NOT NULL,
  PRIMARY KEY (app, item_id, tab_id, suggestion_id)
);
INSERT INTO collab_suggestions_next (app, item_id, tab_id, tab_name, suggestion_id, owner_id, agent, reason, kind,
  before_text, after_text, created_at)
SELECT app, item_id, tab_id, tab_name, suggestion_id, owner_id, agent, reason, kind, before_text, after_text, created_at
FROM collab_suggestions;
DROP TABLE collab_suggestions;
ALTER TABLE collab_suggestions_next RENAME TO collab_suggestions;
-- The Inbox's read by person: the suggestions waiting on them by name, newest first; also the purge's and the
-- guest merge's range.
CREATE INDEX collab_suggestions_owner ON collab_suggestions (owner_id, created_at DESC);
-- The Inbox's read through the person's own items (`owner_id` null), and an item's own rows.
CREATE INDEX collab_suggestions_item ON collab_suggestions (item_id, owner_id, created_at DESC);

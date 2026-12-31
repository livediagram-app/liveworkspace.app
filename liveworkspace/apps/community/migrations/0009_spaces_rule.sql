-- Any member of a space publishes its files, and an organisation can turn that off (liveworkspace/docs/specs/
-- 007-community/community.md "Who may publish, edit and remove"). Additive: a Worker from before it writes neither column.

-- Whether the spaces' rule holds for the post: 1 once it was published under it, or checked under it while listed. Every
-- post there is starts at 0, so one closed because its file moved into a team before the rule stays closed until somebody
-- publishes it again ("Posts closed before this rule").
ALTER TABLE posts ADD COLUMN space_rule INTEGER NOT NULL DEFAULT 0;

-- The organisation of the team its document is in, or null: opaque, never in a public answer.
ALTER TABLE posts ADD COLUMN organisation TEXT NULL;

-- What accounts last said of an organisation's Community publishing. Every public read leaves out the posts of one that
-- is off, so turning it off or on is this one row, whatever the organisation's size. `changed_at` is accounts' own time
-- for the answer: an older answer never replaces a newer one.
CREATE TABLE organisations (
  id             TEXT    PRIMARY KEY,
  publishing_off INTEGER NOT NULL,
  changed_at     INTEGER NOT NULL
) WITHOUT ROWID;

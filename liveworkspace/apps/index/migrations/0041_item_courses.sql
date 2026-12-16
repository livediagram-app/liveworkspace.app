-- Courses in the Inbox (src/courses.ts; liveworkspace/docs/specs/004-index/one-explorer-contracts.md "What an item
-- pushes" and "Inbox"; liveknowledge's Courses): a knowledgebase pushes its whole set of open courses
-- (`PUT /app/items/:id/courses`, at most 50), which replaces its rows here. `item_course_audience` is whom each asks,
-- one row a member: a person's id (a `people` course) or a team's scope (`t:<team id>`: the item's team for
-- `everyone`, each team of its organisation for `organisation`), so "my courses" walks an index on the member with
-- the reader's id and team scopes. `item_course_learners` is who started each, and how far. All go with the item.
-- Only adds tables. Written by hand.
CREATE TABLE item_courses (
  item_id   TEXT    NOT NULL REFERENCES items (id) ON DELETE CASCADE,
  course_id TEXT    NOT NULL,
  app       TEXT    NOT NULL,
  title     TEXT    NOT NULL,
  steps     INTEGER NOT NULL,
  due_at    INTEGER,
  audience  TEXT    NOT NULL,
  -- `{id, name}` of who asked, as JSON; null for none.
  asked_by  TEXT,
  asked_at  INTEGER NOT NULL,
  PRIMARY KEY (item_id, course_id)
);

CREATE TABLE item_course_audience (
  member    TEXT    NOT NULL,
  item_id   TEXT    NOT NULL,
  course_id TEXT    NOT NULL,
  asked_at  INTEGER NOT NULL,
  PRIMARY KEY (member, item_id, course_id),
  FOREIGN KEY (item_id, course_id) REFERENCES item_courses (item_id, course_id) ON DELETE CASCADE
);
CREATE INDEX item_course_audience_asked ON item_course_audience (member, asked_at DESC);
CREATE INDEX item_course_audience_course ON item_course_audience (item_id, course_id);

CREATE TABLE item_course_learners (
  item_id    TEXT    NOT NULL,
  course_id  TEXT    NOT NULL,
  person_id  TEXT    NOT NULL,
  done       INTEGER NOT NULL,
  total      INTEGER NOT NULL,
  started_at INTEGER NOT NULL,
  passed_at  INTEGER,
  PRIMARY KEY (item_id, course_id, person_id),
  FOREIGN KEY (item_id, course_id) REFERENCES item_courses (item_id, course_id) ON DELETE CASCADE
);
CREATE INDEX item_course_learners_person ON item_course_learners (person_id);

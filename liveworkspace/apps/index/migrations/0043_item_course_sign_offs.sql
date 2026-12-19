-- Sign-offs in the Inbox (src/courses.ts; liveworkspace/docs/specs/004-index/one-explorer-contracts.md "What an item
-- pushes" and "Inbox", "Sign-offs"; liveknowledge's courses.md "Sign-off", Work Tracker 1880): a knowledgebase's
-- courses push carries each Sign-off waiting on its signer, and the signer's Inbox lists it until it is answered. One
-- row a waiting ask (a question and the learner who asked), going with its course by the foreign key, so the push that
-- replaces the item's courses replaces these too. "Waiting on me" walks an index on the signer.
-- Only adds a table. Written by hand.
CREATE TABLE item_course_sign_offs (
  item_id      TEXT    NOT NULL,
  course_id    TEXT    NOT NULL,
  question_id  TEXT    NOT NULL,
  learner_id   TEXT    NOT NULL,
  step_id      TEXT    NOT NULL,
  learner_name TEXT    NOT NULL,
  signer_id    TEXT    NOT NULL,
  what         TEXT    NOT NULL,
  asked_at     INTEGER NOT NULL,
  PRIMARY KEY (item_id, course_id, question_id, learner_id),
  FOREIGN KEY (item_id, course_id) REFERENCES item_courses (item_id, course_id) ON DELETE CASCADE
);
CREATE INDEX item_course_sign_offs_signer ON item_course_sign_offs (signer_id, asked_at DESC);
CREATE INDEX item_course_sign_offs_learner ON item_course_sign_offs (learner_id);

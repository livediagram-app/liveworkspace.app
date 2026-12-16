-- A course's description, for a team's and an organisation's Courses tab (src/space-courses.ts;
-- liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Courses in a space"): what the course covers, cut to
-- 500 characters, null for none. Pushed with the course (`PUT /app/items/:id/courses`). Only adds a column. Written by
-- hand.
ALTER TABLE item_courses ADD COLUMN description TEXT;

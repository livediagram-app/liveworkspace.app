// Courses in the Inbox (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "What an item pushes" and
// "Inbox"; liveknowledge/docs/specs/030-knowledgebase/courses.md "Where it shows"): a knowledgebase pushes its whole
// set of open courses (`PUT /app/items/:id/courses`), each with whom it asks and who has started it; the Inbox read
// answers each course whose audience holds the reader and that they have not passed.

import type { App } from './constants';

/** The most courses one push carries. */
export const COURSES_PUSH_MAX = 50;
/** The most people a `people` course names. */
export const COURSE_PEOPLE_MAX = 200;
/** The most learners one course carries (newest first). */
export const COURSE_LEARNERS_MAX = 2_000;
/** The most pages a course has. */
export const COURSE_STEPS_MAX = 60;
/** A course's title as the index keeps it, at most. */
export const COURSE_TITLE_MAX = 120;
/** The name of whoever asked, as the index keeps it, at most. */
export const COURSE_ASKER_NAME_MAX = 80;

/** Whom a course asks: the item's team's members, the people it names, or every member of every team of the item's
 *  team's organisation (which the index reads, as the app cannot see it). */
export const COURSE_AUDIENCES = ['everyone', 'people', 'organisation'] as const;
export type CourseAudience = (typeof COURSE_AUDIENCES)[number];

export const isCourseAudience = (value: unknown): value is CourseAudience =>
  typeof value === 'string' && (COURSE_AUDIENCES as readonly string[]).includes(value);

/** One person who started a course: their pages done of `total`, and when they passed, once they have. */
export type CourseLearnerPush = {
  personId: string;
  done: number;
  total: number;
  startedAt: number;
  passedAt?: number;
};

/** One open course as an item pushes it. */
export type CoursePush = {
  id: string;
  title: string;
  steps: number;
  dueAt?: number;
  audience: CourseAudience;
  /** For `people`: 1 to COURSE_PEOPLE_MAX distinct account ids. */
  people?: string[];
  /** Who opened the course or last pressed Remind. */
  askedBy?: { id: string; name: string };
  /** When they did: a later `askedAt` asks again. */
  askedAt: number;
  learners: CourseLearnerPush[];
};

/** One course as the Inbox read answers it to someone it asks. `id` is the row's (`<itemId>:<courseId>`); `done` the
 *  reader's own pages done, 0 before they start. */
export type InboxCourse = {
  id: string;
  app: App;
  itemId: string;
  itemTitle: string;
  itemTeamId: string | null;
  courseId: string;
  title: string;
  steps: number;
  done: number;
  dueAt?: number;
  askedBy?: { id: string; name: string };
  askedAt: number;
};

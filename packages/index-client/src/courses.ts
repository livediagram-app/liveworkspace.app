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

/** The most waiting sign-offs one course carries (oldest ask first). */
export const COURSE_SIGN_OFFS_MAX = 500;
/** What a Sign-off's signer confirms, as the index keeps it, at most. */
export const COURSE_SIGN_OFF_WHAT_MAX = 300;
/** A learner's name on a sign-off, as the index keeps it, at most. */
export const COURSE_LEARNER_NAME_MAX = 80;

/** One Sign-off waiting on its signer (liveknowledge's courses.md "Sign-off"): the question and the page (`stepId`)
 *  it is on, the learner who asked and their name, who signs, what they confirm, and when it was asked. */
export type CourseSignOffPush = {
  questionId: string;
  stepId: string;
  learnerId: string;
  learnerName: string;
  signerId: string;
  what: string;
  askedAt: number;
};

/** One open course as an item pushes it. */
export type CoursePush = {
  id: string;
  title: string;
  /** What it covers, cut to COURSE_DESCRIPTION_MAX; absent for none. */
  description?: string;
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
  /** The sign-offs waiting on their signers, at most COURSE_SIGN_OFFS_MAX; absent for none. */
  signOffs?: CourseSignOffPush[];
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

/** One Sign-off waiting on the reader, as the Inbox read answers it to its signer. `id` is the row's
 *  (`<itemId>:<courseId>:<questionId>:<learnerId>`). */
export type InboxSignOff = {
  id: string;
  app: App;
  itemId: string;
  itemTitle: string;
  itemTeamId: string | null;
  courseId: string;
  courseTitle: string;
  stepId: string;
  questionId: string;
  learnerId: string;
  learnerName: string;
  what: string;
  askedAt: number;
};

// ---- A space's Courses tab (one-explorer-contracts.md "Courses in a space") ----

/** The most courses one space's read answers. */
export const SPACE_COURSES_MAX = 200;
/** A course's description as the index keeps it, at most. */
export const COURSE_DESCRIPTION_MAX = 500;

/** Where a space's people are with one course. They don't overlap: once the due date has gone, everyone not passed is
 *  overdue (started or not); before it, each not passed is in progress (started) or not started. */
export type SpaceCourseCounts = {
  assigned: number;
  passed: number;
  inProgress: number;
  overdue: number;
  notStarted: number;
};

/** One course as a team's or an organisation's Courses tab shows it. */
export type SpaceCourse = {
  /** The knowledgebase it is in, for its link. */
  item: { id: string; title: string; app: App };
  course: string;
  title: string;
  description?: string;
  /** How many pages. */
  steps: number;
  dueAt?: number;
  audience: CourseAudience;
  /** For `people`: how many it names. */
  people?: number;
  /** The reader's own place in it, when it is theirs: pages done of `total`, and when they started and passed. */
  mine?: { done: number; total: number; startedAt?: number; passedAt?: number };
  /** The space's progress (its admins only): a team's people, or the organisation's. */
  counts?: SpaceCourseCounts;
  /** An organisation's admins only: the same, team by team. */
  teams?: ({ id: string; name: string } & SpaceCourseCounts)[];
};

/** `GET /space-courses?team=<id>`, `?organisation=<id>` or `?own=1`. */
export type SpaceCourses = {
  courses: SpaceCourse[];
  /** Whether the reader runs the space (its progress then shown). */
  admin: boolean;
  /** The space's name, for "Everyone in <team>". */
  name: string;
};

/** A course's people as they stand: counted from the learners who started it among `assigned`, as of `now`. */
export function spaceCourseCounts(
  assigned: number,
  started: number,
  passed: number,
  dueAt: number | undefined,
  now: number,
): SpaceCourseCounts {
  const open = Math.max(0, assigned - passed);
  const late = dueAt !== undefined && dueAt < now;
  const inProgress = late ? 0 : Math.min(open, Math.max(0, started - passed));
  return {
    assigned,
    passed,
    inProgress,
    overdue: late ? open : 0,
    notStarted: late ? 0 : open - inProgress,
  };
}

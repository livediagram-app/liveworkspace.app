// Courses (liveknowledge/docs/specs/030-knowledgebase/courses.md): the view opened, courses made and asked again,
// questions written and drafted, pages done and courses passed, and the Results read. Every event is a count with a
// preset type. Part of the knowledgebase catalogue, re-exported from ./knowledge.

import type { MetricStack } from '../../_shared/metric-series';
import { chart } from '../../_shared/catalogue-helpers';
import { openedChart } from './opened';

export const COURSES_OPENED = openedChart(
  'Courses Opened',
  'The Courses view opened from the footer, to take a course or build one.',
  (t) => t === 'CoursesView',
);

export const COURSES_MODE = chart(
  'UI',
  'Used',
  'Courses Mode Switched',
  'Someone who can build switched the Courses view between Learn and Build.',
  { types: ['CoursesLearnMode', 'CoursesBuildMode'], rising: 'neutral' },
);

export const COURSES_MADE = chart(
  'UI',
  'Used',
  'Courses Made',
  'An Editor made a course, deleted one, or asked its learners again (Remind).',
  { types: ['CourseCreated', 'CourseDeleted', 'CourseReminded'] },
);

export const COURSE_QUESTIONS = chart(
  'UI',
  'Used',
  'Course Questions Written',
  'A question written from the Add a Question gallery, or drafted for review by Draft for Me.',
  { types: ['QuestionAdded', 'QuestionsDrafted'] },
);

export const COURSE_PROGRESS = chart(
  'UI',
  'Used',
  'Course Pages Done and Passed',
  "A learner finished a course's page (read it, or answered its questions), or passed the course.",
  { types: ['StepDone', 'CoursePassed'] },
);

export const COURSE_RESULTS = chart(
  'UI',
  'Used',
  'Course Results Used',
  'An Editor marked a Short Answer in Results, or exported the Results as CSV.',
  { types: ['ShortAnswerMarked', 'CourseExported'] },
);

export const COURSES: MetricStack = {
  stack: true,
  title: 'Courses',
  blurb:
    'Learning from the pages: courses made and asked of people, questions written by hand or drafted by AI, and pages done and courses passed.',
  members: [
    COURSES_OPENED,
    COURSES_MODE,
    COURSES_MADE,
    COURSE_QUESTIONS,
    COURSE_PROGRESS,
    COURSE_RESULTS,
  ],
  headline: [COURSES_MADE, COURSE_QUESTIONS, COURSE_PROGRESS],
};

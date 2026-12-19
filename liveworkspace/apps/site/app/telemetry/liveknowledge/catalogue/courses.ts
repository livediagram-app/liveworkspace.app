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

export const COURSES_ENTERED = chart(
  'UI',
  'Used',
  'Courses Entered',
  'A course opened from its card: to Study it, to Edit it, or to Preview it as a learner would.',
  { types: ['CourseStudied', 'CourseEdited', 'CoursePreviewed'], rising: 'neutral' },
);

export const COURSE_PARTS_OPENED = openedChart(
  'Course Panels Opened',
  "An Editor opened a course's Learners, Results or Configure.",
  (t) => t === 'CourseLearners' || t === 'CourseResults' || t === 'CourseConfigure',
);

export const COURSES_MADE = chart(
  'UI',
  'Used',
  'Courses Made',
  'An Editor made a course, copied one, opened one to learners or moved it back to Draft, changed its pages, deleted one, or asked its learners again (Remind).',
  {
    types: [
      'CourseCreated',
      'CourseDuplicated',
      'CourseOpenedToLearners',
      'CourseMovedToDraft',
      'CoursePagesChanged',
      'CourseDeleted',
      'CourseReminded',
    ],
  },
);

export const COURSE_QUESTIONS = chart(
  'UI',
  'Used',
  'Course Questions Written',
  'A question written from the Add a Question gallery, changed or deleted, or drafted for review by Draft for Me.',
  { types: ['QuestionAdded', 'QuestionEdited', 'QuestionDeleted', 'QuestionsDrafted'] },
);

export const COURSE_DRAFTS_REFUSED = chart(
  'UI',
  'Used',
  'Draft for Me Without a Draft',
  'Draft for Me came back with nothing: no AI here, no drafts left today, too little on the page, or the model failed.',
  {
    types: [
      'QuestionsDraftNoAi',
      'QuestionsDraftNoCredits',
      'QuestionsDraftTooLittle',
      'QuestionsDraftFailed',
    ],
    rising: 'bad',
  },
);

export const COURSE_ANSWERS = chart(
  'UI',
  'Used',
  'Course Questions Answered',
  'A learner answered a question (right, wrong, or waiting to be marked), asked for a Sign-off, tried again, or used Show Me to find the answer on the page.',
  {
    types: [
      'QuestionAnsweredRight',
      'QuestionAnsweredWrong',
      'QuestionAnsweredWaiting',
      'SignOffAsked',
      'QuestionRetried',
      'CoursePassageShown',
    ],
  },
);

export const COURSE_PROBLEM_RETRIED = chart(
  'UI',
  'Used',
  'Course Problems Retried',
  "Try Again pressed on a course that didn't load.",
  { types: ['CourseProblemRetried'], rising: 'bad' },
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
  'An Editor marked a Short Answer in Results, or exported the Results as CSV; or a signer signed off a Sign-off, or declined it.',
  { types: ['ShortAnswerMarked', 'CourseExported', 'SignedOff', 'SignOffDeclined'] },
);

export const COURSES: MetricStack = {
  stack: true,
  title: 'Courses',
  blurb:
    'Learning from the pages: courses made and asked of people, questions written by hand or drafted by AI, and pages done and courses passed.',
  members: [
    COURSES_OPENED,
    COURSES_ENTERED,
    COURSE_PARTS_OPENED,
    COURSES_MADE,
    COURSE_QUESTIONS,
    COURSE_DRAFTS_REFUSED,
    COURSE_ANSWERS,
    COURSE_PROGRESS,
    COURSE_RESULTS,
    COURSE_PROBLEM_RETRIED,
  ],
  headline: [COURSES_MADE, COURSE_QUESTIONS, COURSE_PROGRESS],
};

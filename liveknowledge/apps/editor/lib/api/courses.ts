// Courses from the editor (docs/specs/030-knowledgebase/courses.md): one request each through the knowledge funnel
// (lib/api/knowledge.ts), the refusals the interface words itself kept out of the failure report.
import type {
  AnswerResult,
  PreviewAnswerResult,
  AnswerSubmit,
  BuilderQuestion,
  CourseChange,
  CourseMine,
  CourseCreate,
  CourseResponse,
  CourseResultsResponse,
  CoursesResponse,
  CourseStep,
  DraftRequest,
  DraftResult,
  KnowledgePageReadResponse,
  MarkSubmit,
  QuestionChange,
  QuestionCreate,
  StepCheck,
} from '@liveknowledge/api-schema';
import { apiFetch, expectOk } from './core';
import { knowledgeHeaders, knowledgeSignal, knowledgeUrl, type KnowledgeCaller } from './knowledge';

const EXPECTED = new Set([
  'forbidden',
  'not_found',
  'invalid_change',
  'courses_full',
  'steps_full',
  'questions_full',
  'too_many_people',
  'course_needs_person',
  'not_open',
  'no_steps',
  'wrong_style',
  'not_signer',
  'not_waiting',
  'courses_too_fast',
  'reminded_today',
  'last_step',
  'audience_not_allowed',
]);
const expected = (code: string | null) => code !== null && EXPECTED.has(code);

const url = (documentId: string, path = '') =>
  knowledgeUrl(documentId, `courses${path ? `/${path}` : ''}`);
const one = (course: string, rest = '') => `${encodeURIComponent(course)}${rest ? `/${rest}` : ''}`;

/** How long a call the AI answers may take (Draft for Me, a Short Answer marked by AI): the model writes for
 *  longer than the knowledgebase's usual limit allows. */
export const COURSE_AI_TIMEOUT_MS = 90_000;

async function send<T>(
  who: KnowledgeCaller,
  method: string,
  target: string,
  action: string,
  body?: unknown,
  signal?: AbortSignal,
  timeoutMs?: number,
): Promise<T> {
  const res = await apiFetch(target, {
    method,
    headers: await knowledgeHeaders(who, body !== undefined),
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    signal: timeoutMs
      ? signal
        ? AbortSignal.any([signal, AbortSignal.timeout(timeoutMs)])
        : AbortSignal.timeout(timeoutMs)
      : knowledgeSignal(signal),
  });
  return expectOk<T>(res, action, expected);
}

export const apiCourses = (who: KnowledgeCaller, documentId: string, signal?: AbortSignal) =>
  send<CoursesResponse>(who, 'GET', url(documentId), 'read courses', undefined, signal);

export const apiCourse = (
  who: KnowledgeCaller,
  documentId: string,
  course: string,
  asBuild: boolean,
  signal?: AbortSignal,
) =>
  send<CourseResponse>(
    who,
    'GET',
    `${url(documentId, one(course))}${asBuild ? '?as=build' : ''}`,
    'read course',
    undefined,
    signal,
  );

export const apiCreateCourse = (
  who: KnowledgeCaller,
  documentId: string,
  title: string,
  description?: string,
) =>
  send<CourseResponse>(who, 'POST', url(documentId), 'create course', {
    title,
    ...(description ? { description } : {}),
  } satisfies CourseCreate);

export const apiChangeCourse = (
  who: KnowledgeCaller,
  documentId: string,
  course: string,
  change: CourseChange,
) => send<CourseResponse>(who, 'PUT', url(documentId, one(course)), 'change course', change);

export const apiDeleteCourse = (who: KnowledgeCaller, documentId: string, course: string) =>
  send<{ ok: true }>(who, 'DELETE', url(documentId, one(course)), 'delete course');

/** Duplicate: a Draft copy of the course, its pages and live questions (courses.md "The overview"). */
export const apiDuplicateCourse = (who: KnowledgeCaller, documentId: string, course: string) =>
  send<CourseResponse>(who, 'POST', url(documentId, one(course, 'duplicate')), 'duplicate course');

export const apiAddStep = (
  who: KnowledgeCaller,
  documentId: string,
  course: string,
  tab: string,
  check: StepCheck = 'questions',
) =>
  send<CourseResponse>(who, 'POST', url(documentId, one(course, 'steps')), 'add step', {
    tab,
    check,
  });

export const apiChangeStep = (
  who: KnowledgeCaller,
  documentId: string,
  course: string,
  step: string,
  check: StepCheck,
) =>
  send<CourseResponse>(
    who,
    'PUT',
    url(documentId, one(course, `steps/${encodeURIComponent(step)}`)),
    'change step',
    { check },
  );

export const apiRemoveStep = (
  who: KnowledgeCaller,
  documentId: string,
  course: string,
  step: string,
) =>
  send<CourseResponse>(
    who,
    'DELETE',
    url(documentId, one(course, `steps/${encodeURIComponent(step)}`)),
    'remove step',
  );

export const apiAddQuestion = (
  who: KnowledgeCaller,
  documentId: string,
  course: string,
  question: QuestionCreate,
) =>
  send<BuilderQuestion>(
    who,
    'POST',
    url(documentId, one(course, 'questions')),
    'add question',
    question,
  );

export const apiChangeQuestion = (
  who: KnowledgeCaller,
  documentId: string,
  course: string,
  question: string,
  change: QuestionChange,
) =>
  send<BuilderQuestion>(
    who,
    'PUT',
    url(documentId, one(course, `questions/${encodeURIComponent(question)}`)),
    'change question',
    change,
  );

export const apiRemoveQuestion = (
  who: KnowledgeCaller,
  documentId: string,
  course: string,
  question: string,
) =>
  send<{ ok: true }>(
    who,
    'DELETE',
    url(documentId, one(course, `questions/${encodeURIComponent(question)}`)),
    'remove question',
  );

export const apiDraftQuestions = (
  who: KnowledgeCaller,
  documentId: string,
  course: string,
  request: DraftRequest,
) =>
  send<DraftResult>(
    who,
    'POST',
    url(documentId, one(course, 'draft')),
    'draft questions',
    request,
    undefined,
    COURSE_AI_TIMEOUT_MS,
  );

export const apiAnswer = (
  who: KnowledgeCaller,
  documentId: string,
  course: string,
  answer: AnswerSubmit,
) =>
  // A Short Answer the AI marks waits on the model.
  send<AnswerResult>(
    who,
    'POST',
    url(documentId, one(course, 'answers')),
    'answer',
    answer,
    undefined,
    answer.answer.style === 'short_answer' ? COURSE_AI_TIMEOUT_MS : undefined,
  );

/** Preview as a Learner: an Editor's answer, marked and never kept. */
export const apiPreviewAnswer = (
  who: KnowledgeCaller,
  documentId: string,
  course: string,
  answer: AnswerSubmit,
) =>
  send<PreviewAnswerResult>(
    who,
    'POST',
    url(documentId, one(course, 'answers')),
    'preview answer',
    { ...answer, preview: true },
  );

export const apiStepRead = (
  who: KnowledgeCaller,
  documentId: string,
  course: string,
  step: string,
) =>
  send<{ step: CourseStep; mine: CourseMine }>(
    who,
    'POST',
    url(documentId, one(course, 'done')),
    'confirm step',
    { step },
  );

export const apiCourseResults = (who: KnowledgeCaller, documentId: string, course: string) =>
  send<CourseResultsResponse>(who, 'GET', url(documentId, one(course, 'results')), 'read results');

/** The address of Results as a CSV file, for a download link. */
export const courseResultsCsvUrl = (documentId: string, course: string) =>
  `${url(documentId, one(course, 'results'))}?format=csv`;

export const apiMark = (
  who: KnowledgeCaller,
  documentId: string,
  course: string,
  mark: MarkSubmit,
) => send<{ ok: true }>(who, 'PUT', url(documentId, one(course, 'marks')), 'mark answer', mark);

/** Remind: asks the course's audience again, a new Inbox notice for each person not yet passed. */
export const apiRemindCourse = (who: KnowledgeCaller, documentId: string, course: string) =>
  send<CourseResponse>(who, 'POST', url(documentId, one(course, 'remind')), 'remind course');

/** A step's page as Markdown, to read inside the course. */
export const apiStepPage = (
  who: KnowledgeCaller,
  documentId: string,
  tab: string,
  signal?: AbortSignal,
) =>
  send<KnowledgePageReadResponse>(
    who,
    'GET',
    knowledgeUrl(documentId, `pages/${encodeURIComponent(tab)}`),
    'read step page',
    undefined,
    signal,
  ).then((r) => r.page);

/** A refusal in words, for a toast. */
export function courseFailureText(err: unknown): string {
  const code = (err as { code?: string } | null)?.code;
  switch (code) {
    case 'courses_full':
      return 'This knowledgebase holds as many courses as it can.';
    case 'steps_full':
      return 'This course holds as many pages as it can.';
    case 'questions_full':
      return 'This page holds as many questions as it can (10).';
    case 'no_steps':
      return 'Add a page to the course before opening it.';
    case 'not_open':
      return 'This course is a Draft. An Editor opens it first.';
    case 'course_needs_person':
      return 'Sign in to take a course.';
    case 'courses_too_fast':
      return 'Too many answers in a minute. Try again shortly.';
    case 'reminded_today':
      return 'People were asked about this course in the last day. Remind again tomorrow.';
    case 'forbidden':
      return 'Only an Editor can do that.';
    case 'not_found':
      return 'That is no longer here. It may have been deleted.';
    case 'not_signer':
      return 'Only the person named on this sign-off can sign it off.';
    case 'not_waiting':
      return 'That sign-off was already answered.';
    case 'ai_off':
      return 'AI is turned off for your account. Turn it back on in Settings › AI.';
    case 'ask_unavailable':
      return "Your AI key settings couldn't be reached just now. Try again in a moment.";
    default:
      return 'That didn’t work. Check your connection and try again.';
  }
}

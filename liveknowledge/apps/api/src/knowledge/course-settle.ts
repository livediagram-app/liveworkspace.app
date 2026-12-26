// What a learner's stored answers and finished steps come to (docs/specs/030-knowledgebase/courses.md "Question
// styles", "When the course itself changes"): each step done, and the course passed. Run after a learner's own answer
// (one learner, both ways), and after a change to the course that can only finish things (every learner not passed).
import { knowledgeDb } from './knowledge-db';
import type { DocumentEnv } from '../types';
import { scoreOf } from './course-marking';
import {
  allCourses,
  answersOf,
  courseOf,
  learnersOf,
  questionsOf,
  setPassed,
  setStepDone,
  stepsAgainOf,
  stepsDoneOf,
  stepsOf,
  type Answer,
  type Question,
  type Step,
} from './courses-store';

/** How long after a change the courses' push to the index waits, gathering the changes after it (course-push.ts). */
export const COURSES_PUSH_DELAY_MS = 60_000;

/** Whether the answers finish a questions step: every live question on it answered and none of them wrong. A
 *  Sign-off counts once it is signed off: an ask still waiting holds the step open (a Short Answer waiting to be
 *  marked never does). A read step, and one with no live question, is finished by reading, never here. */
export function stepFinished(
  step: Step,
  questions: readonly Question[],
  answers: ReadonlyMap<string, Answer>,
): boolean {
  const own = questions.filter((q) => q.step === step.id && q.status === 'live');
  if (step.check === 'read' || own.length === 0) return false;
  return own.every((q) => {
    const a = answers.get(q.id);
    if (a === undefined) return false;
    return q.body.style === 'sign_off' ? a.mark === 'right' : a.mark !== 'wrong';
  });
}

/** The score over the pages still there: progress counts without a page in the Trash (courses.md). */
export const scoreOnSteps = (
  answers: readonly Pick<Answer, 'step' | 'mark'>[],
  live: ReadonlySet<string>,
): number | undefined => scoreOf(answers.filter((a) => live.has(a.step)).map((a) => a.mark));

/** Whether finished steps and answers pass a course. */
export function coursePassed(
  live: readonly Step[],
  done: ReadonlySet<string>,
  answers: readonly Answer[],
  passMark: number,
): boolean {
  const score = scoreOnSteps(answers, new Set(live.map((s) => s.id)));
  return (
    live.length > 0 &&
    live.every((s) => done.has(s.id)) &&
    (score === undefined || score >= passMark)
  );
}

/** Every learner of a course not yet passed, after an Editor took a question or a page out of it, eased its pass
 *  mark, or a page went to the Trash: what is left may already be finished, and with nothing left to answer they could
 *  never finish it themselves. Only ever finishes: nobody loses a step or Passed here, and a step asked to be read
 *  again still waits to be. `linked` is the course's steps whose pages are still in the knowledgebase. */
export async function settleCourse(env: DocumentEnv, courseId: string, now: number): Promise<void> {
  const course = await courseOf(env, courseId);
  if (!course) return;
  const waiting = (await learnersOf(env, courseId)).filter((l) => !l.passedAt);
  if (waiting.length === 0) return;
  const [steps, linked, questions, answers, done] = await Promise.all([
    stepsOf(env, courseId),
    linkedTabs(env, courseId),
    questionsOf(env, courseId),
    answersOf(env, courseId),
    stepsDoneOf(env, courseId),
  ]);
  const live = steps.filter((s) => linked.has(s.tab));
  for (const { person } of waiting) {
    const own = answers.filter((a) => a.person === person);
    const byQuestion = new Map(own.map((a) => [a.question, a]));
    const doneSet = new Set(done.filter((d) => d.person === person).map((d) => d.step));
    const finished = live.filter(
      (s) => !doneSet.has(s.id) && stepFinished(s, questions, byQuestion),
    );
    if (finished.length > 0) {
      const again = await stepsAgainOf(env, courseId, person);
      for (const s of finished) {
        if (again.has(s.id)) continue;
        await setStepDone(env, courseId, s.id, person, true, now);
        doneSet.add(s.id);
      }
    }
    if (coursePassed(live, doneSet, own, course.passMark))
      await setPassed(env, courseId, person, now);
  }
}

// The pages of the course still in the knowledgebase: one in the Trash keeps its step and has no link row.
async function linkedTabs(env: DocumentEnv, courseId: string): Promise<Set<string>> {
  const { results } = await knowledgeDb(env)
    .prepare(
      `SELECT DISTINCT s.tab AS tab FROM course_steps s JOIN document_tabs l ON l.tab_id = s.tab WHERE s.course = ?`,
    )
    .bind(courseId)
    .all<{ tab: string }>();
  return new Set((results ?? []).map((r) => r.tab));
}

/** Pages left the knowledgebase or came back (the page Trash, a restore, an Undo): the courses they are steps of are
 *  settled on the pages there now, and the index hears of them. One indexed read when they are in none. */
export async function settleCoursesOnPages(
  env: DocumentEnv,
  tabs: readonly string[],
  now: number,
): Promise<void> {
  if (tabs.length === 0) return;
  const { results } = await knowledgeDb(env)
    .prepare(
      'SELECT DISTINCT course FROM course_steps WHERE tab IN (SELECT value FROM json_each(?))',
    )
    .bind(JSON.stringify(tabs))
    .all<{ course: string }>();
  const courses = results ?? [];
  for (const { course } of courses) await settleCourse(env, course, now);
  if (courses.length > 0) env.COURSES_OWED?.(now + COURSES_PUSH_DELAY_MS);
}

/** The whole knowledgebase was rewritten (a revert to a snapshot): every open course is settled on the pages it now
 *  holds. Answers whether there were any. */
export async function settleOpenCourses(env: DocumentEnv, now: number): Promise<boolean> {
  const open = (await allCourses(env)).filter((c) => c.state === 'open');
  for (const course of open) await settleCourse(env, course.id, now);
  return open.length > 0;
}

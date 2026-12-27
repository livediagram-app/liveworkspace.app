// Courses as they are read (knowledge-course-routes.ts): the list, one course for its learner or builder, progress.
import {
  COURSES_MAX,
  type AnswerMark,
  type CourseCandidate,
  type BuilderQuestion,
  type CourseMine,
  type CourseResponse,
  type CoursesResponse,
  type CourseStep,
  type CourseSummary,
  type LearnerQuestion,
  type SignOffAsk,
} from '@liveknowledge/api-schema';
import { learnerBody } from '../knowledge/course-marking';
import { scoreOnSteps } from '../knowledge/course-settle';
import {
  allCourses,
  allLearners,
  allSteps,
  answersOf,
  doneByPerson,
  learnersOf,
  questionsOf,
  stepsAgainOf,
  stepsDoneOf,
  stepsOf,
  type Answer,
  type Course,
  type Question,
  type Step,
} from '../knowledge/courses-store';
import { audienceChoices } from '../knowledge/course-audiences';
import { asksBySigner, signedBy } from '../knowledge/course-sign-offs';
import { audienceOf, namesOf } from '../knowledge/reading-people';
import { json } from '../responses';
import type { KnowledgeRoute } from './knowledge-routes';
import {
  audienceIds,
  buildsOf,
  courseCounts,
  liveSteps,
  personOf,
  titleOfTab,
} from './knowledge-course-guards';

/** The caller's own progress on a course. */
export function mineOf(
  course: Course,
  steps: Step[],
  done: Set<string>,
  answers: readonly { step: string; mark: AnswerMark }[],
  assigned: boolean,
  started: number | undefined,
  passed: number | undefined,
  now: number,
): CourseMine {
  const score = scoreOnSteps(answers, new Set(steps.map((s) => s.id)));
  return {
    assigned,
    ...(started ? { started } : {}),
    ...(passed ? { passed } : {}),
    done: steps.filter((s) => done.has(s.id)).length,
    total: steps.length,
    ...(score !== undefined ? { score } : {}),
    ...(assigned && !passed && course.dueAt && course.dueAt < now ? { overdue: true } : {}),
  };
}

// ---- GET courses ----

export async function listCourses(route: KnowledgeRoute): Promise<Response> {
  const { ctx, document } = route;
  const builds = buildsOf(route);
  const person = personOf(ctx);
  const now = Date.now();
  const [courses, steps, learners, done] = await Promise.all([
    allCourses(ctx.env),
    allSteps(ctx.env),
    allLearners(ctx.env),
    person ? doneByPerson(ctx.env, person) : Promise.resolve(new Map<string, Set<string>>()),
  ]);
  const shown = courses.filter((c) => c.state === 'open' || builds);
  const out: CourseSummary[] = [];
  for (const course of shown) {
    const courseSteps = liveSteps(
      document,
      steps.filter((s) => s.course === course.id),
    );
    const its = learners.get(course.id) ?? [];
    const audience = await audienceIds(document, ctx.env, course, []);
    const audienceSet = new Set(audience.ids);
    const mineRow = person ? its.find((l) => l.person === person) : undefined;
    const assigned = person !== null && audienceSet.has(person);
    const mineAnswers = person && mineRow ? await answersOf(ctx.env, course.id, person) : [];
    out.push(
      summaryOf(
        course,
        courseSteps.length,
        courseCounts(course, audience.ids, its),
        mineOf(
          course,
          courseSteps,
          done.get(course.id) ?? new Set(),
          mineAnswers,
          assigned,
          mineRow?.startedAt,
          mineRow?.passedAt,
          now,
        ),
      ),
    );
  }
  // Mine first: assigned and not passed, then started, then the rest; newest first within each.
  const rank = (c: CourseSummary) =>
    c.mine.assigned && !c.mine.passed ? 0 : c.mine.started && !c.mine.passed ? 1 : 2;
  out.sort((a, b) => rank(a) - rank(b) || b.updatedAt - a.updatedAt);
  return json({
    courses: out,
    builds,
    max: COURSES_MAX,
    ...(builds ? { audiences: await audienceChoices(ctx.env, document, person) } : {}),
  } satisfies CoursesResponse);
}

export function summaryOf(
  course: Course,
  steps: number,
  counts: CourseSummary['counts'],
  mine: CourseMine,
): CourseSummary {
  return {
    id: course.id,
    title: course.title,
    ...(course.description ? { description: course.description } : {}),
    state: course.state,
    audience: course.audience,
    passMark: course.passMark,
    ...(course.dueAt ? { dueAt: course.dueAt } : {}),
    steps,
    ...(course.byAgent ? { byAgent: true } : {}),
    counts,
    mine,
    updatedAt: course.updatedAt,
  };
}

// ---- GET courses/<c> ----

export const builderQuestion = (q: Question): BuilderQuestion => ({
  id: q.id,
  step: q.step,
  prompt: q.prompt,
  ...(q.explanation ? { explanation: q.explanation } : {}),
  ...(q.passage ? { passage: q.passage } : {}),
  status: q.status,
  author: q.author,
  body: q.body,
});

export function learnerQuestion(
  q: Question,
  person: string | null,
  answer: Answer | undefined,
  /** For a Sign-off the caller signs: who is waiting for them (courses.md "Sign-off"). */
  waiting?: SignOffAsk[],
): LearnerQuestion {
  return {
    id: q.id,
    step: q.step,
    prompt: q.prompt,
    // A wrong answer is pointed back to the page (the passage); the why waits for a right one, or it gives the
    // answer away and makes the next try free (Thomas, 2026-12-15).
    ...(answer?.mark === 'right' && q.explanation ? { explanation: q.explanation } : {}),
    ...(answer && answer.mark !== 'waiting' && q.passage ? { passage: q.passage } : {}),
    status: q.status,
    // Who wrote it, by kind and name: never an account id, which a Viewer is not given (share-roles.md).
    author: { kind: q.author.kind, ...(q.author.name ? { name: q.author.name } : {}) },
    body: learnerBody(q.body, `${person ?? 'guest'}:${q.id}`),
    ...(answer
      ? {
          mine: {
            answer: answer.answer,
            mark: answer.mark,
            tries: answer.tries,
            at: answer.at,
            // The key comes once they have it right, to show what they chose was right; never a Short Answer's
            // model, nor a Sign-off's body, which holds its signer's account id. A wrong answer gets no key, so Try
            // Again is a real try.
            ...(answer.mark === 'right' &&
            q.body.style !== 'short_answer' &&
            q.body.style !== 'sign_off'
              ? { key: q.body }
              : {}),
            // A declined Sign-off says what still needs doing, in the signer's words.
            ...(answer.mark === 'wrong' && answer.note ? { note: answer.note } : {}),
          },
        }
      : {}),
    ...(waiting ? { waiting } : {}),
  };
}

export async function courseAnswer(
  route: KnowledgeRoute,
  course: Course,
  asBuild: boolean,
): Promise<CourseResponse> {
  const { ctx, document } = route;
  const builds = buildsOf(route);
  const person = personOf(ctx);
  const now = Date.now();
  const [steps, questions, learners] = await Promise.all([
    stepsOf(ctx.env, course.id),
    questionsOf(ctx.env, course.id),
    learnersOf(ctx.env, course.id),
  ]);
  const mineAnswers = person ? await answersOf(ctx.env, course.id, person) : [];
  const [mineDone, mineAgain] = person
    ? await Promise.all([
        stepsDoneOf(ctx.env, course.id, person),
        stepsAgainOf(ctx.env, course.id, person),
      ])
    : [[], new Set<string>()];
  const doneAt = new Map(mineDone.map((d) => [d.step, d.at]));
  const answered = new Map(mineAnswers.map((a) => [a.question, a]));
  const live = liveSteps(document, steps);
  const outSteps: CourseStep[] = (builds && asBuild ? steps : live).map((s) => {
    const missing = !document.tabs.some((t) => t.id === s.tab);
    const again = !doneAt.has(s.id) && mineAgain.has(s.id);
    return {
      id: s.id,
      tab: s.tab,
      title: titleOfTab(document, s.tab) ?? 'A page in the Trash',
      check: s.check,
      ...(missing ? { missing: true } : {}),
      ...(person
        ? {
            mine: {
              done: doneAt.has(s.id),
              ...(doneAt.has(s.id) ? { at: doneAt.get(s.id) } : {}),
              ...(again ? { again: true } : {}),
            },
          }
        : {}),
    };
  });
  const audience = await audienceIds(document, ctx.env, course, []);
  const mineRow = person ? learners.find((l) => l.person === person) : undefined;
  const mine = mineOf(
    course,
    live,
    new Set(doneAt.keys()),
    mineAnswers,
    person !== null && audience.ids.includes(person),
    mineRow?.startedAt,
    mineRow?.passedAt,
    now,
  );
  // The Sign-offs the caller signs, on pages still there: who is waiting for them on each (courses.md "Sign-off").
  const asks =
    person && !(builds && asBuild)
      ? await asksBySigner(ctx.env, signedBy(questions, person, new Set(live.map((s) => s.id))))
      : new Map<string, SignOffAsk[]>();
  const shownQuestions =
    builds && asBuild
      ? questions.map(builderQuestion)
      : questions
          .filter((q) => q.status === 'live')
          .map((q) => learnerQuestion(q, person, answered.get(q.id), asks.get(q.id)));
  return {
    course: {
      ...summaryOf(course, live.length, courseCounts(course, audience.ids, learners), mine),
      ...(builds && course.audience === 'people' ? { people: course.people } : {}),
      aiMarking: course.aiMarking,
    },
    steps: outSteps,
    questions: shownQuestions,
    builds,
    ...(builds && asBuild
      ? {
          audiences: await audienceChoices(ctx.env, document, person),
          candidates: await candidatesOf(route, course, now),
        }
      : {}),
  };
}

/** Whom Chosen People may name, by name (courses.md "Agents build, people answer"): the team's joined members (a
 *  personal knowledgebase's owner), then anyone chosen already who is not among them. The team read is Required
 *  Reading's, kept a minute; one profile read names the rest. */
async function candidatesOf(
  route: KnowledgeRoute,
  course: Course,
  now: number,
): Promise<CourseCandidate[]> {
  const { ctx, document } = route;
  const team = await audienceOf(
    ctx.env,
    document,
    {
      tab: course.id,
      audience: 'everyone',
      people: [],
      setBy: course.createdBy,
      askedAt: course.createdAt,
      round: 1,
    },
    [],
    now,
  );
  const ids = [...new Set([...team.ids, ...(course.audience === 'people' ? course.people : [])])];
  const named = await namesOf(ctx.env, ids, team);
  return ids.map((id) => ({ id, name: named.get(id)?.name ?? 'Someone' }));
}

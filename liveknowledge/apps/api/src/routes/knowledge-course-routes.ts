// Courses (docs/specs/030-knowledgebase/courses.md), under /api/documents/<id>/:
//   GET    courses                          the courses the caller may see, with their own progress
//   POST   courses                          a new Draft (an Editor; an agent's is marked as its own)
//   GET    courses/<c>                      the course, its steps and questions (?as=build for whoever builds)
//   PUT    courses/<c>                      settings, audience, Open or Draft, the steps' order (an Editor)
//   DELETE courses/<c>                      (an Editor)
//   POST   courses/<c>/steps                a page as a step (an Editor)
//   PUT    courses/<c>/steps/<s>            { check } (an Editor)
//   DELETE courses/<c>/steps/<s>            (an Editor)
//   POST   courses/<c>/questions            a question (an Editor's is live; an agent's is a suggestion)
//   PUT    courses/<c>/questions/<q>        change it, or { status: 'live' } to add a suggestion (an Editor in person)
//   DELETE courses/<c>/questions/<q>        (an Editor)
//   POST   courses/<c>/draft                Draft for Me: suggestions from the knowledgebase's AI (an Editor)
//   POST   courses/<c>/duplicate            a Draft copy: settings, pages, live questions (an Editor)
//   POST   courses/<c>/answers              the caller's own answer (a person, in person); { preview: true } marks
//                                           without keeping it (an Editor in person, any state)
//   POST   courses/<c>/done                 { step }: I've read this step's page (a person, in person)
//   GET    courses/<c>/results              every learner's progress and answers (?format=csv) (an Editor in person,
//                                           or an Editor's token)
//   PUT    courses/<c>/marks                an Editor marks a Short Answer; the named signer signs off (in person)
// Agents build, people answer: every answer, confirmation and sign-off is a person's, in person, about themselves.
import { isAccountId } from '@liveworkspace/auth-client';
import {
  COURSE_ANSWERS_PER_MINUTE,
  COURSE_DESCRIPTION_MAX,
  COURSE_PEOPLE_MAX,
  COURSE_TITLE_MAX,
  COURSES_MAX,
  DRAFT_QUESTIONS_MAX,
  QUESTION_EXPLANATION_MAX,
  QUESTION_PROMPT_MAX,
  isCourseAudience,
  isQuestionStyle,
  questionBodyProblem,
  type AnswerMark,
  type AnswerResult,
  type PreviewAnswerResult,
  type BuilderQuestion,
  type CourseChange,
  type CourseMine,
  type CourseResponse,
  type CourseResultRow,
  type CourseResultsResponse,
  type CoursesResponse,
  type CourseStep,
  type CourseSummary,
  type DraftResult,
  type LearnerQuestion,
  type QuestionAuthor,
  type QuestionBody,
} from '@liveknowledge/api-schema';
import {
  COURSE_MARK_TRIES,
  draftQuestions,
  markShortAnswer,
  pageTextOf,
} from '../knowledge/course-ai';
import { cleanAnswer, learnerBody, markAnswer, scoreOf } from '../knowledge/course-marking';
import {
  addQuestion,
  addStep,
  allCourses,
  allLearners,
  allSteps,
  answersOf,
  courseOf,
  createCourse,
  deleteCourse,
  doneByPerson,
  learnersOf,
  questionOf,
  questionsOf,
  triesOf,
  removeQuestion,
  removeStep,
  reorderSteps,
  putAnswer,
  setMark,
  setPassed,
  setStepCheck,
  setStepDone,
  startCourse,
  stepsAgainOf,
  stepsDoneOf,
  stepsOf,
  updateCourse,
  updateQuestion,
  type Answer,
  type Course,
  type Question,
  type Step,
} from '../knowledge/courses-store';
import { pageCreatorOf, readerOf } from '../knowledge/knowledge-caller';
import { audienceOf, namesOf } from '../knowledge/reading-people';
import { audienceChoices } from '../knowledge/course-audiences';
import type { Requirement } from '../knowledge/page-reading';
import { json, methodNotAllowed } from '../responses';
import type { DocumentDTO } from '../types';
import type { KnowledgeRoute } from './knowledge-routes';
import { createReactionRate } from './knowledge-reaction-routes';

type Refusal =
  | 'forbidden'
  | 'not_found'
  | 'invalid_change'
  | 'courses_full'
  | 'steps_full'
  | 'questions_full'
  | 'too_many_people'
  | 'course_needs_person'
  | 'not_open'
  | 'no_steps'
  | 'wrong_style'
  | 'not_signer'
  | 'courses_too_fast'
  | 'reminded_today'
  | 'audience_not_allowed'
  | 'last_step';

const REFUSALS: Record<Refusal, { status: number; message: string }> = {
  last_step: { status: 409, message: 'A course keeps at least one page. Add another first.' },
  audience_not_allowed: {
    status: 403,
    message:
      'Everyone in the Team needs a team’s knowledgebase, and The Whole Organisation an admin of its organisation.',
  },
  forbidden: {
    status: 403,
    message: 'Only an Editor of this knowledgebase may build its courses.',
  },
  not_found: { status: 404, message: 'There is no such course, step or question here.' },
  invalid_change: { status: 400, message: 'That change is not one a course takes.' },
  courses_full: { status: 409, message: `A knowledgebase holds at most ${COURSES_MAX} courses.` },
  steps_full: { status: 409, message: 'This course holds as many pages as it can.' },
  questions_full: { status: 409, message: 'This step holds as many questions as it can.' },
  too_many_people: {
    status: 400,
    message: `A course can be assigned to at most ${COURSE_PEOPLE_MAX} chosen people.`,
  },
  course_needs_person: {
    status: 403,
    message:
      'Only the learner, signed in, answers. Agents and guests build and read courses, never answer them.',
  },
  not_open: {
    status: 409,
    message: 'This course is a Draft. An Editor opens it before anyone takes it.',
  },
  no_steps: { status: 409, message: 'Add a page to the course before opening it.' },
  wrong_style: { status: 400, message: "That answer does not fit this question's style." },
  not_signer: { status: 403, message: 'Only the person named on this Sign-off signs it off.' },
  courses_too_fast: { status: 429, message: 'Too many answers in a minute. Try again shortly.' },
  reminded_today: {
    status: 429,
    message: 'People were asked about this course in the last day. Remind again tomorrow.',
  },
};

const refused = (code: Refusal, extra?: { message?: string; nextAt?: number }) =>
  json(
    {
      error: code,
      message: extra?.message ?? REFUSALS[code].message,
      ...(extra?.nextAt ? { nextAt: extra.nextAt } : {}),
    },
    { status: REFUSALS[code].status },
  );

const rate = createReactionRate(COURSE_ANSWERS_PER_MINUTE);

/** A person signed in, in person: never a guest, a link visitor without an account, or an agent's token. */
const personOf = (ctx: KnowledgeRoute['ctx']): string | null => {
  const person = pageCreatorOf(ctx);
  return person && isAccountId(person) && readerOf(ctx).kind === 'person' ? person : null;
};

/** Whoever builds: an Editor of the whole knowledgebase, in person or through a token (an agent's writes are
 *  suggestions, set where they land). */
const buildsOf = ({ ctx, grant }: KnowledgeRoute) =>
  grant.role === 'edit' && grant.tabScope === null && (personOf(ctx) !== null || !!ctx.token);

const isAgent = (ctx: KnowledgeRoute['ctx']) => readerOf(ctx).kind === 'agent';

const authorOf = (ctx: KnowledgeRoute['ctx']): QuestionAuthor => {
  const reader = readerOf(ctx);
  if (reader.kind === 'agent') return { kind: 'agent', name: reader.name };
  const person = personOf(ctx);
  return person ? { kind: 'person', id: person } : { kind: 'person' };
};

const newId = () => crypto.randomUUID();

const titleOfTab = (document: DocumentDTO, tab: string): string | undefined =>
  document.tabs.find((t) => t.id === tab)?.name?.trim() || undefined;

const liveSteps = (document: DocumentDTO, steps: Step[]) =>
  steps.filter((s) => document.tabs.some((t) => t.id === s.tab));

/** Who the course is for, as Required Reading reckons its audience. The Organisation counts the team now and every
 *  other learner as they start (courses.md "The Organisation"). */
async function audienceIds(
  document: DocumentDTO,
  env: KnowledgeRoute['ctx']['env'],
  course: Course,
  starters: string[],
) {
  const requirement = {
    tab: course.id,
    audience: course.audience === 'people' ? 'people' : 'everyone',
    people: course.people,
    setBy: course.createdBy,
    askedAt: course.createdAt,
    round: 1,
  } satisfies Requirement;
  return audienceOf(env, document, requirement, starters, Date.now());
}

/** The caller's own progress on a course. */
function mineOf(
  course: Course,
  steps: Step[],
  done: Set<string>,
  marks: AnswerMark[],
  assigned: boolean,
  started: number | undefined,
  passed: number | undefined,
  now: number,
): CourseMine {
  const score = scoreOf(marks);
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

async function listCourses(route: KnowledgeRoute): Promise<Response> {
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
    const mineMarks =
      person && mineRow ? (await answersOf(ctx.env, course.id, person)).map((a) => a.mark) : [];
    out.push(
      summaryOf(
        course,
        courseSteps.length,
        {
          assigned: audience.ids.length,
          started: its.length,
          passed: its.filter((l) => l.passedAt).length,
        },
        mineOf(
          course,
          courseSteps,
          done.get(course.id) ?? new Set(),
          mineMarks,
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

function summaryOf(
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

const builderQuestion = (q: Question): BuilderQuestion => ({
  id: q.id,
  step: q.step,
  prompt: q.prompt,
  ...(q.explanation ? { explanation: q.explanation } : {}),
  ...(q.passage ? { passage: q.passage } : {}),
  status: q.status,
  author: q.author,
  body: q.body,
});

function learnerQuestion(
  q: Question,
  person: string | null,
  answer: Answer | undefined,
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
            // model. A wrong answer gets no key, so Try Again is a real try.
            ...(answer.mark === 'right' && q.body.style !== 'short_answer' ? { key: q.body } : {}),
          },
        }
      : {}),
  };
}

async function courseAnswer(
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
    mineAnswers.map((a) => a.mark),
    person !== null && audience.ids.includes(person),
    mineRow?.startedAt,
    mineRow?.passedAt,
    now,
  );
  const shownQuestions =
    builds && asBuild
      ? questions.map(builderQuestion)
      : questions
          .filter((q) => q.status === 'live')
          .map((q) => learnerQuestion(q, person, answered.get(q.id)));
  return {
    course: {
      ...summaryOf(
        course,
        live.length,
        {
          assigned: audience.ids.length,
          started: learners.length,
          passed: learners.filter((l) => l.passedAt).length,
        },
        mine,
      ),
      ...(builds && course.audience === 'people' ? { people: course.people } : {}),
      aiMarking: course.aiMarking,
    },
    steps: outSteps,
    questions: shownQuestions,
    builds,
    ...(builds && asBuild ? { audiences: await audienceChoices(ctx.env, document, person) } : {}),
  };
}

// ---- Changes ----

const readBody = async (request: Request): Promise<Record<string, unknown> | null> => {
  try {
    const body: unknown = await request.json();
    return body && typeof body === 'object' && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
};

const text = (v: unknown, max: number): string | null =>
  typeof v === 'string' && v.trim().length > 0 && v.trim().length <= max ? v.trim() : null;

async function changeCourse(route: KnowledgeRoute, course: Course): Promise<Response> {
  const { ctx } = route;
  const body = (await readBody(ctx.request)) as CourseChange | null;
  if (!body) return refused('invalid_change');
  const patch: Parameters<typeof updateCourse>[2] = {};
  if (body.title !== undefined) {
    const title = text(body.title, COURSE_TITLE_MAX);
    if (!title)
      return refused('invalid_change', {
        message: `A title is 1 to ${COURSE_TITLE_MAX} characters.`,
      });
    patch.title = title;
  }
  if (body.description !== undefined) {
    if (body.description === null || body.description === '') patch.description = null;
    else {
      const d = text(body.description, COURSE_DESCRIPTION_MAX);
      if (!d) return refused('invalid_change');
      patch.description = d;
    }
  }
  if (body.passMark !== undefined) {
    if (!Number.isInteger(body.passMark) || body.passMark < 0 || body.passMark > 100)
      return refused('invalid_change', { message: 'A pass mark is a whole percentage, 0 to 100.' });
    patch.passMark = body.passMark;
  }
  if (body.dueAt !== undefined) {
    if (body.dueAt !== null && (!Number.isFinite(body.dueAt) || body.dueAt <= 0))
      return refused('invalid_change');
    patch.dueAt = body.dueAt;
  }
  if (body.audience !== undefined) {
    if (!isCourseAudience(body.audience)) return refused('invalid_change');
    // Choosing Everyone or The Organisation is checked each time; a course already set to one keeps it.
    if (body.audience !== 'people' && body.audience !== course.audience) {
      const choices = await audienceChoices(ctx.env, route.document, personOf(ctx));
      if (!choices[body.audience === 'everyone' ? 'everyone' : 'organisation'])
        return refused('audience_not_allowed');
    }
    patch.audience = body.audience;
    if (body.audience === 'people') {
      const people = body.people;
      if (
        !Array.isArray(people) ||
        people.length === 0 ||
        !people.every((p) => typeof p === 'string' && isAccountId(p))
      )
        return refused('invalid_change', { message: 'Choose at least one person.' });
      const unique = [...new Set(people)];
      if (unique.length > COURSE_PEOPLE_MAX) return refused('too_many_people');
      patch.people = unique;
    } else patch.people = [];
  }
  if (body.aiMarking !== undefined) {
    if (typeof body.aiMarking !== 'boolean') return refused('invalid_change');
    patch.aiMarking = body.aiMarking;
  }
  if (body.state !== undefined) {
    if (body.state !== 'open' && body.state !== 'draft') return refused('invalid_change');
    // Opening is a person's: an agent's course waits for an Editor (courses.md "Writing questions").
    if (body.state === 'open') {
      if (isAgent(ctx))
        return refused('forbidden', { message: 'An Editor opens a course. Agents build Drafts.' });
      const steps = liveSteps(route.document, await stepsOf(ctx.env, course.id));
      if (steps.length === 0) return refused('no_steps');
      patch.byAgent = false;
      // Opening asks its audience to complete it: the Inbox row's who and when (courses.md "Where it shows").
      const person = personOf(ctx);
      if (course.state === 'draft' && person) patch.asked = { by: person, at: Date.now() };
    }
    patch.state = body.state;
  }
  if (body.steps !== undefined) {
    const steps = await stepsOf(ctx.env, course.id);
    const ids = new Set(steps.map((s) => s.id));
    if (
      !Array.isArray(body.steps) ||
      body.steps.length !== ids.size ||
      !body.steps.every((s) => ids.has(s))
    )
      return refused('invalid_change', {
        message: 'Send every step id, once each, in the new order.',
      });
    await reorderSteps(ctx.env, course.id, body.steps);
  }
  const now = Date.now();
  await updateCourse(ctx.env, course.id, patch, now);
  console.info('[courses] changed', {
    documentId: route.document.id,
    course: course.id,
    fields: Object.keys(body),
  });
  return json(await courseAnswer(route, (await courseOf(ctx.env, course.id))!, true));
}

function parseQuestionFields(body: Record<string, unknown>, partial: boolean) {
  const prompt =
    body.prompt === undefined && partial ? undefined : text(body.prompt, QUESTION_PROMPT_MAX);
  if (prompt === null) return { problem: `A question is 1 to ${QUESTION_PROMPT_MAX} characters.` };
  const explanation =
    body.explanation === undefined || body.explanation === null || body.explanation === ''
      ? body.explanation === undefined
        ? undefined
        : null
      : text(body.explanation, QUESTION_EXPLANATION_MAX);
  if (explanation === null && typeof body.explanation === 'string' && body.explanation.trim())
    return { problem: 'An explanation is at most 500 characters.' };
  const passage =
    body.passage === undefined
      ? undefined
      : typeof body.passage === 'string' && body.passage.trim()
        ? body.passage.trim().slice(0, 500)
        : null;
  let qbody: QuestionBody | undefined;
  if (body.body !== undefined || !partial) {
    const problem = questionBodyProblem(body.body);
    if (problem) return { problem };
    qbody = body.body as QuestionBody;
  }
  return {
    prompt,
    explanation: explanation ?? undefined,
    clearExplanation: explanation === null,
    passage,
    body: qbody,
  };
}

async function addQuestionRoute(route: KnowledgeRoute, course: Course): Promise<Response> {
  const { ctx } = route;
  const body = await readBody(ctx.request);
  if (!body) return refused('invalid_change');
  const steps = await stepsOf(ctx.env, course.id);
  const step = steps.find((s) => s.id === body.step);
  if (!step) return refused('not_found');
  const fields = parseQuestionFields(body, false);
  if ('problem' in fields) return refused('invalid_change', { message: fields.problem });
  const id = newId();
  const ok = await addQuestion(ctx.env, {
    id,
    course: course.id,
    step: step.id,
    prompt: fields.prompt!,
    ...(fields.explanation ? { explanation: fields.explanation } : {}),
    ...(fields.passage ? { passage: fields.passage } : {}),
    body: fields.body!,
    // An agent's question waits for an Editor (courses.md "Writing questions").
    status: isAgent(ctx) ? 'suggested' : 'live',
    author: authorOf(ctx),
    createdAt: Date.now(),
  });
  if (!ok) return refused('questions_full');
  if (step.check !== 'questions') await setStepCheck(ctx.env, step.id, 'questions');
  console.info('[courses] question added', {
    documentId: route.document.id,
    course: course.id,
    style: fields.body!.style,
    agent: isAgent(ctx),
  });
  return json(builderQuestion((await questionOf(ctx.env, id))!), { status: 201 });
}

async function changeQuestionRoute(
  route: KnowledgeRoute,
  course: Course,
  question: Question,
): Promise<Response> {
  const { ctx } = route;
  const body = await readBody(ctx.request);
  if (!body) return refused('invalid_change');
  const fields = parseQuestionFields(body, true);
  if ('problem' in fields) return refused('invalid_change', { message: fields.problem });
  if (body.status !== undefined) {
    if (body.status !== 'live') return refused('invalid_change');
    // Adding a suggestion to the course is a person's (courses.md "Writing questions").
    if (isAgent(ctx))
      return refused('forbidden', {
        message: 'An Editor adds a suggested question to the course.',
      });
  }
  if (fields.body && fields.body.style !== question.body.style && question.status === 'live') {
    // A live question keeps its style: answers given to it stay comparable. Delete it and add another instead.
    return refused('invalid_change', {
      message: 'A question keeps its style. Add a new question for another style.',
    });
  }
  await updateQuestion(ctx.env, question.id, {
    ...(fields.prompt ? { prompt: fields.prompt } : {}),
    ...(fields.explanation !== undefined
      ? { explanation: fields.explanation }
      : fields.clearExplanation
        ? { explanation: null }
        : {}),
    ...(fields.passage !== undefined ? { passage: fields.passage } : {}),
    ...(fields.body ? { body: fields.body } : {}),
    ...(body.status === 'live' ? { status: 'live' as const } : {}),
  });
  await updateCourse(ctx.env, course.id, {}, Date.now());
  return json(builderQuestion((await questionOf(ctx.env, question.id))!));
}

async function draftRoute(route: KnowledgeRoute, course: Course): Promise<Response> {
  const { ctx, document } = route;
  const body = await readBody(ctx.request);
  const steps = await stepsOf(ctx.env, course.id);
  const step = steps.find((s) => s.id === body?.step);
  if (!step) return refused('not_found');
  const count = Math.max(1, Math.min(DRAFT_QUESTIONS_MAX, Number(body?.count) || 3));
  const styles = Array.isArray(body?.styles)
    ? (body.styles as unknown[]).filter(isQuestionStyle)
    : [];
  const title = titleOfTab(document, step.tab) ?? 'Untitled';
  const now = Date.now();
  const result = await draftQuestions(
    ctx.env,
    document.id,
    { title, text: await pageTextOf(ctx.env, step.tab) },
    count,
    styles,
    now,
  );
  if (result.outcome !== 'drafted') return json(result satisfies DraftResult);
  const made: BuilderQuestion[] = [];
  for (const draft of result.drafts) {
    const id = newId();
    const ok = await addQuestion(ctx.env, {
      id,
      course: course.id,
      step: step.id,
      ...draft,
      status: 'suggested',
      author: { kind: 'ai' },
      createdAt: now,
    });
    if (!ok) break;
    made.push(builderQuestion((await questionOf(ctx.env, id))!));
  }
  return json({ outcome: 'drafted', questions: made } satisfies DraftResult);
}

// ---- Learning ----

/** Whether the person finished the step: a read step once confirmed; a questions step once every live question on
 *  it is answered and none of them wrong. */
function stepFinished(step: Step, questions: Question[], answers: Map<string, Answer>): boolean {
  const own = questions.filter((q) => q.step === step.id && q.status === 'live');
  if (step.check === 'read' || own.length === 0) return false;
  return own.every((q) => {
    const a = answers.get(q.id);
    return a !== undefined && a.mark !== 'wrong';
  });
}

/** After any answer: the step's done row and the course's Passed follow from the stored answers. */
async function settleLearner(
  route: KnowledgeRoute,
  course: Course,
  person: string,
  touched: Step | null,
  now: number,
) {
  const { ctx, document } = route;
  const [steps, questions, answers, done] = await Promise.all([
    stepsOf(ctx.env, course.id),
    questionsOf(ctx.env, course.id),
    answersOf(ctx.env, course.id, person),
    stepsDoneOf(ctx.env, course.id, person),
  ]);
  const byQuestion = new Map(answers.map((a) => [a.question, a]));
  const doneSet = new Set(done.map((d) => d.step));
  if (touched && touched.check === 'questions') {
    const finished = stepFinished(touched, questions, byQuestion);
    if (finished !== doneSet.has(touched.id)) {
      await setStepDone(ctx.env, course.id, touched.id, person, finished, now);
      if (finished) doneSet.add(touched.id);
      else doneSet.delete(touched.id);
    }
  }
  const live = liveSteps(document, steps);
  const score = scoreOf(answers.map((a) => a.mark));
  const passed =
    live.length > 0 &&
    live.every((s) => doneSet.has(s.id)) &&
    (score === undefined || score >= course.passMark);
  const learner = (await learnersOf(ctx.env, course.id)).find((l) => l.person === person);
  if (passed && !learner?.passedAt) {
    await setPassed(ctx.env, course.id, person, now);
    console.info('[courses] passed', { documentId: document.id, course: course.id, score });
  } else if (!passed && learner?.passedAt) await setPassed(ctx.env, course.id, person, null);
}

/** A new or copied course's audience, as the caller may set it (courses.md "Assigning"): the one asked for while they
 *  may pick it, else Everyone in the Team for a team's admin, else just the person making it. */
async function allowedAudience(
  route: KnowledgeRoute,
  wanted: Course['audience'],
  people: readonly string[],
): Promise<{ audience: Course['audience']; people: string[] }> {
  const person = personOf(route.ctx);
  if (wanted === 'people') return { audience: 'people', people: [...people] };
  const choices = await audienceChoices(route.ctx.env, route.document, person);
  if (choices[wanted === 'everyone' ? 'everyone' : 'organisation'])
    return { audience: wanted, people: [] };
  if (choices.everyone) return { audience: 'everyone', people: [] };
  return { audience: 'people', people: person ? [person] : [] };
}

// Duplicate: a Draft copy with the course's settings, its pages in order and its live questions; no due date, nobody's
// progress (courses.md "The overview").
async function duplicateRoute(route: KnowledgeRoute, course: Course): Promise<Response> {
  const { ctx, document } = route;
  const id = newId();
  const now = Date.now();
  const title = `Copy of ${course.title}`.slice(0, COURSE_TITLE_MAX);
  const by = personOf(ctx) ?? 'agent';
  const audience = await allowedAudience(route, course.audience, course.people);
  if (
    !(await createCourse(
      ctx.env,
      { id, title, description: course.description, byAgent: isAgent(ctx), by, ...audience },
      now,
    ))
  )
    return refused('courses_full');
  await updateCourse(ctx.env, id, { passMark: course.passMark, aiMarking: course.aiMarking }, now);
  const [steps, questions] = await Promise.all([
    stepsOf(ctx.env, course.id),
    questionsOf(ctx.env, course.id),
  ]);
  for (const step of steps) {
    const copy = newId();
    await addStep(
      ctx.env,
      { id: copy, course: id, tab: step.tab, check: step.check },
      undefined,
      now,
    );
    for (const q of questions.filter((x) => x.step === step.id && x.status === 'live'))
      await addQuestion(ctx.env, {
        id: newId(),
        course: id,
        step: copy,
        prompt: q.prompt,
        ...(q.explanation ? { explanation: q.explanation } : {}),
        ...(q.passage ? { passage: q.passage } : {}),
        body: q.body,
        status: 'live',
        author: q.author,
        createdAt: now,
      });
  }
  console.info('[courses] duplicated', { documentId: document.id, from: course.id, course: id });
  return json(await courseAnswer(route, (await courseOf(ctx.env, id))!, true), { status: 201 });
}

async function answerRoute(route: KnowledgeRoute, course: Course): Promise<Response> {
  const { ctx, document } = route;
  const person = personOf(ctx);
  if (!person) return refused('course_needs_person');
  const body = await readBody(ctx.request);
  // Preview as a Learner: an Editor's answer, marked and given back, never kept (courses.md "The overview").
  const preview = body?.preview === true;
  if (preview && !buildsOf(route)) return refused('forbidden');
  if (!preview && course.state !== 'open') return refused('not_open');
  const now = Date.now();
  if (!rate.take(`${document.id} ${person}`, now)) return refused('courses_too_fast');
  const question =
    typeof body?.question === 'string' ? await questionOf(ctx.env, body.question) : null;
  if (!question || question.course !== course.id || question.status !== 'live')
    return refused('not_found');
  // Rebuilt from its own fields, each bounded: a too-long text or list, or another style, is refused.
  const answer = cleanAnswer(question.body, body?.answer);
  if (!answer) return refused('wrong_style');
  if (preview) {
    // No AI marking and no signer in a preview: those wait, as a learner's would.
    const mark = markAnswer(question.body, answer);
    return json({
      question: learnerQuestion(question, person, {
        question: question.id,
        person,
        step: question.step,
        answer,
        mark,
        tries: 1,
        at: now,
      }),
    } satisfies PreviewAnswerResult);
  }
  const steps = await stepsOf(ctx.env, course.id);
  const step = steps.find((s) => s.id === question.step)!;
  let mark = markAnswer(question.body, answer);
  // AI marks a Short Answer for its first COURSE_MARK_TRIES tries; after those it waits for an Editor, so a learner
  // can't send the model the same question without end.
  if (
    question.body.style === 'short_answer' &&
    course.aiMarking &&
    answer.style === 'short_answer' &&
    (await triesOf(ctx.env, question.id, person)) < COURSE_MARK_TRIES
  )
    mark =
      (await markShortAnswer(
        ctx.env,
        document.id,
        { prompt: question.prompt, model: question.body.model },
        answer.text,
      )) ?? 'waiting';
  // A learner never signs their own Sign-off.
  if (question.body.style === 'sign_off' && question.body.signer === person)
    return refused('not_signer', { message: 'Someone else signs off your Sign-off.' });
  await startCourse(ctx.env, course.id, person, now);
  await putAnswer(
    ctx.env,
    { question: question.id, person, course: course.id, step: step.id, answer, mark },
    now,
  );
  await settleLearner(route, course, person, step, now);
  console.info('[courses] answered', {
    documentId: document.id,
    course: course.id,
    style: question.body.style,
    mark,
  });
  return json(await learnerResult(route, course, question.id, step.id));
}

async function learnerResult(
  route: KnowledgeRoute,
  course: Course,
  questionId: string,
  stepId: string,
): Promise<AnswerResult> {
  const answer = await courseAnswer(route, (await courseOf(route.ctx.env, course.id))!, false);
  return {
    question: answer.questions.find((q) => q.id === questionId) as LearnerQuestion,
    step: answer.steps.find((s) => s.id === stepId)!,
    mine: answer.course.mine,
  };
}

async function doneRoute(route: KnowledgeRoute, course: Course): Promise<Response> {
  const { ctx, document } = route;
  const person = personOf(ctx);
  if (!person) return refused('course_needs_person');
  if (course.state !== 'open') return refused('not_open');
  const now = Date.now();
  if (!rate.take(`${document.id} ${person}`, now)) return refused('courses_too_fast');
  const body = await readBody(ctx.request);
  const step = (await stepsOf(ctx.env, course.id)).find((s) => s.id === body?.step);
  if (!step || !document.tabs.some((t) => t.id === step.tab)) return refused('not_found');
  // A page with no live questions is finished by reading it, whatever it is set to (Study offers I've Read This there).
  if (
    step.check !== 'read' &&
    (await questionsOf(ctx.env, course.id)).some((q) => q.step === step.id && q.status === 'live')
  )
    return refused('invalid_change', { message: "This step's questions finish it." });
  await startCourse(ctx.env, course.id, person, now);
  await setStepDone(ctx.env, course.id, step.id, person, true, now);
  await settleLearner(route, course, person, null, now);
  const answer = await courseAnswer(route, (await courseOf(ctx.env, course.id))!, false);
  return json({ step: answer.steps.find((s) => s.id === step.id), mine: answer.course.mine });
}

async function marksRoute(route: KnowledgeRoute, course: Course): Promise<Response> {
  const { ctx } = route;
  const person = personOf(ctx);
  if (!person)
    return refused('course_needs_person', { message: 'A person, signed in, marks and signs off.' });
  const body = await readBody(ctx.request);
  const question =
    typeof body?.question === 'string' ? await questionOf(ctx.env, body.question) : null;
  const learner = typeof body?.person === 'string' ? body.person : null;
  const mark = body?.mark;
  if (
    !question ||
    question.course !== course.id ||
    !learner ||
    (mark !== 'right' && mark !== 'wrong')
  )
    return refused('not_found');
  if (question.body.style === 'sign_off') {
    if (question.body.signer !== person) return refused('not_signer');
  } else if (question.body.style === 'short_answer') {
    if (!buildsOf(route)) return refused('forbidden');
  } else
    return refused('invalid_change', { message: 'Only a Short Answer is marked by a person.' });
  if (!(await setMark(ctx.env, question.id, learner, mark))) return refused('not_found');
  const step = (await stepsOf(ctx.env, course.id)).find((s) => s.id === question.step) ?? null;
  await settleLearner(route, course, learner, step, Date.now());
  return json({ ok: true });
}

// ---- Results ----

async function resultsRoute(
  route: KnowledgeRoute,
  course: Course,
  csv: boolean,
): Promise<Response> {
  const { ctx, document } = route;
  const [steps, questions, learners, answers, done] = await Promise.all([
    stepsOf(ctx.env, course.id),
    questionsOf(ctx.env, course.id),
    learnersOf(ctx.env, course.id),
    answersOf(ctx.env, course.id),
    stepsDoneOf(ctx.env, course.id),
  ]);
  const live = liveSteps(document, steps);
  const audience = await audienceIds(
    document,
    ctx.env,
    course,
    learners.map((l) => l.person),
  );
  const assigned = new Set((await audienceIds(document, ctx.env, course, [])).ids);
  const names = await namesOf(ctx.env, audience.ids, audience);
  const rows: CourseResultRow[] = audience.ids.map((person) => {
    const own = answers.filter((a) => a.person === person);
    const ownDone = new Set(done.filter((d) => d.person === person).map((d) => d.step));
    const learner = learners.find((l) => l.person === person);
    const score = scoreOf(own.map((a) => a.mark));
    const named = names.get(person) ?? { name: 'Someone' };
    return {
      person,
      name: named.name,
      ...(named.color ? { color: named.color } : {}),
      assigned: assigned.has(person),
      ...(learner ? { started: learner.startedAt } : {}),
      ...(learner?.passedAt ? { passed: learner.passedAt } : {}),
      done: live.filter((s) => ownDone.has(s.id)).length,
      total: live.length,
      ...(score !== undefined ? { score } : {}),
      answers: Object.fromEntries(
        own.map((a) => [
          a.question,
          {
            mark: a.mark,
            tries: a.tries,
            ...(a.answer.style === 'short_answer' || a.answer.style === 'fill_the_gap'
              ? { text: a.answer.text }
              : {}),
          },
        ]),
      ),
    };
  });
  // Not yet passed first, then by name.
  rows.sort((a, b) => Number(!!a.passed) - Number(!!b.passed) || a.name.localeCompare(b.name));
  if (!csv)
    return json({
      rows,
      questions: questions.filter((q) => q.status === 'live').map(builderQuestion),
    } satisfies CourseResultsResponse);
  const cell = (v: unknown) => {
    const raw = typeof v === 'string' || typeof v === 'number' ? String(v) : '';
    // A name or page title a spreadsheet would run as a formula is kept as text.
    const s = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const day = (t?: number) => (t ? new Date(t).toISOString().slice(0, 10) : '');
  const stepNames = live.map((s) => titleOfTab(document, s.tab) ?? 'Page');
  const lines = [
    ['Name', 'Assigned', 'Started', 'Passed', 'Score', 'Pages done', ...stepNames]
      .map(cell)
      .join(','),
    ...rows.map((r) => {
      const ownDone = new Set(done.filter((d) => d.person === r.person).map((d) => d.step));
      return [
        r.name,
        r.assigned ? 'yes' : 'no',
        day(r.started),
        day(r.passed),
        r.score ?? '',
        `${r.done} of ${r.total}`,
        ...live.map((s) => (ownDone.has(s.id) ? 'done' : '')),
      ]
        .map(cell)
        .join(',');
    }),
  ];
  console.info('[courses] exported', {
    documentId: document.id,
    course: course.id,
    rows: rows.length,
  });
  const filename = `${
    course.title
      .replace(/[^\w -]+/g, '')
      .trim()
      .replace(/\s+/g, '-')
      .toLowerCase() || 'course'
  }.csv`;
  return new Response(lines.join('\n') + '\n', {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': 'private, no-store',
    },
  });
}

// ---- Dispatch ----

/** The paths this file answers, by their literal segments (the route probe walks each depth). */
/** The least time between two asks of one course's audience (Remind). */
export const COURSE_REMIND_GAP_MS = 86_400_000;

/** Remind: an Editor in person asks the audience again, a new Inbox notice (courses.md "Assigning"). */
async function remindRoute(route: KnowledgeRoute, course: Course): Promise<Response> {
  const { ctx } = route;
  const person = personOf(ctx);
  if (!buildsOf(route) || !person || isAgent(ctx))
    return refused('forbidden', { message: 'An Editor reminds people, in person.' });
  if (course.state !== 'open') return refused('not_open');
  const now = Date.now();
  if (course.askedAt && now - course.askedAt < COURSE_REMIND_GAP_MS)
    return refused('reminded_today', { nextAt: course.askedAt + COURSE_REMIND_GAP_MS });
  await updateCourse(ctx.env, course.id, { asked: { by: person, at: now } }, now);
  console.info('[courses] reminded', { documentId: route.document.id, course: course.id });
  return json(await courseAnswer(route, (await courseOf(ctx.env, course.id))!, true));
}

export function isCoursePath(segments: readonly string[]): boolean {
  if (segments[3] !== 'courses') return false;
  if (segments.length === 4 || segments.length === 5) return true;
  if (segments.length === 6)
    return (
      segments[5] === 'steps' ||
      segments[5] === 'questions' ||
      segments[5] === 'draft' ||
      segments[5] === 'duplicate' ||
      segments[5] === 'answers' ||
      segments[5] === 'done' ||
      segments[5] === 'results' ||
      segments[5] === 'marks' ||
      segments[5] === 'remind'
    );
  if (segments.length === 7) return segments[5] === 'steps' || segments[5] === 'questions';
  return false;
}

/** How long after a change the courses' push to the index waits, gathering the changes after it (course-push.ts). */
export const COURSES_PUSH_DELAY_MS = 60_000;

export async function handleCourseRoutes(route: KnowledgeRoute): Promise<Response | null> {
  const response = await courseRoutes(route);
  // Any change a course takes may change what the index holds (an Inbox row, progress): the push is owed.
  if (response && response.ok && route.ctx.request.method !== 'GET')
    route.ctx.env.COURSES_OWED?.(Date.now() + COURSES_PUSH_DELAY_MS);
  return response;
}

async function courseRoutes(route: KnowledgeRoute): Promise<Response | null> {
  const { ctx, document } = route;
  const { segments, request } = ctx;
  if (!isCoursePath(segments)) return null;
  const method = request.method;
  const builds = buildsOf(route);
  // A guest (no account) sees no courses at all (courses.md "Who can do what"): a person or a token, else not found.
  if (personOf(ctx) === null && !ctx.token) return refused('not_found');
  if (segments.length === 4) {
    if (method === 'GET') return listCourses(route);
    if (method !== 'POST') return methodNotAllowed();
    if (!builds) return refused('forbidden');
    const body = await readBody(request);
    const title = text(body?.title, COURSE_TITLE_MAX);
    if (!title)
      return refused('invalid_change', {
        message: `A title is 1 to ${COURSE_TITLE_MAX} characters.`,
      });
    const description =
      body?.description === undefined
        ? undefined
        : (text(body.description, COURSE_DESCRIPTION_MAX) ?? undefined);
    const id = newId();
    const by = personOf(ctx) ?? 'agent';
    // Everyone in the Team is a team admin's to choose; anyone else's course starts as theirs alone. Written with the
    // course, so no course is ever, even for a moment, the whole team's that its maker could not make so.
    const start = await allowedAudience(route, 'everyone', []);
    if (
      !(await createCourse(
        ctx.env,
        { id, title, description, byAgent: isAgent(ctx), by, ...start },
        Date.now(),
      ))
    )
      return refused('courses_full');
    console.info('[courses] created', { documentId: document.id, course: id, agent: isAgent(ctx) });
    return json(await courseAnswer(route, (await courseOf(ctx.env, id))!, true), { status: 201 });
  }
  const course = await courseOf(ctx.env, decodeURIComponent(segments[4]!));
  // A Draft is the builders' alone: to everyone else it is not there.
  if (!course || (course.state === 'draft' && !builds)) return refused('not_found');
  if (segments.length === 5) {
    if (method === 'GET')
      return json(
        await courseAnswer(route, course, new URL(request.url).searchParams.get('as') === 'build'),
      );
    if (!builds) return refused('forbidden');
    if (method === 'PUT') return changeCourse(route, course);
    if (method === 'DELETE') {
      if (isAgent(ctx)) return refused('forbidden', { message: 'An Editor deletes a course.' });
      await deleteCourse(ctx.env, course.id);
      console.info('[courses] deleted', { documentId: document.id, course: course.id });
      return json({ ok: true });
    }
    return methodNotAllowed();
  }
  if (segments.length === 6) {
    if (segments[5] === 'answers')
      return method === 'POST' ? answerRoute(route, course) : methodNotAllowed();
    if (segments[5] === 'done')
      return method === 'POST' ? doneRoute(route, course) : methodNotAllowed();
    if (segments[5] === 'marks')
      return method === 'PUT' ? marksRoute(route, course) : methodNotAllowed();
    if (segments[5] === 'remind')
      return method === 'POST' ? remindRoute(route, course) : methodNotAllowed();
    if (segments[5] === 'results') {
      if (method !== 'GET') return methodNotAllowed();
      if (!builds)
        return refused('forbidden', { message: 'Only an Editor sees who has taken a course.' });
      return resultsRoute(route, course, new URL(request.url).searchParams.get('format') === 'csv');
    }
    if (method !== 'POST') return methodNotAllowed();
    if (!builds) return refused('forbidden');
    if (segments[5] === 'duplicate') return duplicateRoute(route, course);
    if (segments[5] === 'steps') {
      const body = await readBody(request);
      const tab = typeof body?.tab === 'string' ? body.tab : '';
      if (!document.tabs.some((t) => t.id === tab))
        return refused('not_found', { message: 'There is no such page in this knowledgebase.' });
      const check = body?.check === 'read' ? 'read' : 'questions';
      const before = typeof body?.before === 'string' ? body.before : undefined;
      const id = newId();
      if (!(await addStep(ctx.env, { id, course: course.id, tab, check }, before, Date.now())))
        return refused('steps_full');
      return json(await courseAnswer(route, course, true), { status: 201 });
    }
    if (segments[5] === 'questions') return addQuestionRoute(route, course);
    if (segments[5] === 'draft') return draftRoute(route, course);
    return methodNotAllowed();
  }
  // Length 7: one step or one question.
  if (!builds) return refused('forbidden');
  const id = decodeURIComponent(segments[6]!);
  if (segments[5] === 'steps') {
    const all = await stepsOf(ctx.env, course.id);
    const step = all.find((s) => s.id === id);
    if (!step) return refused('not_found');
    if (method === 'DELETE') {
      // A course always keeps one page (courses.md "Making a course").
      if (all.length <= 1) return refused('last_step');
      await removeStep(ctx.env, step.id);
      return json(await courseAnswer(route, course, true));
    }
    if (method === 'PUT') {
      const body = await readBody(request);
      if (body?.check !== 'read' && body?.check !== 'questions') return refused('invalid_change');
      await setStepCheck(ctx.env, step.id, body.check);
      return json(await courseAnswer(route, course, true));
    }
    return methodNotAllowed();
  }
  const question = await questionOf(ctx.env, id);
  if (!question || question.course !== course.id) return refused('not_found');
  if (method === 'PUT') return changeQuestionRoute(route, course, question);
  if (method === 'DELETE') {
    await removeQuestion(ctx.env, question.id);
    return json({ ok: true });
  }
  return methodNotAllowed();
}

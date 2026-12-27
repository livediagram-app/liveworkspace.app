// Building a course (knowledge-course-routes.ts): its settings and state, questions, Draft for Me, Duplicate, Remind.
import { cutText } from '@liveknowledge/document';
import { isAccountId } from '@liveworkspace/auth-client';
import {
  COURSE_DESCRIPTION_MAX,
  COURSE_PEOPLE_MAX,
  COURSE_TITLE_MAX,
  DRAFT_QUESTIONS_MAX,
  QUESTION_EXPLANATION_MAX,
  QUESTION_PROMPT_MAX,
  isCourseAudience,
  isQuestionStyle,
  questionBodyProblem,
  type BuilderQuestion,
  type CourseChange,
  type DraftResult,
  type QuestionBody,
} from '@liveknowledge/api-schema';
import { AI_OFF, AI_OFF_WORDS } from '@liveworkspace/ai';
import { ASK_UNAVAILABLE_WORDS, personAi } from '../knowledge/ai-settings';
import { draftQuestions, pageTextOf } from '../knowledge/course-ai';
import {
  addQuestion,
  addStep,
  courseOf,
  createCourse,
  questionOf,
  questionsOf,
  reorderSteps,
  setStepCheck,
  stepsOf,
  updateCourse,
  updateQuestion,
  type Course,
  type Question,
} from '../knowledge/courses-store';
import { settleCourse } from '../knowledge/course-settle';
import { audienceChoices } from '../knowledge/course-audiences';
import { json } from '../responses';
import type { KnowledgeRoute } from './knowledge-routes';
import {
  allowedAudience,
  authorOf,
  buildsOf,
  isAgent,
  liveSteps,
  newId,
  personOf,
  readBody,
  refused,
  text,
  titleOfTab,
} from './knowledge-course-guards';
import { builderQuestion, courseAnswer } from './knowledge-course-views';

// ---- Changes ----

export async function changeCourse(route: KnowledgeRoute, course: Course): Promise<Response> {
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
      new Set(body.steps).size !== ids.size ||
      !body.steps.every((s) => ids.has(s))
    )
      return refused('invalid_change', {
        message: 'Send every step id, once each, in the new order.',
      });
    await reorderSteps(ctx.env, course.id, body.steps);
  }
  const now = Date.now();
  await updateCourse(ctx.env, course.id, patch, now);
  if (patch.passMark !== undefined && patch.passMark < course.passMark)
    await settleCourse(ctx.env, course.id, now);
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
        ? cutText(body.passage.trim(), 500)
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

export async function addQuestionRoute(route: KnowledgeRoute, course: Course): Promise<Response> {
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

/** A question in the course is a person's to change or take out: whatever an agent writes is a suggestion (courses.md
 *  "Writing questions"), and taking one out takes every learner's answer to it. */
export const agentOnLive = (route: KnowledgeRoute, question: Pick<Question, 'status'>): boolean =>
  isAgent(route.ctx) && question.status === 'live';
export const LIVE_IS_A_PERSONS =
  'An Editor changes or deletes a question that is in the course. Agents change suggestions.';

export async function changeQuestionRoute(
  route: KnowledgeRoute,
  course: Course,
  question: Question,
): Promise<Response> {
  const { ctx } = route;
  if (agentOnLive(route, question)) return refused('forbidden', { message: LIVE_IS_A_PERSONS });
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

export async function draftRoute(route: KnowledgeRoute, course: Course): Promise<Response> {
  const { ctx, document } = route;
  const body = await readBody(ctx.request);
  const steps = await stepsOf(ctx.env, course.id);
  const step = steps.find((s) => s.id === body?.step);
  if (!step) return refused('not_found');
  // No AI for the Editor, their team or its organisation (ai-keys.md "No AI"), or accounts that can't say: nothing runs.
  const ai = await personAi(ctx.env, ctx, document.id, document.teamId, false);
  if (ai === 'ai-off') return json({ error: AI_OFF, message: AI_OFF_WORDS }, { status: 403 });
  if (ai === 'shared-unavailable')
    return json(
      { error: 'ask_unavailable', message: ASK_UNAVAILABLE_WORDS[ai], reason: ai },
      { status: 409 },
    );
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

// Duplicate: a Draft copy with the course's settings, its pages in order and its live questions; no due date, nobody's
// progress (courses.md "The overview").
export async function duplicateRoute(route: KnowledgeRoute, course: Course): Promise<Response> {
  const { ctx, document } = route;
  const id = newId();
  const now = Date.now();
  const title = cutText(`Copy of ${course.title}`, COURSE_TITLE_MAX);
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

/** The least time between two asks of one course's audience (Remind). */
export const COURSE_REMIND_GAP_MS = 86_400_000;

/** Remind: an Editor in person asks the audience again, a new Inbox notice (courses.md "Assigning"). */
export async function remindRoute(route: KnowledgeRoute, course: Course): Promise<Response> {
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

// Courses (docs/specs/030-knowledgebase/courses.md), under /api/documents/<id>/:
//   GET    courses                          the courses the caller may see, with their own progress
//   POST   courses                          a new Draft (an Editor; an agent's is marked as its own)
//   GET    courses/<c>                      the course, its steps and questions (?as=build for whoever builds)
//   PUT    courses/<c>                      settings, audience, Open or Draft, the steps' order (an Editor)
//   DELETE courses/<c>                      (an Editor)
//   POST   courses/<c>/steps                a page as a step (an Editor)
//   PUT    courses/<c>/steps/<s>            { check } (an Editor)
//   DELETE courses/<c>/steps/<s>            (an Editor; an agent's only while no question on it is live)
//   POST   courses/<c>/questions            a question (an Editor's is live; an agent's is a suggestion)
//   PUT    courses/<c>/questions/<q>        change it, or { status: 'live' } to add a suggestion (an Editor in person)
//   DELETE courses/<c>/questions/<q>        (an Editor; an agent's a suggestion alone)
//   POST   courses/<c>/draft                Draft for Me: suggestions from the knowledgebase's AI (an Editor)
//   POST   courses/<c>/duplicate            a Draft copy: settings, pages, live questions (an Editor)
//   POST   courses/<c>/answers              the caller's own answer (a person, in person); { preview: true } marks
//                                           without keeping it (an Editor in person, any state)
//   POST   courses/<c>/done                 { step }: I've read this step's page (a person, in person)
//   GET    courses/<c>/results              every learner's progress and answers (?format=csv) (an Editor in person,
//                                           or an Editor's token)
//   PUT    courses/<c>/marks                an Editor marks a Short Answer; the named signer signs off (in person)
// Agents build, people answer: every answer, confirmation and sign-off is a person's, in person, about themselves.
//
// The routes live beside this entry: knowledge-course-guards.ts (refusals, who builds, request bodies),
// knowledge-course-views.ts (reading courses), knowledge-course-build-routes.ts, knowledge-course-learner-routes.ts
// and knowledge-course-results-route.ts.
import { COURSE_DESCRIPTION_MAX, COURSE_TITLE_MAX } from '@liveknowledge/api-schema';
import {
  addStep,
  courseOf,
  createCourse,
  deleteCourse,
  questionOf,
  questionsOf,
  removeQuestion,
  removeStep,
  setStepCheck,
  stepsOf,
} from '../knowledge/courses-store';
import { COURSES_PUSH_DELAY_MS, settleCourse } from '../knowledge/course-settle';
import { json, methodNotAllowed } from '../responses';
import type { KnowledgeRoute } from './knowledge-routes';
import {
  LIVE_IS_A_PERSONS,
  addQuestionRoute,
  agentOnLive,
  changeCourse,
  changeQuestionRoute,
  draftRoute,
  duplicateRoute,
  remindRoute,
} from './knowledge-course-build-routes';
import {
  allowedAudience,
  buildsOf,
  isAgent,
  newId,
  personOf,
  readBody,
  refused,
  text,
} from './knowledge-course-guards';
import { answerRoute, doneRoute, marksRoute } from './knowledge-course-learner-routes';
import { resultsRoute } from './knowledge-course-results-route';
import { courseAnswer, listCourses } from './knowledge-course-views';

export { COURSE_REMIND_GAP_MS } from './knowledge-course-build-routes';

// ---- Dispatch ----

/** The paths this file answers, by their literal segments (the route probe walks each depth). */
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

export { COURSES_PUSH_DELAY_MS };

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
      // A page is in a course once: one already there (a retry, or two people adding it) changes nothing.
      if ((await stepsOf(ctx.env, course.id)).some((s) => s.tab === tab))
        return json(await courseAnswer(route, course, true));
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
      // It takes the page's questions and everyone's answers to them, which an agent never does.
      if (
        isAgent(ctx) &&
        (await questionsOf(ctx.env, course.id)).some(
          (q) => q.step === step.id && q.status === 'live',
        )
      )
        return refused('forbidden', {
          message: 'An Editor removes a page whose questions are in the course.',
        });
      await removeStep(ctx.env, step.id);
      await settleCourse(ctx.env, course.id, Date.now());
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
    if (agentOnLive(route, question)) return refused('forbidden', { message: LIVE_IS_A_PERSONS });
    await removeQuestion(ctx.env, question.id);
    await settleCourse(ctx.env, course.id, Date.now());
    return json({ ok: true });
  }
  return methodNotAllowed();
}

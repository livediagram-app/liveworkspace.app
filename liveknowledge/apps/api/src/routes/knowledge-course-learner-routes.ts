// Taking a course (knowledge-course-routes.ts): answers, I've Read This, marks and sign-offs, and what follows them.
import {
  type AnswerResult,
  type LearnerQuestion,
  type PreviewAnswerResult,
} from '@liveknowledge/api-schema';
import { isAiRefusal, personAi } from '../knowledge/ai-settings';
import { COURSE_MARK_TRIES, markShortAnswer } from '../knowledge/course-ai';
import { cleanAnswer, markAnswer, scoreOf } from '../knowledge/course-marking';
import {
  answersOf,
  courseOf,
  learnersOf,
  putAnswer,
  questionOf,
  questionsOf,
  setMark,
  setPassed,
  setStepDone,
  startCourse,
  stepsDoneOf,
  stepsOf,
  triesOf,
  type Answer,
  type Course,
  type Question,
  type Step,
} from '../knowledge/courses-store';
import { json } from '../responses';
import type { KnowledgeRoute } from './knowledge-routes';
import { buildsOf, liveSteps, personOf, rate, readBody, refused } from './knowledge-course-guards';
import { courseAnswer, learnerQuestion } from './knowledge-course-views';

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

export async function answerRoute(route: KnowledgeRoute, course: Course): Promise<Response> {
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
  // can't send the model the same question without end. No AI for the learner, their team or their organisation
  // (ai-keys.md "No AI"), or accounts that can't say, and it waits for an Editor too (courses.md "Short Answer").
  if (
    question.body.style === 'short_answer' &&
    course.aiMarking &&
    answer.style === 'short_answer' &&
    (await triesOf(ctx.env, question.id, person)) < COURSE_MARK_TRIES &&
    !isAiRefusal(await personAi(ctx.env, ctx, document.id, document.teamId, false))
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

export async function doneRoute(route: KnowledgeRoute, course: Course): Promise<Response> {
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

export async function marksRoute(route: KnowledgeRoute, course: Course): Promise<Response> {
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

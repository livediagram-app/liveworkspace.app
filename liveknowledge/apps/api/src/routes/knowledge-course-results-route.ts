// A course's results (knowledge-course-routes.ts): every learner's progress and answers, or the same as CSV.
import { type CourseResultRow, type CourseResultsResponse } from '@liveknowledge/api-schema';
import { scoreOnSteps } from '../knowledge/course-settle';
import {
  answersOf,
  learnersOf,
  questionsOf,
  stepsDoneOf,
  stepsOf,
  type Course,
} from '../knowledge/courses-store';
import { namesOf, teamEmailsFor } from '../knowledge/reading-people';
import { json } from '../responses';
import type { KnowledgeRoute } from './knowledge-routes';
import {
  audienceIds,
  isOfAudience,
  liveSteps,
  personOf,
  titleOfTab,
} from './knowledge-course-guards';
import { builderQuestion } from './knowledge-course-views';

// ---- Results ----

// The UTF-8 byte order mark: without it Excel reads the file in its own code page, and "José" as "JosÃ©".
const CSV_BOM = '\uFEFF';

export async function resultsRoute(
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
  const liveIds = new Set(live.map((s) => s.id));
  const audience = await audienceIds(
    document,
    ctx.env,
    course,
    learners.map((l) => l.person),
  );
  const assigned = new Set((await audienceIds(document, ctx.env, course, [])).ids);
  // Chosen People lists the chosen alone; anyone else who started (taken off the list, or who took it unasked) keeps
  // their row, apart from the audience (courses.md "Assigning"): their answers are never dropped from Results.
  const ids = [...new Set([...audience.ids, ...learners.map((l) => l.person)])];
  const names = await namesOf(ctx.env, ids, audience);
  const rows: CourseResultRow[] = ids.map((person) => {
    const own = answers.filter((a) => a.person === person);
    const ownDone = new Set(done.filter((d) => d.person === person).map((d) => d.step));
    const learner = learners.find((l) => l.person === person);
    const score = scoreOnSteps(own, liveIds);
    const named = names.get(person) ?? { name: 'Someone' };
    return {
      person,
      name: named.name,
      ...(named.color ? { color: named.color } : {}),
      assigned: isOfAudience(course, assigned, person),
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
  // The audience first, then anyone apart from it; within each, not yet passed first, then by name.
  rows.sort(
    (a, b) =>
      Number(!a.assigned) - Number(!b.assigned) ||
      Number(!!a.passed) - Number(!!b.passed) ||
      a.name.localeCompare(b.name),
  );
  if (!csv)
    return json({
      rows,
      questions: questions.filter((q) => q.status === 'live').map(builderQuestion),
    } satisfies CourseResultsResponse);
  // An API token never reads a team's emails, as it never reads its member list.
  const emails = await teamEmailsFor(ctx.env, document, personOf(ctx));
  const cell = (v: unknown) => {
    const raw = typeof v === 'string' || typeof v === 'number' ? String(v) : '';
    // A name or page title a spreadsheet would run as a formula is kept as text.
    const s = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const day = (t?: number) => (t ? new Date(t).toISOString().slice(0, 10) : '');
  const stepNames = live.map((s) => titleOfTab(document, s.tab) ?? 'Page');
  const lines = [
    ['Name', 'Email', 'Assigned', 'Started', 'Passed', 'Score', 'Pages done', ...stepNames]
      .map(cell)
      .join(','),
    ...rows.map((r) => {
      const ownDone = new Set(done.filter((d) => d.person === r.person).map((d) => d.step));
      return [
        r.name,
        emails.get(r.person) ?? '',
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
  return new Response(CSV_BOM + lines.join('\n') + '\n', {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': 'private, no-store',
    },
  });
}

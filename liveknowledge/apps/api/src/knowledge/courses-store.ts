// Courses in the knowledgebase's own SQLite (docs/specs/030-knowledgebase/courses.md): each course, its steps (pages,
// in order), the questions on each step, and each learner's answers, finished steps and start and pass. None of it is
// an edit of a page, so it writes through the database that notes nothing (knowledgeDb), as Required Reading does. A
// page deleted for good takes its steps, and their questions and answers, with it.
import type {
  AnswerMark,
  CourseAudience,
  CourseState,
  QuestionAnswer,
  QuestionAuthor,
  QuestionBody,
  StepCheck,
} from '@liveknowledge/api-schema';
import {
  COURSE_PASS_MARK_DEFAULT,
  COURSES_MAX,
  COURSE_STEPS_MAX,
  STEP_QUESTIONS_MAX,
} from '@liveknowledge/api-schema';
import type { DocumentEnv } from '../types';
import { knowledgeDb } from './knowledge-db';

type Exec = (query: string) => unknown;
type ExecRows = (query: string) => { toArray(): Record<string, unknown>[] };

/** The schema step (document-schema.ts V53). Additive, IF NOT EXISTS. */
export function coursesSchemaStep(exec: Exec): void {
  exec(`CREATE TABLE IF NOT EXISTS courses (
    id TEXT PRIMARY KEY, title TEXT NOT NULL, description TEXT, pass_mark INTEGER NOT NULL DEFAULT 80,
    due_at INTEGER, audience TEXT NOT NULL DEFAULT 'everyone'
      CHECK (audience IN ('everyone', 'people', 'organisation')),
    people TEXT NOT NULL DEFAULT '[]', state TEXT NOT NULL DEFAULT 'draft' CHECK (state IN ('draft', 'open')),
    ai_marking INTEGER NOT NULL DEFAULT 1, by_agent INTEGER NOT NULL DEFAULT 0,
    asked_by TEXT, asked_at INTEGER,
    created_by TEXT NOT NULL, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
  )`);
  exec(`CREATE TABLE IF NOT EXISTS course_steps (
    id TEXT PRIMARY KEY, course TEXT NOT NULL, tab TEXT NOT NULL, position INTEGER NOT NULL,
    check_kind TEXT NOT NULL DEFAULT 'questions' CHECK (check_kind IN ('read', 'questions'))
  )`);
  exec('CREATE INDEX IF NOT EXISTS course_steps_course ON course_steps (course, position)');
  exec('CREATE INDEX IF NOT EXISTS course_steps_tab ON course_steps (tab)');
  exec(`CREATE TABLE IF NOT EXISTS course_questions (
    id TEXT PRIMARY KEY, course TEXT NOT NULL, step TEXT NOT NULL, position INTEGER NOT NULL,
    prompt TEXT NOT NULL, explanation TEXT, passage TEXT, body TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'live' CHECK (status IN ('live', 'suggested')),
    author TEXT NOT NULL, created_at INTEGER NOT NULL
  )`);
  exec(
    'CREATE INDEX IF NOT EXISTS course_questions_course ON course_questions (course, step, position)',
  );
  exec(`CREATE TABLE IF NOT EXISTS course_answers (
    question TEXT NOT NULL, person TEXT NOT NULL, course TEXT NOT NULL, step TEXT NOT NULL,
    answer TEXT NOT NULL, mark TEXT NOT NULL CHECK (mark IN ('right', 'wrong', 'waiting')),
    tries INTEGER NOT NULL DEFAULT 1, at INTEGER NOT NULL, PRIMARY KEY (question, person)
  )`);
  exec('CREATE INDEX IF NOT EXISTS course_answers_course ON course_answers (course, person)');
  // (A declined Sign-off's note is step 55's column, `courseAnswerNoteStep`.)
  exec(`CREATE TABLE IF NOT EXISTS course_step_done (
    step TEXT NOT NULL, person TEXT NOT NULL, course TEXT NOT NULL, at INTEGER NOT NULL,
    again INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (step, person)
  )`);
  exec('CREATE INDEX IF NOT EXISTS course_step_done_course ON course_step_done (course, person)');
  exec(`CREATE TABLE IF NOT EXISTS course_learners (
    course TEXT NOT NULL, person TEXT NOT NULL, started_at INTEGER NOT NULL, passed_at INTEGER,
    PRIMARY KEY (course, person)
  )`);
  exec('CREATE INDEX IF NOT EXISTS course_learners_person ON course_learners (person)');
  // A page deleted for good takes its steps and all that hangs off them (a trashed page keeps them: courses.md).
  exec(`CREATE TRIGGER IF NOT EXISTS course_steps_tab_removed AFTER DELETE ON tabs BEGIN
    DELETE FROM course_answers WHERE step IN (SELECT id FROM course_steps WHERE tab = OLD.id);
    DELETE FROM course_step_done WHERE step IN (SELECT id FROM course_steps WHERE tab = OLD.id);
    DELETE FROM course_questions WHERE step IN (SELECT id FROM course_steps WHERE tab = OLD.id);
    DELETE FROM course_steps WHERE tab = OLD.id;
  END`);
}

/** The schema step (document-schema.ts V55): a declined Sign-off's note from its signer (courses.md "Sign-off"), and
 *  an index for the asks waiting on a question. Asks before its ALTER, so it runs again harmlessly. */
export function courseAnswerNoteStep(exec: ExecRows): void {
  const have = new Set(
    exec('PRAGMA table_info(course_answers)')
      .toArray()
      .map((c) => String(c.name)),
  );
  if (have.size > 0 && !have.has('note')) exec('ALTER TABLE course_answers ADD COLUMN note TEXT');
  if (have.size > 0)
    exec('CREATE INDEX IF NOT EXISTS course_answers_waiting ON course_answers (question, mark)');
}

// ---- Rows ----

export type Course = {
  id: string;
  title: string;
  description?: string;
  passMark: number;
  dueAt?: number;
  audience: CourseAudience;
  people: string[];
  state: CourseState;
  aiMarking: boolean;
  byAgent: boolean;
  /** Who last asked its audience to complete it (opened it, or pressed Remind), and when: the Inbox row's. */
  askedBy?: string;
  askedAt?: number;
  createdBy: string;
  createdAt: number;
  updatedAt: number;
};

export type Step = { id: string; course: string; tab: string; position: number; check: StepCheck };

export type Question = {
  id: string;
  course: string;
  step: string;
  position: number;
  prompt: string;
  explanation?: string;
  passage?: string;
  body: QuestionBody;
  status: 'live' | 'suggested';
  author: QuestionAuthor;
  createdAt: number;
};

export type Answer = {
  question: string;
  person: string;
  step: string;
  answer: QuestionAnswer;
  mark: AnswerMark;
  tries: number;
  at: number;
  /** A declined Sign-off's note from its signer. */
  note?: string;
};

export type Learner = { person: string; startedAt: number; passedAt?: number };

const json = <T>(text: string | null | undefined, fallback: T): T => {
  if (!text) return fallback;
  try {
    return JSON.parse(text) as T;
  } catch {
    return fallback;
  }
};

type CourseRow = {
  id: string;
  title: string;
  description: string | null;
  pass_mark: number;
  due_at: number | null;
  audience: CourseAudience;
  people: string;
  state: CourseState;
  ai_marking: number;
  by_agent: number;
  asked_by: string | null;
  asked_at: number | null;
  created_by: string;
  created_at: number;
  updated_at: number;
};

const courseOfRow = (r: CourseRow): Course => ({
  id: r.id,
  title: r.title,
  ...(r.description ? { description: r.description } : {}),
  passMark: r.pass_mark,
  ...(r.due_at ? { dueAt: r.due_at } : {}),
  audience: r.audience,
  people: r.audience === 'people' ? json<string[]>(r.people, []) : [],
  state: r.state,
  aiMarking: r.ai_marking === 1,
  byAgent: r.by_agent === 1,
  ...(r.asked_by && r.asked_at ? { askedBy: r.asked_by, askedAt: r.asked_at } : {}),
  createdBy: r.created_by,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

type QuestionRow = {
  id: string;
  course: string;
  step: string;
  position: number;
  prompt: string;
  explanation: string | null;
  passage: string | null;
  body: string;
  status: 'live' | 'suggested';
  author: string;
  created_at: number;
};

const questionOfRow = (r: QuestionRow): Question => ({
  id: r.id,
  course: r.course,
  step: r.step,
  position: r.position,
  prompt: r.prompt,
  ...(r.explanation ? { explanation: r.explanation } : {}),
  ...(r.passage ? { passage: r.passage } : {}),
  body: json<QuestionBody>(r.body, { style: 'confirm_read' }),
  status: r.status,
  author: json<QuestionAuthor>(r.author, { kind: 'person' }),
  createdAt: r.created_at,
});

// ---- Courses ----

export async function allCourses(env: DocumentEnv): Promise<Course[]> {
  const { results } = await knowledgeDb(env)
    .prepare('SELECT * FROM courses ORDER BY created_at, id')
    .all<CourseRow>();
  return (results ?? []).map(courseOfRow);
}

export async function courseOf(env: DocumentEnv, id: string): Promise<Course | null> {
  const row = await knowledgeDb(env)
    .prepare('SELECT * FROM courses WHERE id = ?')
    .bind(id)
    .first<CourseRow>();
  return row ? courseOfRow(row) : null;
}

/** A new Draft, while the knowledgebase holds fewer than COURSES_MAX: one statement. */
export async function createCourse(
  env: DocumentEnv,
  input: {
    id: string;
    title: string;
    description?: string;
    byAgent: boolean;
    by: string;
    /** Who it is for from the start (the column's default is Everyone). */
    audience?: CourseAudience;
    people?: readonly string[];
  },
  now: number,
): Promise<boolean> {
  const res = await knowledgeDb(env)
    .prepare(
      `INSERT INTO courses (id, title, description, pass_mark, by_agent, created_by, created_at, updated_at,
           audience, people)
         SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?7, ?9, ?10 WHERE (SELECT COUNT(*) FROM courses) < ?8`,
    )
    .bind(
      input.id,
      input.title,
      input.description ?? null,
      COURSE_PASS_MARK_DEFAULT,
      input.byAgent ? 1 : 0,
      input.by,
      now,
      COURSES_MAX,
      input.audience ?? 'everyone',
      JSON.stringify(input.people ?? []),
    )
    .run();
  return (res.meta.changes ?? 0) > 0;
}

export async function updateCourse(
  env: DocumentEnv,
  id: string,
  patch: Partial<{
    title: string;
    description: string | null;
    passMark: number;
    dueAt: number | null;
    audience: CourseAudience;
    people: string[];
    state: CourseState;
    aiMarking: boolean;
    byAgent: boolean;
    asked: { by: string; at: number };
  }>,
  now: number,
): Promise<void> {
  const sets: string[] = [];
  const values: unknown[] = [];
  const put = (column: string, value: unknown) => {
    sets.push(`${column} = ?`);
    values.push(value);
  };
  if (patch.title !== undefined) put('title', patch.title);
  if (patch.description !== undefined) put('description', patch.description);
  if (patch.passMark !== undefined) put('pass_mark', patch.passMark);
  if (patch.dueAt !== undefined) put('due_at', patch.dueAt);
  if (patch.audience !== undefined) put('audience', patch.audience);
  if (patch.people !== undefined) put('people', JSON.stringify(patch.people));
  if (patch.state !== undefined) put('state', patch.state);
  if (patch.aiMarking !== undefined) put('ai_marking', patch.aiMarking ? 1 : 0);
  if (patch.byAgent !== undefined) put('by_agent', patch.byAgent ? 1 : 0);
  if (patch.asked !== undefined) {
    put('asked_by', patch.asked.by);
    put('asked_at', patch.asked.at);
  }
  put('updated_at', now);
  await knowledgeDb(env)
    .prepare(`UPDATE courses SET ${sets.join(', ')} WHERE id = ?`)
    .bind(...values, id)
    .run();
}

export async function deleteCourse(env: DocumentEnv, id: string): Promise<void> {
  const db = knowledgeDb(env);
  await db.batch(
    ['course_answers', 'course_step_done', 'course_learners', 'course_questions', 'course_steps']
      .map((t) => db.prepare(`DELETE FROM ${t} WHERE course = ?`).bind(id))
      .concat(db.prepare('DELETE FROM courses WHERE id = ?').bind(id)),
  );
}

// ---- Steps ----

export async function stepsOf(env: DocumentEnv, course: string): Promise<Step[]> {
  const { results } = await knowledgeDb(env)
    .prepare(
      'SELECT id, course, tab, position, check_kind FROM course_steps WHERE course = ? ORDER BY position, id',
    )
    .bind(course)
    .all<{ id: string; course: string; tab: string; position: number; check_kind: StepCheck }>();
  return (results ?? []).map((r) => ({
    id: r.id,
    course: r.course,
    tab: r.tab,
    position: r.position,
    check: r.check_kind,
  }));
}

/** Every course's step count and the tabs they use: one read for the list. */
export async function allSteps(env: DocumentEnv): Promise<Step[]> {
  const { results } = await knowledgeDb(env)
    .prepare(
      'SELECT id, course, tab, position, check_kind FROM course_steps ORDER BY course, position, id',
    )
    .all<{ id: string; course: string; tab: string; position: number; check_kind: StepCheck }>();
  return (results ?? []).map((r) => ({
    id: r.id,
    course: r.course,
    tab: r.tab,
    position: r.position,
    check: r.check_kind,
  }));
}

/** A page as a step, at the end or before another: false when the course is full. */
export async function addStep(
  env: DocumentEnv,
  step: { id: string; course: string; tab: string; check: StepCheck },
  before: string | undefined,
  now: number,
): Promise<boolean> {
  const steps = await stepsOf(env, step.course);
  if (steps.length >= COURSE_STEPS_MAX) return false;
  const order = steps.map((s) => s.id);
  const at = before ? order.indexOf(before) : -1;
  order.splice(at < 0 ? order.length : at, 0, step.id);
  const db = knowledgeDb(env);
  await db.batch([
    db
      .prepare(
        'INSERT INTO course_steps (id, course, tab, position, check_kind) VALUES (?, ?, ?, ?, ?)',
      )
      .bind(step.id, step.course, step.tab, order.indexOf(step.id), step.check),
    ...order
      .filter((id) => id !== step.id)
      .map((id) =>
        db.prepare('UPDATE course_steps SET position = ? WHERE id = ?').bind(order.indexOf(id), id),
      ),
    db.prepare('UPDATE courses SET updated_at = ? WHERE id = ?').bind(now, step.course),
  ]);
  return true;
}

export async function reorderSteps(
  env: DocumentEnv,
  course: string,
  order: string[],
): Promise<void> {
  const db = knowledgeDb(env);
  await db.batch(
    order.map((id, i) =>
      db
        .prepare('UPDATE course_steps SET position = ? WHERE id = ? AND course = ?')
        .bind(i, id, course),
    ),
  );
}

export async function setStepCheck(
  env: DocumentEnv,
  step: string,
  check: StepCheck,
): Promise<void> {
  await knowledgeDb(env)
    .prepare('UPDATE course_steps SET check_kind = ? WHERE id = ?')
    .bind(check, step)
    .run();
}

export async function removeStep(env: DocumentEnv, step: string): Promise<void> {
  const db = knowledgeDb(env);
  await db.batch([
    db.prepare('DELETE FROM course_answers WHERE step = ?').bind(step),
    db.prepare('DELETE FROM course_step_done WHERE step = ?').bind(step),
    db.prepare('DELETE FROM course_questions WHERE step = ?').bind(step),
    db.prepare('DELETE FROM course_steps WHERE id = ?').bind(step),
  ]);
}

// ---- Questions ----

export async function questionsOf(env: DocumentEnv, course: string): Promise<Question[]> {
  const { results } = await knowledgeDb(env)
    .prepare('SELECT * FROM course_questions WHERE course = ? ORDER BY step, position, created_at')
    .bind(course)
    .all<QuestionRow>();
  return (results ?? []).map(questionOfRow);
}

export async function questionOf(env: DocumentEnv, id: string): Promise<Question | null> {
  const row = await knowledgeDb(env)
    .prepare('SELECT * FROM course_questions WHERE id = ?')
    .bind(id)
    .first<QuestionRow>();
  return row ? questionOfRow(row) : null;
}

/** A question at the end of its step: false when the step holds as many as it can. */
export async function addQuestion(
  env: DocumentEnv,
  q: Omit<Question, 'position'>,
): Promise<boolean> {
  const res = await knowledgeDb(env)
    .prepare(
      `INSERT INTO course_questions (id, course, step, position, prompt, explanation, passage, body, status, author, created_at)
         SELECT ?1, ?2, ?3, COALESCE((SELECT MAX(position) + 1 FROM course_questions WHERE step = ?3), 0),
                ?4, ?5, ?6, ?7, ?8, ?9, ?10
          WHERE (SELECT COUNT(*) FROM course_questions WHERE step = ?3) < ?11`,
    )
    .bind(
      q.id,
      q.course,
      q.step,
      q.prompt,
      q.explanation ?? null,
      q.passage ?? null,
      JSON.stringify(q.body),
      q.status,
      JSON.stringify(q.author),
      q.createdAt,
      STEP_QUESTIONS_MAX,
    )
    .run();
  return (res.meta.changes ?? 0) > 0;
}

export async function updateQuestion(
  env: DocumentEnv,
  id: string,
  patch: Partial<{
    prompt: string;
    explanation: string | null;
    passage: string | null;
    body: QuestionBody;
    status: 'live';
  }>,
): Promise<void> {
  const sets: string[] = [];
  const values: unknown[] = [];
  const set = (column: string, value: unknown) => {
    sets.push(`${column} = ?`);
    values.push(value);
  };
  if (patch.prompt !== undefined) set('prompt', patch.prompt);
  if (patch.explanation !== undefined) set('explanation', patch.explanation);
  if (patch.passage !== undefined) set('passage', patch.passage);
  if (patch.body !== undefined) set('body', JSON.stringify(patch.body));
  if (patch.status !== undefined) set('status', patch.status);
  if (sets.length === 0) return;
  await knowledgeDb(env)
    .prepare(`UPDATE course_questions SET ${sets.join(', ')} WHERE id = ?`)
    .bind(...values, id)
    .run();
}

export async function removeQuestion(env: DocumentEnv, id: string): Promise<void> {
  const db = knowledgeDb(env);
  await db.batch([
    db.prepare('DELETE FROM course_answers WHERE question = ?').bind(id),
    db.prepare('DELETE FROM course_questions WHERE id = ?').bind(id),
  ]);
}

// ---- Learners ----

export async function answersOf(
  env: DocumentEnv,
  course: string,
  person?: string,
): Promise<Answer[]> {
  const db = knowledgeDb(env);
  const stmt = person
    ? db
        .prepare('SELECT * FROM course_answers WHERE course = ? AND person = ?')
        .bind(course, person)
    : db.prepare('SELECT * FROM course_answers WHERE course = ?').bind(course);
  const { results } = await stmt.all<AnswerRow>();
  return (results ?? []).map(answerOfRow);
}

type AnswerRow = {
  question: string;
  person: string;
  step: string;
  answer: string;
  mark: AnswerMark;
  tries: number;
  at: number;
  note?: string | null;
};

const answerOfRow = (r: AnswerRow): Answer => ({
  question: r.question,
  person: r.person,
  step: r.step,
  answer: json<QuestionAnswer>(r.answer, { style: 'confirm_read', confirmed: true }),
  mark: r.mark,
  tries: r.tries,
  at: r.at,
  ...(r.note ? { note: r.note } : {}),
});

/** The answers still waiting on these questions (a Sign-off's asks), oldest first: one read through the waiting
 *  index, at most `limit`. */
export async function waitingAnswersOf(
  env: DocumentEnv,
  questions: readonly string[],
  limit: number,
): Promise<Answer[]> {
  if (questions.length === 0) return [];
  const { results } = await knowledgeDb(env)
    .prepare(
      `SELECT * FROM course_answers WHERE mark = 'waiting'
         AND question IN (SELECT value FROM json_each(?)) ORDER BY at, question, person LIMIT ?`,
    )
    .bind(JSON.stringify(questions), limit)
    .all<AnswerRow>();
  return (results ?? []).map(answerOfRow);
}

/** How many times the person has answered the question: 0 before their first. */
export async function triesOf(env: DocumentEnv, question: string, person: string): Promise<number> {
  const row = await knowledgeDb(env)
    .prepare('SELECT tries FROM course_answers WHERE question = ? AND person = ?')
    .bind(question, person)
    .first<{ tries: number }>();
  return row?.tries ?? 0;
}

/** The person's answer: a first answer, or another try (its count goes up). */
export async function putAnswer(
  env: DocumentEnv,
  a: {
    question: string;
    person: string;
    course: string;
    step: string;
    answer: QuestionAnswer;
    mark: AnswerMark;
  },
  now: number,
): Promise<void> {
  await knowledgeDb(env)
    .prepare(
      `INSERT INTO course_answers (question, person, course, step, answer, mark, tries, at)
         VALUES (?, ?, ?, ?, ?, ?, 1, ?)
       ON CONFLICT (question, person) DO UPDATE SET answer = excluded.answer, mark = excluded.mark,
         tries = course_answers.tries + 1, at = excluded.at, note = NULL`,
    )
    .bind(a.question, a.person, a.course, a.step, JSON.stringify(a.answer), a.mark, now)
    .run();
}

/** An Editor's mark on a Short Answer, or a Sign-off signed or declined (with the signer's note, or none): the mark
 *  and the note change. `waitingOnly` changes it only while it waits, so two presses never answer one ask twice. */
export async function setMark(
  env: DocumentEnv,
  question: string,
  person: string,
  mark: AnswerMark,
  opts: { note?: string; waitingOnly?: boolean } = {},
): Promise<boolean> {
  const res = await knowledgeDb(env)
    .prepare(
      `UPDATE course_answers SET mark = ?, note = ? WHERE question = ? AND person = ?${
        opts.waitingOnly ? " AND mark = 'waiting'" : ''
      }`,
    )
    .bind(mark, opts.note ?? null, question, person)
    .run();
  return (res.meta.changes ?? 0) > 0;
}

export async function stepsDoneOf(
  env: DocumentEnv,
  course: string,
  person?: string,
): Promise<{ step: string; person: string; at: number }[]> {
  const db = knowledgeDb(env);
  const stmt = person
    ? db
        .prepare(
          'SELECT step, person, at FROM course_step_done WHERE course = ? AND person = ? AND again = 0',
        )
        .bind(course, person)
    : db
        .prepare('SELECT step, person, at FROM course_step_done WHERE course = ? AND again = 0')
        .bind(course);
  const { results } = await stmt.all<{ step: string; person: string; at: number }>();
  return results ?? [];
}

/** The steps the person finished before their page changed and was asked to be read again (courses.md). */
export async function stepsAgainOf(
  env: DocumentEnv,
  course: string,
  person: string,
): Promise<Set<string>> {
  const { results } = await knowledgeDb(env)
    .prepare('SELECT step FROM course_step_done WHERE course = ? AND person = ? AND again = 1')
    .bind(course, person)
    .all<{ step: string }>();
  return new Set((results ?? []).map((r) => r.step));
}

export async function setStepDone(
  env: DocumentEnv,
  course: string,
  step: string,
  person: string,
  done: boolean,
  now: number,
): Promise<void> {
  const db = knowledgeDb(env);
  await (
    done
      ? db
          .prepare(
            `INSERT INTO course_step_done (step, person, course, at) VALUES (?, ?, ?, ?)
             ON CONFLICT (step, person) DO UPDATE SET at = excluded.at, again = 0 WHERE again = 1`,
          )
          .bind(step, person, course, now)
      : db.prepare('DELETE FROM course_step_done WHERE step = ? AND person = ?').bind(step, person)
  ).run();
}

export async function learnersOf(env: DocumentEnv, course: string): Promise<Learner[]> {
  const { results } = await knowledgeDb(env)
    .prepare('SELECT person, started_at, passed_at FROM course_learners WHERE course = ?')
    .bind(course)
    .all<{ person: string; started_at: number; passed_at: number | null }>();
  return (results ?? []).map((r) => ({
    person: r.person,
    startedAt: r.started_at,
    ...(r.passed_at ? { passedAt: r.passed_at } : {}),
  }));
}

/** Every course's learners, by course: one read for the list. */
export async function allLearners(env: DocumentEnv): Promise<Map<string, Learner[]>> {
  const { results } = await knowledgeDb(env)
    .prepare('SELECT course, person, started_at, passed_at FROM course_learners')
    .all<{ course: string; person: string; started_at: number; passed_at: number | null }>();
  const out = new Map<string, Learner[]>();
  for (const r of results ?? []) {
    const list = out.get(r.course) ?? [];
    list.push({
      person: r.person,
      startedAt: r.started_at,
      ...(r.passed_at ? { passedAt: r.passed_at } : {}),
    });
    out.set(r.course, list);
  }
  return out;
}

/** Every step the person finished, across courses: one read for the list. */
export async function doneByPerson(
  env: DocumentEnv,
  person: string,
): Promise<Map<string, Set<string>>> {
  const { results } = await knowledgeDb(env)
    .prepare('SELECT course, step FROM course_step_done WHERE person = ? AND again = 0')
    .bind(person)
    .all<{ course: string; step: string }>();
  const out = new Map<string, Set<string>>();
  for (const r of results ?? []) {
    const set = out.get(r.course) ?? new Set<string>();
    set.add(r.step);
    out.set(r.course, set);
  }
  return out;
}

export async function startCourse(
  env: DocumentEnv,
  course: string,
  person: string,
  now: number,
): Promise<void> {
  await knowledgeDb(env)
    .prepare(
      'INSERT INTO course_learners (course, person, started_at) VALUES (?, ?, ?) ON CONFLICT DO NOTHING',
    )
    .bind(course, person, now)
    .run();
}

export async function setPassed(
  env: DocumentEnv,
  course: string,
  person: string,
  passedAt: number | null,
): Promise<void> {
  await knowledgeDb(env)
    .prepare('UPDATE course_learners SET passed_at = ? WHERE course = ? AND person = ?')
    .bind(passedAt, course, person)
    .run();
}

/** A page saved with Ask Everyone to Read Again (courses.md "When a page changes"): every finished step on it goes
 *  back to not done and those learners lose Passed; their answers stay. Answers how many steps went back. */
export async function askStepsAgain(env: DocumentEnv, tab: string): Promise<number> {
  const db = knowledgeDb(env);
  const [, cleared] = await db.batch([
    db
      .prepare(
        `UPDATE course_learners SET passed_at = NULL WHERE passed_at IS NOT NULL AND EXISTS (
           SELECT 1 FROM course_step_done d JOIN course_steps s ON s.id = d.step
            WHERE s.tab = ? AND d.again = 0 AND d.course = course_learners.course AND d.person = course_learners.person)`,
      )
      .bind(tab),
    db
      .prepare(
        'UPDATE course_step_done SET again = 1 WHERE again = 0 AND step IN (SELECT id FROM course_steps WHERE tab = ?)',
      )
      .bind(tab),
  ]);
  return cleared?.meta.changes ?? 0;
}

// Courses (docs/specs/030-knowledgebase/courses.md) on the wire: a knowledgebase's courses, their steps (pages, in
// order) and the questions on each step, in ten styles; a learner's answers and progress; an Editor's Results. The
// api stores and marks them (apps/api/src/knowledge/courses*.ts); the editor draws the Courses view.
//
// A question's `body` holds its answer key. The api sends the key only to whoever builds the course (an Editor, or an
// Editor's token) and to a learner after they answered; every other answer carries `LearnerQuestion`, the key taken
// out and Put in Order's and Match Pairs' items shuffled.

/** The ten question styles (courses.md "Question styles"). */
export const QUESTION_STYLES = [
  'multiple_choice',
  'true_false',
  'scenario',
  'put_in_order',
  'match_pairs',
  'fill_the_gap',
  'short_answer',
  'spot_it',
  'confirm_read',
  'sign_off',
] as const;
export type QuestionStyle = (typeof QUESTION_STYLES)[number];
export const isQuestionStyle = (v: unknown): v is QuestionStyle =>
  typeof v === 'string' && (QUESTION_STYLES as readonly string[]).includes(v);

/** The Add a Question gallery's five groups, in order, and the styles in each. */
export const QUESTION_GROUPS: readonly {
  id: 'pick' | 'arrange' | 'type' | 'page' | 'person';
  name: string;
  styles: readonly QuestionStyle[];
}[] = [
  { id: 'pick', name: 'Pick an Answer', styles: ['multiple_choice', 'true_false', 'scenario'] },
  { id: 'arrange', name: 'Arrange', styles: ['put_in_order', 'match_pairs'] },
  { id: 'type', name: 'Type an Answer', styles: ['fill_the_gap', 'short_answer'] },
  { id: 'page', name: 'On the Page', styles: ['spot_it', 'confirm_read'] },
  { id: 'person', name: 'From a Person', styles: ['sign_off'] },
];

export const QUESTION_STYLE_NAMES: Readonly<Record<QuestionStyle, string>> = {
  multiple_choice: 'Multiple Choice',
  true_false: 'True or False',
  scenario: 'Scenario',
  put_in_order: 'Put in Order',
  match_pairs: 'Match Pairs',
  fill_the_gap: 'Fill the Gap',
  short_answer: 'Short Answer',
  spot_it: 'Spot It',
  confirm_read: 'Confirm I’ve Read',
  sign_off: 'Sign-off',
};

export const QUESTION_STYLE_LINES: Readonly<Record<QuestionStyle, string>> = {
  multiple_choice: 'One right answer, or every one that applies.',
  true_false: 'A statement from the page to judge.',
  scenario: 'A short story, then what would you do?',
  put_in_order: 'Drag the steps of a process into order.',
  match_pairs: 'Join each term to what it means.',
  fill_the_gap: 'Type the missing word or number.',
  short_answer: 'Free text, marked by AI or by a person.',
  spot_it: 'Pick the passage that answers it.',
  confirm_read: 'A tick and a date, as Required Reading.',
  sign_off: 'Someone confirms it was done for real.',
};

// ---- Bounds (courses.md "Bounds") ----
export const COURSES_MAX = 50;
export const COURSE_STEPS_MAX = 60;
export const STEP_QUESTIONS_MAX = 10;
export const QUESTION_OPTIONS_MAX = 8;
export const COURSE_PEOPLE_MAX = 200;
export const COURSE_ANSWERS_PER_MINUTE = 30;
export const COURSE_TITLE_MAX = 120;
export const COURSE_DESCRIPTION_MAX = 500;
export const QUESTION_PROMPT_MAX = 300;
export const QUESTION_EXPLANATION_MAX = 500;
export const QUESTION_TEXT_MAX = 200;
export const SHORT_ANSWER_MAX = 1000;
export const COURSE_PASS_MARK_DEFAULT = 80;
export const DRAFT_QUESTIONS_MAX = 5;
/** A signer's note when they decline a Sign-off (courses.md "Sign-off"). */
export const SIGN_OFF_NOTE_MAX = 300;

/** Everyone in the team, the people an Editor chose, or every member of the organisation. */
export type CourseAudience = 'everyone' | 'people' | 'organisation';
export const isCourseAudience = (v: unknown): v is CourseAudience =>
  v === 'everyone' || v === 'people' || v === 'organisation';

export type CourseState = 'draft' | 'open';

/** How a step checks: the learner confirms they read the page, or answers its questions. */
export type StepCheck = 'read' | 'questions';

/** Who wrote a question, and whether it is part of the course yet: a draft by AI or an agent waits as a suggestion. */
export type QuestionAuthor = { kind: 'person' | 'ai' | 'agent'; id?: string; name?: string };

export type Choice = { id: string; text: string };
export type Pair = { id: string; left: string; right: string };

/** Each style's body, its answer key included. */
export type QuestionBody =
  | { style: 'multiple_choice'; options: Choice[]; correct: string[]; multi: boolean }
  | { style: 'true_false'; correct: boolean }
  | { style: 'scenario'; scenario: string; options: Choice[]; correct: string[] }
  | { style: 'put_in_order'; items: Choice[] }
  | { style: 'match_pairs'; pairs: Pair[] }
  | { style: 'fill_the_gap'; accepted: string[] }
  | { style: 'short_answer'; model: string }
  | { style: 'spot_it'; passages: Choice[]; correct: string }
  | { style: 'confirm_read' }
  | { style: 'sign_off'; signer: string; signerName?: string; what: string };

/** The same body as a learner sees it before answering: no key; items shuffled. */
export type LearnerBody =
  | { style: 'multiple_choice'; options: Choice[]; multi: boolean }
  | { style: 'true_false' }
  | { style: 'scenario'; scenario: string; options: Choice[] }
  | { style: 'put_in_order'; items: Choice[] }
  | { style: 'match_pairs'; lefts: Choice[]; rights: Choice[] }
  | { style: 'fill_the_gap' }
  | { style: 'short_answer' }
  | { style: 'spot_it'; passages: Choice[] }
  | { style: 'confirm_read' }
  // Who signs is named, never their account id: a learner reads the knowledgebase as a Viewer may.
  | { style: 'sign_off'; signerName?: string; what: string };

/** A learner's answer, by style. */
export type QuestionAnswer =
  | { style: 'multiple_choice' | 'scenario'; picked: string[] }
  | { style: 'true_false'; value: boolean }
  | { style: 'put_in_order'; order: string[] }
  | { style: 'match_pairs'; pairs: Record<string, string> }
  | { style: 'fill_the_gap'; text: string }
  | { style: 'short_answer'; text: string }
  | { style: 'spot_it'; picked: string }
  | { style: 'confirm_read'; confirmed: true }
  | { style: 'sign_off'; request: true };

/** How an answer was marked: right, wrong, or waiting (a Short Answer nobody has marked yet, a Sign-off not yet
 *  signed). */
export type AnswerMark = 'right' | 'wrong' | 'waiting';

export type QuestionCommon = {
  id: string;
  step: string;
  prompt: string;
  explanation?: string;
  /** The words on the page the question is about. */
  passage?: string;
  /** Whether it is part of the course (`live`), or a draft waiting for an Editor to add it (`suggested`). */
  status: 'live' | 'suggested';
  author: QuestionAuthor;
};

/** A question as whoever builds the course sees it. */
export type BuilderQuestion = QuestionCommon & { body: QuestionBody };

/** One learner waiting for the caller to sign off (courses.md "Sign-off"), as the signer sees them on the step: their
 *  name and when they asked. `ask` names the ask for `PUT .../marks`, never the learner's account id. */
export type SignOffAsk = { ask: string; name: string; color?: string; at: number };

/** A question as a learner sees it, with their own answer once they gave one (then the key comes too, for the
 *  feedback). */
export type LearnerQuestion = QuestionCommon & {
  body: LearnerBody;
  mine?: {
    answer: QuestionAnswer;
    mark: AnswerMark;
    tries: number;
    at: number;
    key?: QuestionBody;
    /** A declined Sign-off's note from its signer. */
    note?: string;
  };
  /** A Sign-off the caller signs: who is waiting for them, oldest first (empty while nobody is). Absent on every
   *  other question, and to anyone but its signer. */
  waiting?: SignOffAsk[];
};

export type CourseStep = {
  id: string;
  /** The page's id, and its title as the tree has it now. */
  tab: string;
  title: string;
  check: StepCheck;
  /** The page is in the Trash: Build marks it, Learn skips it. */
  missing?: boolean;
  /** The caller's own state: done, and when; `again` once the page changed after they finished it. */
  mine?: { done: boolean; at?: number; again?: boolean };
};

export type CourseCounts = { assigned: number; started: number; passed: number };

export type CourseMine = {
  assigned: boolean;
  started?: number;
  passed?: number;
  /** Steps done of the steps there are (missing pages not counted). */
  done: number;
  total: number;
  /** The share of marked questions answered right, 0 to 100; absent before any. */
  score?: number;
  overdue?: boolean;
};

export type CourseSummary = {
  id: string;
  title: string;
  description?: string;
  state: CourseState;
  audience: CourseAudience;
  passMark: number;
  dueAt?: number;
  steps: number;
  /** An agent made it and no Editor has opened it yet. */
  byAgent?: boolean;
  counts: CourseCounts;
  mine: CourseMine;
  updatedAt: number;
};

/** Which audiences whoever builds may pick (courses.md "Assigning"): Everyone needs a team's knowledgebase; The
 *  Organisation needs that team in an organisation and the caller one of its admins. */
export type CourseAudienceChoices = {
  everyone: boolean;
  organisation: boolean;
  /** Whether the knowledgebase is a team's and the caller one of its admins (or its organisation's): Everyone in the
   *  Team then. A team's knowledgebase with `everyone` false is one whose Editor is not its admin. */
  teamAdmin?: boolean;
  /** The organisation's name, when it may be picked. */
  organisationName?: string;
};

/** `GET .../courses`: the courses the caller may see, theirs first; `builds` when they may switch to Build, and then
 *  `audiences`, what they may assign. */
export type CoursesResponse = {
  courses: CourseSummary[];
  builds: boolean;
  max: number;
  audiences?: CourseAudienceChoices;
};

/** `GET .../courses/<id>`: the course with its steps and questions, as the caller may see them. */
export type CourseResponse = {
  course: CourseSummary & {
    people?: string[];
    aiMarking: boolean;
  };
  steps: CourseStep[];
  /** Learner questions, or builder questions with `?as=build` for whoever builds. */
  questions: (LearnerQuestion | BuilderQuestion)[];
  builds: boolean;
  /** For whoever builds: which audiences they may assign. */
  audiences?: CourseAudienceChoices;
  /** For whoever builds, with `?as=build`: the people Chosen People may name (courses.md "Agents build, people
   *  answer"): the team's joined members (a personal knowledgebase's owner) and anyone chosen already, by name. */
  candidates?: CourseCandidate[];
};

/** One person Chosen People may name, as whoever builds a course sees them. */
export type CourseCandidate = { id: string; name: string };

/** `POST .../courses`: a new course, a Draft. */
export type CourseCreate = { title: string; description?: string };

/** `PUT .../courses/<id>`: any of these. `steps` reorders the steps (every step id, in the new order). */
export type CourseChange = {
  title?: string;
  description?: string | null;
  passMark?: number;
  dueAt?: number | null;
  audience?: CourseAudience;
  people?: string[];
  state?: CourseState;
  aiMarking?: boolean;
  steps?: string[];
};

/** `POST .../courses/<id>/steps`: a page as a step, at the end or before another step. */
export type StepCreate = { tab: string; check?: StepCheck; before?: string };

/** `POST .../courses/<id>/questions`: a question on a step. */
export type QuestionCreate = {
  step: string;
  prompt: string;
  explanation?: string;
  passage?: string;
  body: QuestionBody;
};

/** `PUT .../courses/<id>/questions/<qid>`: any of these; `status: 'live'` adds a suggestion to the course. */
export type QuestionChange = {
  prompt?: string;
  explanation?: string | null;
  passage?: string | null;
  body?: QuestionBody;
  status?: 'live';
};

/** `POST .../courses/<id>/answers`: the caller's own answer. */
export type AnswerSubmit = { question: string; answer: QuestionAnswer };

/** What the learner is told after answering. */
export type AnswerResult = {
  question: LearnerQuestion;
  step: CourseStep;
  mine: CourseMine;
};

/** `POST .../answers` with `preview: true`: an Editor's answer in Preview as a Learner, marked and never kept. */
export type PreviewAnswerResult = { question: LearnerQuestion };

/** `POST .../courses/<id>/draft`: Draft for Me on a step. */
export type DraftRequest = { step: string; count?: number; styles?: QuestionStyle[] };
export type DraftResult =
  | { outcome: 'drafted'; questions: BuilderQuestion[] }
  | { outcome: 'no_ai' }
  | { outcome: 'out_of_credits' }
  | { outcome: 'failed' }
  /** The page holds too little to ask about (headings alone). */
  | { outcome: 'too_little' };

/** One learner's row in Results (an Editor's). */
export type CourseResultRow = {
  person: string;
  name: string;
  color?: string;
  assigned: boolean;
  started?: number;
  passed?: number;
  done: number;
  total: number;
  score?: number;
  /** Their answer to each question, by question id. */
  answers: Record<string, { mark: AnswerMark; tries: number; text?: string }>;
};

/** `GET .../courses/<id>/results`. */
export type CourseResultsResponse = { rows: CourseResultRow[]; questions: BuilderQuestion[] };

/** `PUT .../courses/<id>/marks`: an Editor marks a Short Answer (`person`, the learner); the named signer signs off
 *  (`right`) or declines (`wrong`, with an optional `note`) an ask (`ask`, from `waiting`). */
export type MarkSubmit = {
  question: string;
  mark: 'right' | 'wrong';
  person?: string;
  ask?: string;
  note?: string;
};

// ---- Validation, shared by the api and the editor's question form ----

const str = (v: unknown, max: number): v is string =>
  typeof v === 'string' && v.trim().length > 0 && v.length <= max;

const fields = (v: unknown): Record<string, unknown> | null =>
  v !== null && typeof v === 'object' ? (v as Record<string, unknown>) : null;

const isChoice = (v: unknown): v is Choice => {
  const c = fields(v);
  return c !== null && str(c.id, 40) && str(c.text, QUESTION_TEXT_MAX);
};

const isPair = (v: unknown): v is Pair => {
  const p = fields(v);
  return (
    p !== null && str(p.id, 40) && str(p.left, QUESTION_TEXT_MAX) && str(p.right, QUESTION_TEXT_MAX)
  );
};

const choices = (v: unknown, min: number): v is Choice[] =>
  Array.isArray(v) &&
  v.length >= min &&
  v.length <= QUESTION_OPTIONS_MAX &&
  v.every(isChoice) &&
  new Set(v.map((c) => c.id)).size === v.length;

/** Why a question body can't be stored, in words for the form; null when it can. */
export function questionBodyProblem(body: unknown): string | null {
  if (!body || typeof body !== 'object') return 'Pick a question style.';
  const b = body as Record<string, unknown>;
  switch (b.style) {
    case 'multiple_choice':
    case 'scenario': {
      if (b.style === 'scenario' && !str(b.scenario, QUESTION_EXPLANATION_MAX))
        return 'Write the scenario.';
      if (!choices(b.options, 2))
        return `Give 2 to ${QUESTION_OPTIONS_MAX} options, each with words.`;
      const ids = new Set<string>(b.options.map((o) => o.id));
      const correct: unknown = b.correct;
      if (
        !Array.isArray(correct) ||
        correct.length === 0 ||
        !correct.every((c) => typeof c === 'string' && ids.has(c))
      )
        return 'Mark the right answer.';
      if ((b.style === 'scenario' || b.multi !== true) && correct.length !== 1)
        return 'Mark one right answer.';
      return null;
    }
    case 'true_false':
      return typeof b.correct === 'boolean' ? null : 'Say whether the statement is true.';
    case 'put_in_order':
      return choices(b.items, 3)
        ? null
        : `Give 3 to ${QUESTION_OPTIONS_MAX} items, in the right order.`;
    case 'match_pairs':
      return Array.isArray(b.pairs) &&
        b.pairs.length >= 2 &&
        b.pairs.length <= 6 &&
        b.pairs.every(isPair) &&
        new Set(b.pairs.map((p) => p.id)).size === b.pairs.length
        ? null
        : 'Give 2 to 6 pairs, each with both sides.';
    case 'fill_the_gap':
      return Array.isArray(b.accepted) &&
        b.accepted.length > 0 &&
        b.accepted.length <= QUESTION_OPTIONS_MAX &&
        b.accepted.every((a) => str(a, QUESTION_TEXT_MAX))
        ? null
        : 'Give at least one accepted answer.';
    case 'short_answer':
      return str(b.model, QUESTION_EXPLANATION_MAX)
        ? null
        : 'Write a model answer to mark against.';
    case 'spot_it': {
      if (!choices(b.passages, 2))
        return `Give 2 to ${QUESTION_OPTIONS_MAX} passages from the page.`;
      return b.passages.some((p) => p.id === b.correct)
        ? null
        : 'Mark the passage that answers it.';
    }
    case 'confirm_read':
      return null;
    case 'sign_off':
      return str(b.signer, 80) && str(b.what, QUESTION_PROMPT_MAX)
        ? null
        : 'Choose who signs off, and what they confirm.';
    default:
      return 'Pick a question style.';
  }
}

/** Normalised for Fill the Gap: case and spacing ignored. */
export const gapText = (s: string): string => s.trim().replace(/\s+/g, ' ').toLowerCase();

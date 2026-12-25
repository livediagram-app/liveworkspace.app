// Marking a learner's answer, and the question as a learner sees it (docs/specs/030-knowledgebase/courses.md
// "Question styles"). Pure: the routes store the mark; Short Answer's AI mark is course-ai.ts's.
import {
  QUESTION_OPTIONS_MAX,
  SHORT_ANSWER_MAX,
  gapText,
  type AnswerMark,
  type Choice,
  type LearnerBody,
  type QuestionAnswer,
  type QuestionBody,
} from '@liveknowledge/api-schema';

const sameSet = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && new Set(a).size === a.length && a.every((x) => b.includes(x));

// An id in an answer (an option's, an item's, a pair's): the bodies' own ids are short.
const ID_MAX = 64;
const isId = (v: unknown): v is string =>
  typeof v === 'string' && v.length > 0 && v.length <= ID_MAX;
const ids = (v: unknown): string[] | null =>
  Array.isArray(v) && v.length <= QUESTION_OPTIONS_MAX && v.every(isId) ? v : null;

/**
 * The answer as it is kept: rebuilt from the fields its style has, each bounded, so nothing else a request carries is
 * stored (no padding, no extra fields). Null for anything that doesn't fit the question's style: refused, never marked.
 */
export function cleanAnswer(body: QuestionBody, raw: unknown): QuestionAnswer | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const a = raw as Record<string, unknown>;
  const text = () =>
    typeof a.text === 'string' && a.text.trim().length > 0 && a.text.length <= SHORT_ANSWER_MAX
      ? a.text
      : null;
  const fits = (answer: QuestionAnswer | null) =>
    answer && answerFits(body, answer) ? answer : null;
  switch (a.style) {
    case 'multiple_choice':
    case 'scenario': {
      const picked = ids(a.picked);
      return picked ? fits({ style: a.style, picked }) : null;
    }
    case 'true_false':
      return typeof a.value === 'boolean' ? fits({ style: 'true_false', value: a.value }) : null;
    case 'put_in_order': {
      const order = ids(a.order);
      return order ? fits({ style: 'put_in_order', order }) : null;
    }
    case 'match_pairs': {
      if (!a.pairs || typeof a.pairs !== 'object' || Array.isArray(a.pairs)) return null;
      const entries = Object.entries(a.pairs as Record<string, unknown>);
      if (entries.length > QUESTION_OPTIONS_MAX || !entries.every(([k, v]) => isId(k) && isId(v)))
        return null;
      return fits({
        style: 'match_pairs',
        pairs: Object.fromEntries(entries) as Record<string, string>,
      });
    }
    case 'fill_the_gap':
    case 'short_answer': {
      const t = text();
      return t === null ? null : fits({ style: a.style, text: t });
    }
    case 'spot_it':
      return isId(a.picked) ? fits({ style: 'spot_it', picked: a.picked }) : null;
    case 'confirm_read':
      return a.confirmed === true ? fits({ style: 'confirm_read', confirmed: true }) : null;
    case 'sign_off':
      return a.request === true ? fits({ style: 'sign_off', request: true }) : null;
    default:
      return null;
  }
}

/** Whether the answer fits the body's style: an answer of another style is refused, never marked. */
export function answerFits(body: QuestionBody, answer: QuestionAnswer): boolean {
  if (body.style === 'scenario' || body.style === 'multiple_choice')
    return (
      (answer.style === 'scenario' || answer.style === 'multiple_choice') &&
      Array.isArray(answer.picked) &&
      answer.picked.every((p) => typeof p === 'string')
    );
  if (body.style !== answer.style) return false;
  switch (answer.style) {
    case 'true_false':
      return typeof answer.value === 'boolean';
    case 'put_in_order':
      return Array.isArray(answer.order) && answer.order.every((p) => typeof p === 'string');
    case 'match_pairs':
      return !!answer.pairs && typeof answer.pairs === 'object' && !Array.isArray(answer.pairs);
    case 'fill_the_gap':
    case 'short_answer':
      return typeof answer.text === 'string' && answer.text.trim().length > 0;
    case 'spot_it':
      return typeof answer.picked === 'string';
    case 'confirm_read':
      return answer.confirmed === true;
    case 'sign_off':
      return answer.request === true;
    default:
      return false;
  }
}

/** The mark for an answer that fits. Short Answer and Sign-off wait (a person or the AI marks them later). */
export function markAnswer(body: QuestionBody, answer: QuestionAnswer): AnswerMark {
  switch (body.style) {
    case 'multiple_choice':
    case 'scenario':
      return 'picked' in answer &&
        Array.isArray(answer.picked) &&
        sameSet(answer.picked, body.correct)
        ? 'right'
        : 'wrong';
    case 'true_false':
      return answer.style === 'true_false' && answer.value === body.correct ? 'right' : 'wrong';
    case 'put_in_order': {
      if (answer.style !== 'put_in_order') return 'wrong';
      const want = body.items.map((i) => i.id);
      // Two items with the same words are the same to a learner: either may stand in either's place.
      const words = new Map(body.items.map((i) => [i.id, i.text.trim()]));
      return sameSet(answer.order, want) &&
        answer.order.every((id, i) => words.get(id) === words.get(want[i]!))
        ? 'right'
        : 'wrong';
    }
    case 'match_pairs': {
      if (answer.style !== 'match_pairs') return 'wrong';
      // Two terms may share a meaning ("France" and "Spain", both "Europe"): either copy of the words is right.
      const meaning = new Map(body.pairs.map((p) => [p.id, p.right.trim()]));
      return body.pairs.every((p) => meaning.get(answer.pairs[p.id] ?? '') === p.right.trim()) &&
        Object.keys(answer.pairs).length === body.pairs.length
        ? 'right'
        : 'wrong';
    }
    case 'fill_the_gap':
      return answer.style === 'fill_the_gap' &&
        body.accepted.some((a) => gapText(a) === gapText(answer.text))
        ? 'right'
        : 'wrong';
    case 'spot_it':
      return answer.style === 'spot_it' && answer.picked === body.correct ? 'right' : 'wrong';
    case 'confirm_read':
      return 'right';
    case 'short_answer':
    case 'sign_off':
      return 'waiting';
  }
}

/** A stable shuffle seeded by a string (the person and the question), so a learner sees the same order each time
 *  and two learners see different ones. Never the given order when it can be avoided: the given order is the key. */
export function seededShuffle<T>(items: readonly T[], seed: string): T[] {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619) >>> 0;
  const next = () => {
    h = (Math.imul(h ^ (h >>> 15), 2246822507) + 0x9e3779b9) >>> 0;
    return h / 4294967296;
  };
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  if (out.length > 1 && out.every((x, i) => x === items[i])) out.push(out.shift()!);
  return out;
}

/** The body with its key taken out, as a learner sees it before answering. */
export function learnerBody(body: QuestionBody, seed: string): LearnerBody {
  switch (body.style) {
    case 'multiple_choice':
      return { style: body.style, options: body.options, multi: body.multi };
    case 'scenario':
      return { style: body.style, scenario: body.scenario, options: body.options };
    case 'true_false':
    case 'fill_the_gap':
    case 'short_answer':
    case 'confirm_read':
      return { style: body.style };
    case 'put_in_order':
      return { style: body.style, items: seededShuffle(body.items, seed) };
    case 'match_pairs': {
      const lefts: Choice[] = body.pairs.map((p) => ({ id: p.id, text: p.left }));
      const rights: Choice[] = seededShuffle(
        body.pairs.map((p) => ({ id: p.id, text: p.right })),
        seed,
      );
      return { style: body.style, lefts, rights };
    }
    case 'spot_it':
      return { style: body.style, passages: body.passages };
    case 'sign_off':
      return {
        style: body.style,
        ...(body.signerName ? { signerName: body.signerName } : {}),
        what: body.what,
      };
  }
}

/** The share of marked answers that are right, 0 to 100, or undefined before any is marked. Waiting answers are not
 *  counted (courses.md: a course never fails someone on a question nobody can mark). */
export function scoreOf(marks: readonly AnswerMark[]): number | undefined {
  const marked = marks.filter((m) => m !== 'waiting');
  if (marked.length === 0) return undefined;
  return Math.round((marked.filter((m) => m === 'right').length / marked.length) * 100);
}

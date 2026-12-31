// What each round of a form asked (docs/specs/030-forms/forms.md "What a round asked"): kept as a round ends, so a
// question reworded since is never compared as if it were the same, and an earlier round is read as it asked. Pure.
import {
  questionsOf,
  type AskedQuestion,
  type FormDefinition,
  type FormQuestion,
  type FormRound,
  type RewordedQuestion,
} from './model';
import { askedQuestion } from './round-read';
import { stable } from './stable-json';

type AskedMap = Map<string, AskedQuestion>;

const norm = (t: string | undefined) => (t ?? '').replace(/\s+/g, ' ').trim();

// What a question asks and may be answered: its type, wording and answers on offer. Its help, look, place, Required and
// mapping are not in it, nor is the order of its options.
function askKey(q: FormQuestion | AskedQuestion): string {
  return stable({
    type: q.type,
    prompt: norm(q.prompt),
    options: q.options?.map(norm).sort(),
    other: q.other,
    min: q.min,
    max: q.max,
    whole: q.whole,
    scale: q.scale,
    low: norm(q.lowLabel),
    high: norm(q.highLabel),
    check: norm(q.checkLabel),
    withTime: q.withTime,
  });
}

/** Whether two questions ask the same thing. */
export const sameAsk = (a: FormQuestion | AskedQuestion, b: FormQuestion | AskedQuestion) =>
  askKey(a) === askKey(b);

// The questions the form asks now, as a round keeps them.
function askedNow(form: FormDefinition): AskedMap {
  const columns = form.sheet?.columns;
  return new Map(questionsOf(form).map((q) => [q.id, askedQuestion(q, columns?.[q.id])]));
}

/** What the current round asked as it ends, `received` the form's response number then: each question as its answers
 *  saw it. One changed since the first answers and never answered again was asked the old way; one answered on both
 *  sides was asked two ways, and is kept as it reads now. */
function askedAtEnd(form: FormDefinition, received: number): AskedMap {
  const asked = askedNow(form);
  for (const [id, { q, at, words }] of Object.entries(form.reworded ?? {})) {
    const now = asked.get(id);
    if (!now || received <= at) asked.set(id, q);
    else if (words) asked.set(id, { ...now, mixed: true });
  }
  return asked;
}

// `earlier` as only what differs from the round after it: a question that round asked alike is left out, and one only
// it asked is null.
function differing(
  earlier: Readonly<Record<string, AskedQuestion | null>>,
  after: AskedMap,
): Record<string, AskedQuestion | null> {
  const out: Record<string, AskedQuestion | null> = {};
  for (const [id, q] of Object.entries(earlier))
    if (q && stable(q) !== stable(after.get(id))) out[id] = q;
  for (const id of after.keys()) if (!earlier[id]) out[id] = null;
  return out;
}

/** The past rounds with the current one's questions kept, and the one before it cut to what differs. */
export function withAskedKept(
  form: FormDefinition,
  rounds: readonly FormRound[],
  received: number,
): FormRound[] {
  const asked = askedAtEnd(form, received);
  const last = rounds.length - 1;
  return rounds.map((r, i) =>
    i === last
      ? { ...r, asked: Object.fromEntries(asked) }
      : i === last - 1 && r.asked
        ? { ...r, asked: differing(r.asked, asked) }
        : r,
  );
}

// What a past round asked: the last past one's questions whole, then each earlier round's differences laid over them.
function askedIn(form: FormDefinition, number: number): AskedMap {
  const rounds = form.rounds ?? [];
  const last = rounds.length - 2;
  // Nothing kept (a form some other tool wrote): as it asks now.
  if (last < 0 || number - 1 > last || !rounds[last]!.asked) return askedNow(form);
  const out: AskedMap = new Map();
  for (let i = last; i >= number - 1; i -= 1)
    for (const [id, q] of Object.entries(rounds[i]!.asked ?? {}))
      if (q) out.set(id, q);
      else out.delete(id);
  return out;
}

/** The form as round `number` asked it, to read that round's responses by: its own wording, options, mappings and sheet
 *  columns, the questions since deleted after the ones there still are. The form itself for its current round. */
export function askedForm(form: FormDefinition, number: number): FormDefinition {
  const count = form.rounds?.length ?? 1;
  if (number >= count) return form;
  const asked = askedIn(form, number);
  const live = new Set<string>();
  const columns = { ...form.sheet?.columns };
  const as = (q: AskedQuestion): FormQuestion => {
    const { col, mixed: _m, ...rest } = q;
    if (col) columns[q.id] = col;
    return rest;
  };
  const sections = form.sections.map((s) => ({
    ...s,
    questions: s.questions.flatMap((q) => {
      live.add(q.id);
      if (q.type === 'content') return [q];
      const then = asked.get(q.id);
      return then ? [as(then)] : [];
    }),
  }));
  const gone = [...asked.values()].filter((q) => !live.has(q.id)).map(as);
  if (gone.length) sections.push({ id: 's-gone', title: '', questions: gone });
  return { ...form, sections, ...(form.sheet ? { sheet: { ...form.sheet, columns } } : {}) };
}

export type AskedCompare = 'same' | 'new' | 'changed' | 'mixed';

/** Whether round `number` asked a question the way the round before it did. */
export function compareAsked(
  form: FormDefinition,
  number: number,
  questionId: string,
): AskedCompare {
  const before = askedIn(form, number - 1).get(questionId);
  if (!before) return 'new';
  const current = number >= (form.rounds?.length ?? 1);
  const now = askedIn(form, number).get(questionId);
  if (!now || !sameAsk(now, before)) return 'changed';
  // The current round's own rewording is noted until it ends, when it is known which side its answers were on.
  if (before.mixed || now.mixed || (current && form.reworded?.[questionId]?.words)) return 'mixed';
  return 'same';
}

/** The questions of the form as it stands that some round asked otherwise, by id: 'type' when as another type (its
 *  answers there are no answers to this one), else 'words'. */
export function askedOtherwise(form: FormDefinition): Map<string, Map<number, 'type' | 'words'>> {
  const out = new Map<string, Map<number, 'type' | 'words'>>();
  const live = questionsOf(form);
  for (let n = 1; n < (form.rounds?.length ?? 1); n += 1) {
    const asked = askedIn(form, n);
    for (const q of live) {
      const then = asked.get(q.id);
      if (!then || (sameAsk(then, q) && !then.mixed)) continue;
      const by = out.get(q.id) ?? new Map<number, 'type' | 'words'>();
      by.set(n, then.type === q.type ? 'words' : 'type');
      out.set(q.id, by);
    }
  }
  return out;
}

// Whether a question still asks, and keeps its answers, as it did.
const sameKept = (a: AskedQuestion | undefined, b: AskedQuestion) =>
  !!a && sameAsk(a, b) && stable(a.goesTo) === stable(b.goesTo);

/** `next` with each of `before`'s questions it changed or lost noted as the current round's answers saw it. `answered`:
 *  the form's response number, null while the current round has none (nothing was asked of anyone yet). One changed back
 *  before another answer came is let go. The same form when there is nothing to note. */
export function noteReworded(
  before: FormDefinition,
  next: FormDefinition,
  answered: number | null,
): FormDefinition {
  if (answered === null) return next;
  const noted = { ...next.reworded };
  const now = askedNow(next);
  let changed = false;
  const note = (id: string, to: RewordedQuestion | null) => {
    if (to) noted[id] = to;
    else delete noted[id];
    changed = true;
  };
  for (const [id, was] of askedNow(before)) {
    const is = now.get(id);
    const known = noted[id];
    if (!known) {
      if (!sameKept(is, was))
        note(id, {
          q: was,
          at: answered,
          ...(is && sameAsk(is, was) ? {} : { words: true as const }),
        });
    } else if (answered === known.at && sameKept(is, known.q)) note(id, null);
    else if (!known.words && !(is && sameAsk(is, was))) note(id, { ...known, words: true });
  }
  if (!changed) return next;
  const { reworded: _r, ...rest } = next;
  return Object.keys(noted).length ? { ...rest, reworded: noted } : rest;
}

/** Whether `next` changed or lost a question of `before`, so there may be something to note. */
export function asksOtherwise(before: FormDefinition, next: FormDefinition): boolean {
  const now = askedNow(next);
  return [...askedNow(before)].some(([id, q]) => !sameKept(now.get(id), q));
}

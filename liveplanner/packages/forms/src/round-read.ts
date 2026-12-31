// A stored form's rounds, made safe (docs/specs/030-forms/forms.md "Survey rounds"), as readForm reads the rest: a bad
// part is dropped or capped and never refuses the form. A round is never dropped from the middle, as its place is its
// number: one that cannot be read keeps its place under its default name.
import { cutText } from '@liveworkspace/model-core/text-cut';
import { AXIS_ID_PATTERN } from '@liveplanner/sheets';
import { QUESTIONS_MAX, ROUNDS_MAX, ROUND_NAME_MAX } from './limits';
import type { AskedQuestion, FormQuestion, FormRound, RewordedQuestion } from './model';

type Obj = Record<string, unknown>;
type ReadQuestion = (v: unknown) => FormQuestion | null;
const isObj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v);

export const defaultRoundName = (number: number) => `Round ${number}`;

/** A round's name as it is kept: trimmed, its spaces single, capped; '' for none. */
export const cleanRoundName = (v: unknown): string =>
  typeof v === 'string' ? cutText(v.replace(/\s+/g, ' ').trim(), ROUND_NAME_MAX).trim() : '';

/** A question as a round keeps it: less what changes nothing about its answers (help, placeholder, default, dropdown). */
export function askedQuestion(q: FormQuestion, col?: string): AskedQuestion {
  const { help: _h, placeholder: _p, fallback: _f, dropdown: _d, ...rest } = q;
  return col ? { ...rest, col } : rest;
}

function readAsked(v: unknown, id: string, readQuestion: ReadQuestion): AskedQuestion | null {
  const q = readQuestion(v);
  if (!q || q.id !== id || q.type === 'content') return null;
  const { col, mixed } = v as Obj;
  const out = askedQuestion(
    q,
    typeof col === 'string' && AXIS_ID_PATTERN.test(col) ? col : undefined,
  );
  if (mixed === true) out.mixed = true;
  return out;
}

export function readRounds(v: unknown, readQuestion: ReadQuestion): FormRound[] | undefined {
  if (!Array.isArray(v) || v.length < 2) return undefined;
  return v.slice(0, ROUNDS_MAX).map((raw: unknown, i) => {
    const r: Obj = isObj(raw) ? raw : {};
    const round: FormRound = { name: cleanRoundName(r['name']) || defaultRoundName(i + 1) };
    const at = r['startedAt'];
    if (typeof at === 'number' && Number.isFinite(at) && at > 0) round.startedAt = at;
    if (Number.isInteger(r['from']) && (r['from'] as number) > 0) round.from = r['from'] as number;
    if (isObj(r['asked'])) {
      const asked: Record<string, AskedQuestion | null> = {};
      // The questions a round asked, and the ones a later round asked that it did not.
      for (const [id, q] of Object.entries(r['asked']).slice(0, QUESTIONS_MAX * 2)) {
        if (q === null) asked[id] = null;
        else {
          const read = readAsked(q, id, readQuestion);
          if (read) asked[id] = read;
        }
      }
      round.asked = asked;
    }
    return round;
  });
}

export function readReworded(
  v: unknown,
  readQuestion: ReadQuestion,
): Record<string, RewordedQuestion> | undefined {
  if (!isObj(v)) return undefined;
  const out: Record<string, RewordedQuestion> = {};
  for (const [id, raw] of Object.entries(v).slice(0, QUESTIONS_MAX * 2)) {
    if (!isObj(raw) || !Number.isInteger(raw['at']) || (raw['at'] as number) < 0) continue;
    const q = readAsked(raw['q'], id, readQuestion);
    if (q)
      out[id] = { q, at: raw['at'] as number, ...(raw['words'] === true ? { words: true } : {}) };
  }
  return Object.keys(out).length ? out : undefined;
}

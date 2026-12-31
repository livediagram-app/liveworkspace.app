// Survey rounds (docs/specs/030-forms/forms.md "Survey rounds", blueprint §6e): one form run again and again, each
// response in one round. The rounds are part of the form, and the api's alone to change: every save keeps them as
// stored (keepRounds), so an undo, an older tab or a script never drops them. Pure.
import { ROUND_FIELD } from '@liveplanner/items';
import type { CellInput } from '@liveplanner/sheets';
import { ROUNDS_MAX, ROUND_NAME_MAX } from './limits';
import type { FormDefinition, FormRound } from './model';
import { withAskedKept } from './round-asked';
import { cleanRoundName, defaultRoundName } from './round-read';

export { ROUND_FIELD, cleanRoundName, defaultRoundName };

type Rounds = Pick<FormDefinition, 'rounds'>;

/** The round a response sent now joins: null on a form never run in rounds, whose responses carry none. */
export const currentRound = (form: Rounds): number | null => form.rounds?.length ?? null;

const sameName = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

export type RoundNameProblem = 'empty' | 'long' | 'taken';
export const ROUND_NAME_TEXT = (problem: RoundNameProblem, name: string): string =>
  problem === 'empty'
    ? 'Give the round a name.'
    : problem === 'long'
      ? `A round’s name is up to ${ROUND_NAME_MAX} characters.`
      : `This form already has a round called ${name.trim()}.`;

// The form's rounds, or the one a form never run in rounds has been in.
const roundsOf = (form: Rounds): readonly FormRound[] =>
  form.rounds ?? [{ name: defaultRoundName(1) }];

/** What is wrong with a name for a round; `except`: the round being renamed, whose own name it may keep. */
export function roundNameProblem(
  form: Rounds,
  name: string,
  except?: number,
): RoundNameProblem | null {
  const given = name.replace(/\s+/g, ' ').trim();
  if (!given) return 'empty';
  if (given.length > ROUND_NAME_MAX) return 'long';
  return roundsOf(form).some((r, i) => i + 1 !== except && sameName(r.name, given))
    ? 'taken'
    : null;
}

/** The name a new round takes until it is given one: "Round <number>", or the next free number after it. */
export function nextRoundName(form: Rounds): string {
  let n = roundsOf(form).length + 1;
  while (roundNameProblem(form, defaultRoundName(n))) n += 1;
  return defaultRoundName(n);
}

/** The form's response number `received` when its current round has answers, else null (noteReworded's `answered`). */
export const answeredInRound = (form: Rounds, received: number): number | null =>
  received > (form.rounds?.at(-1)?.from ?? 0) ? received : null;

export const roundsFull = (form: Rounds): boolean => roundsOf(form).length >= ROUNDS_MAX;

/** The form in a new round, from `now`. The first start makes Round 1 of everything so far, begun at `since` (when the
 *  form's link was made). `received`: the form's response number, which tells a question changed after the ending round's
 *  answers from one changed among them. */
export function startRound(
  form: FormDefinition,
  start: { name?: string; now: number; since?: number; received: number },
): FormDefinition {
  const { reworded: _r, ...rest } = form;
  const so = form.rounds ?? [
    { name: defaultRoundName(1), ...(start.since ? { startedAt: start.since } : {}) },
  ];
  const name = cleanRoundName(start.name) || nextRoundName(form);
  return {
    ...rest,
    rounds: [
      ...withAskedKept(form, so, start.received),
      { name, startedAt: start.now, ...(start.received ? { from: start.received } : {}) },
    ],
  };
}

export function renameRound(form: FormDefinition, number: number, name: string): FormDefinition {
  if (!form.rounds) return form;
  return {
    ...form,
    rounds: form.rounds.map((r, i) =>
      i + 1 === number ? { ...r, name: cleanRoundName(name) } : r,
    ),
  };
}

/** A copy's form: in no rounds. Its sheet's Round column is plain cells to it. */
export function withoutRounds<T extends object>(form: T): T {
  const { rounds: _n, reworded: _r, ...rest } = form as T & Partial<FormDefinition>;
  const { sheet } = rest;
  if (!sheet || typeof sheet !== 'object' || !sheet.columns?.['round']) return rest as T;
  const { round: _c, ...columns } = sheet.columns;
  return { ...rest, sheet: { ...sheet, columns } } as T;
}

/** `next` with the rounds `stored` has, whatever it says of them itself: what a save of a form keeps. */
export function keepRounds(stored: FormDefinition, next: FormDefinition): FormDefinition {
  const round = stored.sheet?.columns?.['round'];
  const out = withoutRounds(next);
  if (stored.rounds) out.rounds = stored.rounds;
  if (stored.reworded) out.reworded = stored.reworded;
  if (stored.rounds && stored.sheet && out.sheet?.sheetId === stored.sheet.sheetId) {
    // The builder may have found the column (a response made it) before the store knew it.
    const col = next.sheet?.columns?.['round'] ?? round;
    if (col) out.sheet = { ...out.sheet, columns: { ...out.sheet.columns, round: col } };
  }
  return out;
}

/** An editor's copy taking someone else's (or its own undone) one: it never goes back to fewer rounds. */
export function takeRounds<T>(local: unknown, incoming: T): T {
  const mine = local as FormDefinition | null | undefined;
  const theirs = incoming as FormDefinition | null | undefined;
  if (!Array.isArray(mine?.rounds) || !theirs || typeof theirs !== 'object') return incoming;
  if ((theirs.rounds?.length ?? 0) >= mine.rounds.length) return incoming;
  return keepRounds(mine, theirs) as T;
}

// A round's number, when it is one of the form's.
const inRange = (n: number, count: number) => Number.isInteger(n) && n >= 1 && n <= count;

/** The round a card's `formRound` names: round 1 with none, null for no round of the form's. */
export function roundOfCard(value: unknown, count: number): number | null {
  if (value === undefined || value === null) return 1;
  return typeof value === 'number' && inRange(value, count) ? value : null;
}

/** The round a row's Round cell names, by its number or its name: round 1 for an empty cell, null for no round. */
export function roundOfCell(
  input: CellInput | null | undefined,
  rounds: readonly Pick<FormRound, 'name'>[],
): number | null {
  if (!input) return 1;
  if ('n' in input) return inRange(input.n, rounds.length) ? input.n : null;
  if (!('s' in input)) return null;
  const text = input.s.trim();
  if (!text) return 1;
  const named = rounds.findIndex((r) => sameName(r.name, text));
  if (named >= 0) return named + 1;
  return /^\d+$/.test(text) && inRange(Number(text), rounds.length) ? Number(text) : null;
}

/** A round named by a person or an agent: its number, or its name, case aside. */
export function findRound(form: Rounds, ref: number | string): number | null {
  const rounds = roundsOf(form);
  const at = typeof ref === 'number' ? { n: ref } : { s: ref };
  return at.s !== undefined && !at.s.trim() ? null : roundOfCell(at, rounds);
}

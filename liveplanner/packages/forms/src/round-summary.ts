// A form's Summary by round (docs/specs/030-forms/forms.md "The Summary in rounds"): one pass sorts the responses by
// the round each is in, and only the picked round's and the one before's are then read answer by answer. Pure.
import {
  FROM_FORM_FIELD,
  ROUND_FIELD,
  isTrashed,
  type Item,
  type ItemTypeDef,
} from '@liveplanner/items';
import { readFromForm } from './card';
import type { FormDefinition } from './model';
import { askedForm, askedOtherwise, compareAsked } from './round-asked';
import { roundChange, type RoundChange } from './round-compare';
import { roundOfCard } from './rounds';
import {
  cardAnswers,
  summariseResponses,
  type QuestionSummary,
  type ResponseAnswers,
  type RoundResponse,
} from './summary';

/** A board form's responses, oldest first: every card a response to this Form tab made and not in the Trash, with the
 *  round it carries; its answers are read only when asked for. */
export function cardRoundResponses(
  form: FormDefinition,
  tabId: string,
  items: Iterable<Item>,
  types: readonly ItemTypeDef[],
): RoundResponse[] {
  const typeOf = new Map(types.map((t) => [t.id, t]));
  const found: { number: number; response: RoundResponse }[] = [];
  for (const item of items) {
    const from = readFromForm(item.fields[FROM_FORM_FIELD]);
    // One in the Trash has left it, as it leaves the response count.
    if (!from || from.tabId !== tabId || isTrashed(item)) continue;
    found.push({
      number: from.number,
      response: {
        round: form.rounds ? roundOfCard(item.fields[ROUND_FIELD], form.rounds.length) : 1,
        answers: (as) =>
          cardAnswers(
            as,
            item.fields,
            typeOf.get(item.type),
            // A card of a rule's type was made by that rule: its answers went where the rule maps them.
            as.destination?.typeRules?.find((r) => r.typeId === item.type),
          ),
      },
    });
  }
  return found.sort((a, b) => a.number - b.number).map((r) => r.response);
}

/** Which responses to sum up: a round by its number, or every one. */
export type RoundPick = number | 'all';

export interface RoundSummary {
  // How many responses are summed up.
  responses: number;
  // Each round's responses, Round 1's first, and how many name no round (they are only in All Rounds).
  counts: number[];
  unplaced: number;
  questions: QuestionSummary[];
  // The round before the picked one, and each question's change since it, by the question's id.
  before: number | null;
  changes: ReadonlyMap<string, RoundChange>;
  // All Rounds: the questions some round asked otherwise, by id.
  otherwise: ReadonlySet<string>;
}

export function summariseRound(
  form: FormDefinition,
  responses: readonly RoundResponse[],
  pick: RoundPick,
): RoundSummary {
  const count = form.rounds?.length ?? 1;
  const byRound: RoundResponse[][] = Array.from({ length: count }, () => []);
  let unplaced = 0;
  for (const r of responses)
    if (r.round === null) unplaced += 1;
    else byRound[r.round - 1]!.push(r);
  const counts = byRound.map((r) => r.length);
  if (pick === 'all') {
    const otherwise = askedOtherwise(form);
    const asked = byRound.map((_, i) => askedForm(form, i + 1));
    const read = responses.map(({ round, answers }): ResponseAnswers => {
      const given = answers(round === null ? form : asked[round - 1]!);
      if (round === null) return given;
      // An answer to a question of another type is no answer to this one.
      return new Map([...given].filter(([id]) => otherwise.get(id)?.get(round) !== 'type'));
    });
    return {
      responses: responses.length,
      counts,
      unplaced,
      questions: summariseResponses(form, read),
      before: null,
      changes: new Map(),
      otherwise: new Set(otherwise.keys()),
    };
  }
  const summed = (n: number) => {
    const as = askedForm(form, n);
    return summariseResponses(
      as,
      byRound[n - 1]!.map((r) => r.answers(as)),
    );
  };
  const questions = summed(pick);
  const before = pick > 1 ? pick - 1 : null;
  const changes = new Map<string, RoundChange>();
  if (before !== null) {
    const then = new Map(summed(before).map((s) => [s.question.id, s]));
    for (const s of questions) {
      const { id } = s.question;
      changes.set(id, roundChange(s, then.get(id), compareAsked(form, pick, id)));
    }
  }
  return {
    responses: counts[pick - 1]!,
    counts,
    unplaced,
    questions,
    before,
    changes,
    otherwise: new Set(),
  };
}

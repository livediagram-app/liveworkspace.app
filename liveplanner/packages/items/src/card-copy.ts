// What any copy of a card carries (docs/specs/026-plan/items.md "Copies of a card"): the source's fields less what is
// the source's alone. The card menu's Duplicate, a rule's Copy Card and a repeating card's copies all start here, so
// none of them can bring along what another leaves behind.
import { EXAMPLE_FIELD, TRASHED_FROM_FIELD } from './board';
import { isTimeSpent } from './duration-fields';
import { STATUS_SINCE_FIELD, type Item, type ItemFields } from './item';
import type { ItemTypeDef } from './item-types';
import { unlinkedFields } from './linked-cards';
import { REPEAT_FIELD } from './repeat';

/** The field a form response's card carries, naming its form and number (@liveplanner/forms `fromFormValue`). */
export const FROM_FORM_FIELD = 'fromForm';

/** The survey round that response is in (@liveplanner/forms rounds.ts): a number, absent for the first round. */
export const ROUND_FIELD = 'formRound';

// The repeat rule (only the source repeats), the source's own state, that it is an example card or a form's response
// (each response is one card), and what people gave it.
const LEFT_BEHIND = [
  REPEAT_FIELD,
  STATUS_SINCE_FIELD,
  TRASHED_FROM_FIELD,
  EXAMPLE_FIELD,
  FROM_FORM_FIELD,
  ROUND_FIELD,
  'votes',
  'comments',
];

/** `fields` as a copy of the card takes them: without a linked card's link (the copy is a card of its own), the
 *  fields above, and its type's Votes and Time Spent fields. */
export function copiedCardFields(
  fields: Item['fields'],
  type: Pick<ItemTypeDef, 'custom'> | undefined,
): ItemFields {
  const out: ItemFields = { ...unlinkedFields(fields) };
  for (const key of LEFT_BEHIND) delete out[key];
  for (const f of type?.custom ?? []) if (f.kind === 'votes' || isTimeSpent(f)) delete out[f.id];
  return out;
}

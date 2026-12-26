// What a refused card change says, by its reason (the store's or the api's), so a too-long field is named, not a generic
// failure (docs/specs/026-plan/items.md "Limits").
import { ITEMS_MAX, ITEM_TITLE_MAX, PLAN_FIELDS_BYTES, fieldLimitWords } from '@liveplanner/items';
import { refusedFieldOf } from '@/lib/api/refused-field';

// `card` is what the generic line names: the card's quoted title or "3 cards" (absent: "that card").
export function refusalMessage(code: string, card?: string | null): string {
  switch (code) {
    case 'title_too_long':
      return `That title is too long: a card title holds up to ${ITEM_TITLE_MAX} characters`;
    case 'title_required':
      return 'A card needs a title';
    case 'fields_too_large':
      return 'That card is too large to save: shorten its description or fields';
    case 'fields_too_many':
      return 'That card has too many fields to save';
    case 'status_excluded':
      return 'That card’s type doesn’t use that state';
    // A state's Entry Rules (docs/specs/026-plan/card-conditions.md); the board and status bar refuse it first,
    // naming the rule, so this is a race (someone changed the card or the rules meanwhile).
    case 'status_condition':
      return 'That card doesn’t meet the state’s Entry Rules yet';
    case 'field_required':
      return 'That field is required on this card type';
    case 'field_value_invalid':
      return 'That value is too long or isn’t one this field takes';
    // A Blocked By link that closes a loop (docs/specs/026-plan/item-types.md "Blocked By"); the card panel refuses
    // it first, naming the chain, so this is a race or an undo.
    case 'blocks_cycle':
      return 'Those cards would block each other in a loop';
    // A mass removal the server held where no queue can keep it (offline-changes.md "Held for review").
    case 'removal_held':
      return 'That would remove too many cards at once, so it was held';
    default:
      return `Couldn’t save the change to ${card ?? 'that card'}`;
  }
}

// A write past the plan fields budget (docs/specs/026-plan/items.md "Limits").
export const PLAN_FULL_MESSAGE =
  `This plan's cards are full: they hold ${PLAN_FIELDS_BYTES / 1024 / 1024} MB together, the most a plan can. ` +
  'Shorten long descriptions, empty or delete cards, or start another plan';

// What a failed or refused write says (a full plan, a named refusal, or the generic line). A value refused past a
// limit names its field as the card shows it (`nameOf`) and the limit it broke (items.md "Limits").
export function writeFailureMessage(
  err: unknown,
  nameOf: (field: string) => string = (field) => field,
  card?: string | null,
): string {
  const code = (err as { code?: string } | null)?.code;
  if (code === 'items_full')
    return `This plan already holds ${ITEMS_MAX.toLocaleString('en-GB')} cards, the most it can`;
  if (code === 'plan_full') return PLAN_FULL_MESSAGE;
  const { field, limit } = refusedFieldOf(err);
  if (code === 'field_value_invalid' && field && limit)
    return fieldLimitWords(nameOf(field), limit);
  return refusalMessage(code ?? '', card);
}

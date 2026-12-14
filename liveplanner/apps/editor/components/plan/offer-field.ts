// Add to {Type} under a built-in value the card's type doesn't offer (docs/specs/026-plan/plan-board.md "A built-in
// value its type doesn't offer", Work Tracker 1616): the field turned on for the card type as change_card_types'
// addFields does it, one card type write and one undo step. Nothing on any card is written: every card of the type
// keeps the value it holds under that field, now shown, filtered and sorted by.
import {
  applyCardTypeChanges,
  BUILT_IN_FIELD_NAMES,
  typeIn,
  type ItemFieldId,
} from '@liveplanner/items';
import type { PlanContextValue } from './PlanContext';

export function offerField(
  ctx: Pick<PlanContextValue, 'itemTypes' | 'types' | 'announce' | 'notify'>,
  typeId: string,
  field: ItemFieldId,
): void {
  const type = typeIn(ctx.types, typeId);
  const made = applyCardTypeChanges(
    ctx.itemTypes.catalogue,
    [{ op: 'set', type: typeId, addFields: [field] }],
    [],
  );
  if (!made.ok || !made.catalogue) {
    // Refused (an inherited type's fields are its base's): said in its words, nothing saved.
    const message = made.ok
      ? `${type.label} can't take ${BUILT_IN_FIELD_NAMES[field]}`
      : made.message;
    ctx.notify?.(message);
    ctx.announce(message);
    return;
  }
  ctx.itemTypes.saveCatalogue(made.catalogue);
  ctx.announce(`${BUILT_IN_FIELD_NAMES[field]} added to ${type.label} cards`);
}

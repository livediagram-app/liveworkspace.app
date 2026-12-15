// A status move's Undo (docs/specs/026-plan/items.md "Undo", plan-board.md "status pill" and "The card layouts"): the
// old status and when the card entered it, in one write, so its day count reads as before the move and never "Today".
// The header's status pill and the card layouts' status track both undo this way.
import {
  STATUS_SINCE_FIELD,
  itemStatusSince,
  type Item,
  type ItemFieldValue,
  type ItemPatch,
} from '@liveplanner/items';

/** The patch that puts `back` (none: no status) back with the stamp `since`. */
export function statusUndoPatch(back: string | undefined, since: number): ItemPatch {
  return back
    ? { set: { status: back, [STATUS_SINCE_FIELD]: since } }
    : { set: { [STATUS_SINCE_FIELD]: since }, clear: ['status'] };
}

/** Undoes a move of `item` (as it stood before the move): one patch when the panel offers one, else the status alone. */
export function undoStatusMove(
  item: Pick<Item, 'fields' | 'updatedAt'>,
  back: string | undefined,
  onSave: (field: string, value: ItemFieldValue | undefined) => void | Promise<boolean>,
  onPatch?: (patch: ItemPatch) => void,
): () => void {
  const since = itemStatusSince(item);
  return () => {
    if (onPatch) onPatch(statusUndoPatch(back, since));
    else void onSave('status', back);
  };
}

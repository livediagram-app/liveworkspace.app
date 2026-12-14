// The status a card made off a board starts in (docs/specs/026-plan/item-types.md "An item type"): its type's Default
// State (its own, else its built-in one by name), else the first status its type uses (in the type's order) that the
// boards name; undefined when the boards name none it uses. The editor's New {Type} and an agent's add without a
// column both read it, so a card added before or after its board was made lands in a column all the same.
import type { ItemTypeDef } from './item-types';
import { resolvedDefaultStatus } from './type-catalogue';
import { typeStatusesOf } from './type-statuses';

export function newCardStatusOf(
  type: ItemTypeDef,
  statusNames: ReadonlyMap<string, string>,
): string | undefined {
  return (
    resolvedDefaultStatus(type, statusNames) ??
    typeStatusesOf(type, statusNames.keys()).find((st) => statusNames.has(st))
  );
}

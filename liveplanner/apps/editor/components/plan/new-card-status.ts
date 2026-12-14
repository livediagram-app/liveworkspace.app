// The status a card made off a board starts in (docs/specs/026-plan/item-types.md "An item type"): newCardStatusOf, the
// rule an agent's add without a column follows too, else To Do. Shared by New {Type} in a Linked as section, a Gantt
// chart's Add Card and a board's card type chips.
import { newCardStatusOf, type ItemTypeDef } from '@liveplanner/items';

export function newCardStatus(type: ItemTypeDef, statusNames: ReadonlyMap<string, string>): string {
  return newCardStatusOf(type, statusNames) ?? 'todo';
}

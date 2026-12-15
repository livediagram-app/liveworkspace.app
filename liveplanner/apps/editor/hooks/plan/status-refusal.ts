// A card type's left-out statuses on a board (docs/specs/026-plan/item-types.md "An item type"): the refusal a card
// of `typeId` meets moving (or being made) into `status`, named by the board's column, or null when the type uses
// the status. Shared by drags, the palette, keyboard moves and quick add. A card that exists (`item`) moving into a
// state also meets the state's Entry Rules (docs/specs/026-plan/card-conditions.md "Entry Rules"), as the api's one
// check does; a card made in a state never does.
import {
  entryRefusalText,
  itemStatus,
  statusRefusal,
  typeAllowsStatus,
  typeIn,
  unmetEntryConditions,
  type Item,
  type ItemTypeDef,
} from '@liveplanner/items';

export function typeStatusRefusal(
  types: readonly ItemTypeDef[],
  typeId: string,
  status: string | null | undefined,
  statusName: (status: string) => string,
  item?: Pick<Item, 'fields'>,
): string | null {
  if (!status) return null;
  const type = typeIn(types, typeId);
  if (!typeAllowsStatus(type, status)) return statusRefusal(type.label, statusName(status));
  if (!item || itemStatus(item) === status) return null;
  const unmet = unmetEntryConditions(type, status, item.fields);
  return unmet.length
    ? entryRefusalText(type, unmet, statusName(status), { status: statusName })
    : null;
}

// The ids of `items` that stay put when all are moved into `status` (a removed column's cards): those whose type
// leaves `status` out, or whose Entry Rules they miss, unless they are in it already.
export function cardsMovingRefused(
  items: readonly Pick<Item, 'id' | 'type' | 'fields'>[],
  types: readonly ItemTypeDef[],
  status: string,
): Set<string> {
  const stay = new Set<string>();
  for (const it of items) {
    if (itemStatus(it) === status) continue;
    const type = typeIn(types, it.type);
    if (!typeAllowsStatus(type, status) || unmetEntryConditions(type, status, it.fields).length)
      stay.add(it.id);
  }
  return stay;
}

// A removed column's cards moved into `to` as one batch (one write, one undo step, one room op), leaving out those
// `stay` keeps, each to the end of its new column.
export function columnCardMoves(
  moving: readonly Pick<Item, 'id'>[],
  stay: ReadonlySet<string>,
  to: string,
): { id: string; move: { status: string; before: null } }[] {
  return moving
    .filter((it) => !stay.has(it.id))
    .map((it) => ({ id: it.id, move: { status: to, before: null } }));
}

// What is announced when some of a removed column's cards could not move: one line for them all.
export function cardsStayedMessage(count: number, statusName: string): string {
  return count === 1
    ? `1 card stayed: it can't move into ${statusName}`
    : `${count} cards stayed: they can't move into ${statusName}`;
}

// The refusal a card meets moving to `to` (its status, and the type a swimlane by type gives it), or null. Only a
// change of status is refused: a card already in a left-out status may stay, be reordered there and change lanes,
// as the api lets it (docs/specs/026-plan/item-types.md "An item type").
export function moveStatusRefusal(
  types: readonly ItemTypeDef[],
  item: Pick<Item, 'type' | 'fields'>,
  to: { status?: string | null; type?: string },
  statusName: (status: string) => string,
): string | null {
  if (!to.status || to.status === itemStatus(item)) return null;
  return typeStatusRefusal(types, to.type ?? item.type, to.status, statusName, item);
}

// When the copy of each tab on screen was stored, so joining the room can tell which tabs somebody changed while this
// editor was still connecting (each product's docs/specs/012-collaboration/resync-without-reload.md "Joining"). The
// item's own answer lists every tab with the time it was last stored: one small read says what changed, and nothing
// else is read when nothing did.

const readAt = new Map<string, number>();
const keyOf = (itemId: string, tabId: string) => `${itemId}␟${tabId}`;

/** The copy of a tab shown here was stored at `updatedAt`, as the api said beside it. */
export function noteTabStamp(itemId: string, tabId: string, updatedAt: unknown): void {
  if (typeof updatedAt === 'number') readAt.set(keyOf(itemId, tabId), updatedAt);
}

/** The ids of `tabs`, an item's tabs as just listed, stored at another time than the copy shown here, or whose copy has no
 *  known time. */
export function tabsStoredSince(
  itemId: string,
  tabs: readonly { id: string; updatedAt: number }[],
): string[] {
  return tabs.flatMap((t) => (readAt.get(keyOf(itemId, t.id)) === t.updatedAt ? [] : [t.id]));
}

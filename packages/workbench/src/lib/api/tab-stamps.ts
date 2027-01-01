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

// How many copies of a tab this page has read or stored so far, which was each tab's last, and the newest revision known to
// be in it. A room client tells by it whether a peer's change is older than the copy here (../held-changes.ts).
let copies = 0;
const copied = new Map<string, { at: number; rev: number }>();

/** The copy of a tab shown here was just read from the api, or stored by a save from here. `rev`: everything stored up to
 *  that revision is in it; left out when that is not known. */
export function noteTabCopied(itemId: string, tabId: string, rev: number | null = null): void {
  const key = keyOf(itemId, tabId);
  copied.set(key, { at: ++copies, rev: rev ?? copied.get(key)?.rev ?? 0 });
}

/** A tab was deleted: one that comes back under its id starts its revisions again. */
export function forgetTabCopy(itemId: string, tabId: string): void {
  copied.delete(keyOf(itemId, tabId));
}

/** The newest revision of a tab known to be in the copy here, 0 for none. */
export const copiedRev = (itemId: string, tabId: string): number =>
  copied.get(keyOf(itemId, tabId))?.rev ?? 0;

/** Now, for `tabsCopiedSince`. */
export const copyMark = (): number => copies;

/** The tabs of an item read or stored here since `mark`. */
export function tabsCopiedSince(itemId: string, mark: number): Set<string> {
  const prefix = keyOf(itemId, '');
  return new Set(
    [...copied].flatMap(([key, { at }]) =>
      at > mark && key.startsWith(prefix) ? [key.slice(prefix.length)] : [],
    ),
  );
}

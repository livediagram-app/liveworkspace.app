// A peer's tab list (a `document-meta`, `design-meta` or `project-meta` op) that names what the peer's save added
// and removed (`added`, `removed`), applied without undoing a change the peer had not seen yet.
//
// The list is the peer's tabs as of its save's snapshot. Two saves that change the list at once (one adds or deletes
// a tab, the other renames or moves one) each send a list without the other's change, and the room orders them one
// after the other. Taken as it is, the later list dropped the earlier save's new tab from the screens that had it, and
// brought its deleted tab back as an empty placeholder, so the screens no longer agreed. With `added` and `removed`
// the list changes which tabs there are only by what the peer itself did: a tab it names that is not held here comes
// in only when the peer added it, and a tab held here that it does not name goes only when the peer removed it
// (docs/specs/012-collaboration/collab-race-hardening.md "Tab lists"). Every peer then ends with the same tabs.
//
// An op without both fields (an older peer, a list the room or a resync made) is taken as it is. Pure.

export function settlePeerTabList<T extends { id: string }>(
  // The tabs before the list, and as the list leaves them.
  before: readonly T[],
  after: T[],
  op: { added?: unknown; removed?: unknown },
): T[] {
  if (!Array.isArray(op.added) || !Array.isArray(op.removed)) return after;
  const added = new Set(op.added.filter((id): id is string => typeof id === 'string'));
  const removed = new Set(op.removed.filter((id): id is string => typeof id === 'string'));
  const here = new Set(before.map((t) => t.id));
  const inList = new Set(after.map((t) => t.id));
  // Named but not held here, and not the peer's new tab: removed here, or by a peer whose list came first.
  let out = after.filter((t) => here.has(t.id) || added.has(t.id));
  // Held here, not named and not removed by the peer: added after the peer's snapshot. It goes back after the
  // nearest tab before it that is still there.
  before.forEach((t, i) => {
    if (inList.has(t.id) || removed.has(t.id)) return;
    let at = -1;
    for (let j = i - 1; j >= 0 && at === -1; j--) {
      const prevId = before[j]!.id;
      at = out.findIndex((x) => x.id === prevId);
    }
    out = [...out.slice(0, at + 1), t, ...out.slice(at + 1)];
  });
  return out.length === after.length && out.every((t, i) => t === after[i]) ? after : out;
}

// What a save's list op says it changed: the tabs it wrote that the last save did not have, and the ones it
// deleted.
export function tabListChanges(
  tabs: readonly { id: string }[],
  savedIds: ReadonlySet<string>,
  deletedIds: readonly string[],
): { added: string[]; removed: string[] } {
  return {
    added: tabs.filter((t) => !savedIds.has(t.id)).map((t) => t.id),
    removed: [...deletedIds],
  };
}

/** The tabs as a list op names them, in order, with what `extra` adds (liveknowledge: a page's `parent`). */
export function tabListEntries<
  T extends { id: string; name: string; folder?: string; folderColor?: string },
>(tabs: readonly T[], extra?: (tab: T) => Record<string, unknown>) {
  return tabs.map((t, i) => ({
    ...extra?.(t),
    id: t.id,
    name: t.name,
    orderIndex: i,
    folder: t.folder,
    folderColor: t.folderColor,
  }));
}

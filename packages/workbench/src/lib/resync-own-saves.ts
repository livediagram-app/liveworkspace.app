// A resync's tab fetches against this editor's own saves (each product's
// docs/specs/012-collaboration/resync-without-reload.md "A copy older than this editor's own save is not applied").
// A save from here can land between a tab's fetch and the resync's apply: the save baseline then already holds the
// edit, so the fetched pre-save copy looks unedited and would replace the edit on screen and in the baseline, and the
// next save would write that stale copy back over the stored one.

import type { OpElement, RoomElementOp } from '@liveworkspace/element-model/element-ops';

type Revisioned = { tab: { id: string }; rev: number };

// True when this editor's own save of the tab wrote a later revision than the fetched copy holds. Run it in the same
// synchronous block as the apply: a save can land at any await before it.
export function olderThanOwnSave(
  loaded: Revisioned,
  savedRevOf: (tabId: string) => number | undefined,
): boolean {
  const saved = savedRevOf(loaded.tab.id);
  return saved !== undefined && loaded.rev < saved;
}

// Each tab fetched, and a copy older than this editor's own save of it fetched once more: the stored tab now holds
// the save, and whatever the gap lost besides. `load` answers null for a tab it could not read.
export async function loadResyncTabs<T extends Revisioned>(
  tabIds: readonly string[],
  load: (tabId: string) => Promise<T | null>,
  savedRevOf: (tabId: string) => number | undefined,
): Promise<(T | null)[]> {
  const first = await Promise.all(tabIds.map((id) => load(id)));
  if (!first.some((loaded) => loaded && olderThanOwnSave(loaded, savedRevOf))) return first;
  return Promise.all(
    first.map((loaded, i) =>
      loaded && olderThanOwnSave(loaded, savedRevOf) ? load(tabIds[i]!) : Promise.resolve(loaded),
    ),
  );
}

/** A peer's element op that arrived while a tab was being read, as it stands now: `saved` is the tab's elements in the
 *  save baseline, which took the op as it came and every save from here since. The element is put as it is there, so a
 *  change made here after the op and saved (the copy read may hold it) is not taken back by the older op. Without a
 *  baseline, the op as it came. */
export function opAsSaved<E extends OpElement>(
  op: RoomElementOp<E>,
  saved: readonly E[] | undefined,
): RoomElementOp<E> {
  if (!saved || op.kind === 'reorder') return op;
  const id = op.kind === 'add' || op.kind === 'update' ? op.element.id : op.id;
  const at = saved.findIndex((el) => el.id === id);
  const element = saved[at];
  if (!element) return { kind: 'remove', id };
  // A Participant's change is its named fields alone: whatever else the copy read brought stays.
  if (op.kind === 'patch') {
    const now = element as Record<string, unknown>;
    const fields = [...Object.keys(op.set), ...(op.clear ?? [])];
    return {
      kind: 'patch',
      id,
      set: Object.fromEntries(fields.filter((f) => f in now).map((f) => [f, now[f]])),
      clear: fields.filter((f) => !(f in now)),
    };
  }
  // An add lands on an element already there as an update does.
  return { kind: 'add', element, at: op.kind === 'add' ? op.at : at };
}

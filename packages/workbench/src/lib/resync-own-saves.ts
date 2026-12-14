// A resync's tab fetches against this editor's own saves (each product's
// docs/specs/012-collaboration/resync-without-reload.md "A copy older than this editor's own save is not applied").
// A save from here can land between a tab's fetch and the resync's apply: the save baseline then already holds the
// edit, so the fetched pre-save copy looks unedited and would replace the edit on screen and in the baseline, and the
// next save would write that stale copy back over the stored one.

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

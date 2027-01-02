// The tab list a resync re-reads (each product's docs/specs/012-collaboration/resync-without-reload.md "The tab list").
// The ops a reconnect gap lost include the item's `<item>-meta`, a peer's tab added, deleted, renamed or moved;
// refetching the content of the tabs held here never brought those back. The item's stored list is applied as that op
// would have been, to the screen and to the save baseline, keeping what this editor has not saved yet. Pure. Each
// editor's app/<item>/[id]/resync-tab-list.ts binds it to its own op.
import { keepUnsavedTabChanges } from './meta-keep-local';

type Named = { readonly id: string; name: string };

/** The fields of a stored tab's row every product's list reads. */
export type StoredTabRow<Connection> = {
  id: string;
  name: string;
  folder?: string;
  folderColor?: string;
  outOfScope?: true;
  connection?: Connection;
};

// The item's stored tabs, in order, as the op a peer's save would have sent (`kind`). Null for an empty list: an item
// always holds a tab, so one read with none is no list to act on.
export function tabListFrom<const Kind extends string, Connection>(
  kind: Kind,
  item: { name: string; tabs: readonly StoredTabRow<Connection>[] },
) {
  if (item.tabs.length === 0) return null;
  return {
    kind,
    name: item.name,
    tabs: item.tabs.map((t, i) => ({
      id: t.id,
      name: t.name,
      orderIndex: i,
      ...(t.folder !== undefined ? { folder: t.folder } : {}),
      ...(t.folderColor !== undefined ? { folderColor: t.folderColor } : {}),
      ...(t.outOfScope ? { outOfScope: true as const } : {}),
      ...(t.connection ? { connection: t.connection } : {}),
    })),
  };
}

export type ResyncTabLists<Tab, List> = {
  applyTabList: (tabs: Tab[], list: List, loaded: ReadonlySet<string>) => Tab[];
  applyTabListOnScreen: (
    tabs: Tab[],
    list: List,
    loaded: ReadonlySet<string>,
    savedBefore: readonly Tab[],
  ) => Tab[];
};

/** `applyOp`: the list as the op it is, over the tabs (each room-op-apply.ts). */
export function createResyncTabLists<Tab extends Named, List extends { tabs: readonly Named[] }>(
  applyOp: (tabs: Tab[], list: List) => Tab[],
): ResyncTabLists<Tab, List> {
  // The list applied to a set of tabs. A tab whose content is not held here (a placeholder) takes the stored name: its
  // content fetch, which carries a name, is not part of the resync. A held tab's name comes with its refetched content.
  const applyTabList = (tabs: Tab[], list: List, loaded: ReadonlySet<string>): Tab[] => {
    const names = new Map(list.tabs.map((t) => [t.id, t.name] as const));
    const next = applyOp(tabs, list).map((t) => {
      const name = names.get(t.id);
      return name === undefined || loaded.has(t.id) || name === t.name ? t : { ...t, name };
    });
    return next.length === tabs.length && next.every((t, i) => t === tabs[i]) ? tabs : next;
  };
  return {
    applyTabList,
    // On screen: the list, keeping a tab added here or deleted here since the last save (keepUnsavedTabChanges).
    applyTabListOnScreen: (tabs, list, loaded, savedBefore) =>
      keepUnsavedTabChanges(tabs, applyTabList(tabs, list, loaded), savedBefore),
  };
}

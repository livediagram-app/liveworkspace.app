// A connected tab the index adds to an item (liveworkspace/docs/specs/004-index/connected-tabs.md "Both ways"): the
// reverse of a connection made both ways, written through the internal door (routes/internal-items.ts) with the app's
// INDEX_KEY. The kit appends it (@liveworkspace/index-app connected-tabs.ts): an empty tab, loose, at the end of the
// tab bar, holding the connection in its column. Each api's `<item>-room/connected-tab.ts` binds how it stores a tab,
// and the op that shows it to everyone with the item open.

import {
  appendConnectedTab,
  removeConnectedTabOf,
  type ConnectedTabAppend,
  type ConnectedTabOutcome,
  type DisconnectedTabOutcome,
} from '@liveworkspace/index-app';
import type { ConnectedTabWrite, TabConnection } from '@liveworkspace/index-client';

/** A tab as the item's outline lists it. */
type OutlineTab = { id: string; name: string; orderIndex: number; connection?: TabConnection };

export type ConnectedTabBindings<Env, Kind extends string, T extends OutlineTab, Filed> = {
  db: (env: Env) => D1Database;
  /** The item's link table and its item column (`document_tabs`, `document_id`). */
  linkTable: string;
  itemColumn: string;
  isStarted: (env: Env, itemId: string) => Promise<boolean>;
  /** The statements that store a new, empty tab as any new tab is: its body, its place, its stats and the item's save
   *  time. */
  insertTab: (
    env: Env,
    itemId: string,
    tab: { id: string; name: string; elements: [] },
    orderIndex: number,
  ) => ReturnType<ConnectedTabAppend['insertTab']>;
  /** Deletes a tab as any tab is, never the item's last. */
  deleteTab: (
    env: Env,
    itemId: string,
    tabId: string,
  ) => ReturnType<Parameters<typeof removeConnectedTabOf>[3]['deleteTab']>;
  outline: (env: Env, itemId: string) => Promise<{ meta: { name: string } | null; tabs: T[] }>;
  /** The room op that lists the item's tabs (`document-meta`), and where this product files a tab in it. */
  opKind: Kind;
  filedAt: (tab: T) => Filed;
};

/** The op an editor's own tab add sends. */
export type ArrivalOp<Kind extends string, Filed> = {
  kind: Kind;
  name: string;
  tabs: ({ id: string; name: string; orderIndex: number; connection?: TabConnection } & Filed)[];
};

export function createConnectedTabs<Env, Kind extends string, T extends OutlineTab, Filed>(
  b: ConnectedTabBindings<Env, Kind, T, Filed>,
) {
  const tableOf = (env: Env, itemId: string): ConnectedTabAppend => ({
    linkTable: b.linkTable,
    itemColumn: b.itemColumn,
    insertTab: (id, name, orderIndex) =>
      b.insertTab(env, itemId, { id, name, elements: [] }, orderIndex),
  });

  return {
    /** The reverse write, or `not_found` for an item not started. */
    add: async (
      env: Env,
      itemId: string,
      write: ConnectedTabWrite,
    ): Promise<ConnectedTabOutcome> =>
      (await b.isStarted(env, itemId))
        ? appendConnectedTab(b.db(env), itemId, write, tableOf(env, itemId))
        : 'not_found',

    /** Connect as tabs (connected-tabs.md "Linked from a Send to"): the linked tab whose pair was removed in the other
     *  file goes here too, deleted as any tab is. An item whose only tab it is gets an empty one first, so a file moved
     *  to the Trash never leaves a dead tab behind ("When the file goes to the Trash"). `not_found` for an item not
     *  started. */
    remove: async (
      env: Env,
      itemId: string,
      connectionId: string,
    ): Promise<DisconnectedTabOutcome> =>
      (await b.isStarted(env, itemId))
        ? removeConnectedTabOf(b.db(env), itemId, connectionId, {
            ...tableOf(env, itemId),
            deleteTab: (tabId) => b.deleteTab(env, itemId, tabId),
          })
        : 'not_found',

    /** The item's tabs as an editor's own tab add sends them, so open editors place the new tab where it is. */
    arrival: async (env: Env, itemId: string): Promise<ArrivalOp<Kind, Filed> | null> => {
      const { meta, tabs } = await b.outline(env, itemId);
      if (!meta) return null;
      return {
        kind: b.opKind,
        name: meta.name,
        tabs: tabs.map((t) => ({
          id: t.id,
          name: t.name,
          orderIndex: t.orderIndex,
          ...b.filedAt(t),
          ...(t.connection ? { connection: t.connection } : {}),
        })),
      };
    },
  };
}

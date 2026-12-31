import { tabFolderColourOf } from '@liveworkspace/api-schema/tab-folder-colour';
import { storedTabConnection } from '@liveworkspace/index-app';

// A `tabs` row as an item's store reads it. The `data` column is the JSON-serialised tab body MINUS its `id` and `name`,
// which are real columns beside the item link's `order_index` and the tab's `updated_at`; the mappers below put the
// tab back together. A product adds its own item column (`design_id`, `plan_id`).
export type StoredTabRow = {
  id: string;
  name: string;
  order_index: number;
  data: string;
  updated_at: number;
  // The tab revision (each product's docs/specs/024-agents, "The tab revision").
  rev: number;
  // The tab's folder in its item, from the link (docs/specs/006-*/tab-folders.md). NULL when the tab is loose. A read
  // that doesn't join the link for it leaves it undefined, which maps the same as NULL.
  folder?: string | null;
  // The folder's colour from the same link row (tab-folders.md "Folder colour"), a hue name or NULL for Automatic.
  folder_color?: string | null;
  // A connected tab's connection (liveworkspace/docs/specs/004-index/connected-tabs.md), `tabs.connection`: JSON of
  // `{ id, app, itemId }`, or NULL for every other tab. A read that doesn't select it leaves it undefined.
  connection?: string | null;
  // A connected tab's file name beside a name of its own (liveworkspace/docs/specs/004-index/connected-tabs.md "A
  // tab's own name"), read out of `data` for a connected tab by the outline's summaries; NULL or undefined elsewhere.
  target_name?: unknown;
};

export type TabRowBindings<Row extends StoredTabRow, Body extends object, Link, Extra> = {
  /** The item the row's tab is in, under the product's own names: `{ designId: row.design_id }`. */
  itemOf: (row: Row) => Link;
  /** The product's settling of a stored body. Every tab read passes through here, so this is where retired schemes and
   * element fields are migrated. It answers the same object for a tab with nothing to settle. */
  migrateStoredTab: (body: Body) => Body;
  /** Whether the product's tab folders have colours. */
  folderColours: boolean;
  /** Whether its outline names a renamed connected tab's file. */
  namesFiles: boolean;
  /** What else its outline reads out of a body. */
  summaryFields: (row: Row) => Extra;
};

/** The two pure mappers from a stored tab row to the wire shapes. Every tab read passes through one of them, so a
 * dropped field, a swapped id or a mis-cased column would corrupt items silently on their next load. */
export function createTabRows<Row extends StoredTabRow, Body extends object, Link, Extra>(
  bind: TabRowBindings<Row, Body, Link, Extra>,
) {
  // The folder colour a row carries: a hue name for a tab in a folder, else none (Automatic, or loose).
  function folderColorField(row: Row): { folderColor?: string } {
    if (!bind.folderColours) return {};
    return { folderColor: row.folder ? tabFolderColourOf(row.folder_color) : undefined };
  }

  // The connection a row carries, as the wire shape spreads it: absent for a tab that is not connected.
  function connectionField(row: Row) {
    const connection = storedTabConnection(row.connection);
    if (!connection) return {};
    // A renamed connected tab names its file from the first paint, before its body loads ("A tab's own name").
    const targetName =
      bind.namesFiles && typeof row.target_name === 'string' && row.target_name !== ''
        ? row.target_name
        : undefined;
    return targetName ? { connection, targetName } : { connection };
  }

  /** The whole tab. The body is spread first, then the row's own columns over it, so a forged `data` blob can't
   * override the id, name, item, order or time with values of its own. */
  function rowToTab(row: Row) {
    const body = bind.migrateStoredTab(JSON.parse(row.data) as Body);
    return {
      ...body,
      id: row.id,
      name: row.name,
      ...bind.itemOf(row),
      orderIndex: row.order_index,
      updatedAt: row.updated_at,
      rev: row.rev,
      // The folder is the link's, not the body's: it overrides any stale `folder` a forged blob carries (the client
      // strips it before saving, so it should never be in `data`).
      folder: row.folder ?? undefined,
      ...folderColorField(row),
      // The link's too: a connection lives in its column, never in `data`.
      connection: undefined,
      ...connectionField(row),
    };
  }

  /** The columns the Explorer and the tab bar list tabs by, with no body parsed. */
  function rowToTabSummary(row: Row) {
    return {
      id: row.id,
      ...bind.itemOf(row),
      name: row.name,
      orderIndex: row.order_index,
      updatedAt: row.updated_at,
      folder: row.folder ?? undefined,
      ...folderColorField(row),
      ...bind.summaryFields(row),
      ...connectionField(row),
    };
  }

  return { rowToTab, rowToTabSummary };
}

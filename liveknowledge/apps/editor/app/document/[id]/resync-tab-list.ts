// This editor's stored tab list, as a resync re-reads it (docs/specs/012-collaboration/resync-without-reload.md "The tab
// list"; @liveworkspace/workbench/lib/resync-tab-list).
import type { Tab } from '@liveknowledge/document';
import type { RoomOp, TabSummary } from '@liveknowledge/api-schema';
import { createResyncTabLists } from '@liveworkspace/workbench/lib/resync-tab-list';
import { applyRoomOpToTabs } from './room-op-apply';

export type ResyncTabList = Extract<RoomOp, { kind: 'document-meta' }>;

// The document's stored tabs, in order, as the op a peer's save would have sent. Null for an empty list: a document
// always holds a tab, so one read with none is no list to act on.
export function tabListOf(document: {
  name: string;
  tabs: readonly TabSummary[];
  knowledgeStyle?: ResyncTabList['knowledgeStyle'];
  knowledgeSettings?: ResyncTabList['knowledgeSettings'];
}): ResyncTabList | null {
  if (document.tabs.length === 0) return null;
  return {
    kind: 'document-meta',
    name: document.name,
    // The Knowledgebase Style as stored, in case the op that changed it was lost in the gap.
    ...(document.knowledgeStyle ? { knowledgeStyle: document.knowledgeStyle } : {}),
    // The knowledgebase's Review Period as stored, in case the op that changed it was lost in the gap.
    ...(document.knowledgeSettings ? { knowledgeSettings: document.knowledgeSettings } : {}),
    tabs: document.tabs.map((t, i) => ({
      id: t.id,
      name: t.name,
      orderIndex: i,
      // The stored tree (docs/specs/030-knowledgebase/blueprints/page-tree.md "Storage"): null is the top level.
      // A tab outside this session's scope is told nothing of where it sits.
      ...(t.outOfScope ? {} : { parent: t.parent ?? null }),
      ...(t.folder !== undefined ? { folder: t.folder } : {}),
      ...(t.outOfScope ? { outOfScope: true as const } : {}),
      ...(t.connection ? { connection: t.connection } : {}),
    })),
  };
}

export const TAB_LISTS = createResyncTabLists<Tab, ResyncTabList>(applyRoomOpToTabs);
export const { applyTabList, applyTabListOnScreen } = TAB_LISTS;

/** What a page's entry in the metadata save and its op carries besides its name and folder
 *  (docs/specs/030-knowledgebase/blueprints/page-tree.md "Storage"): its parent, null at the top level, so a page moved
 *  out to it says so. */
export const metaTabFields = (tab: Tab) => ({ parent: tab.parent ?? null });

// This editor's stored tab list, as a resync re-reads it (docs/specs/012-collaboration/resync-without-reload.md "The tab
// list"; @liveworkspace/workbench/lib/resync-tab-list).
import type { Tab } from '@liveplanner/project';
import type { RoomOp, TabSummary } from '@liveplanner/api-schema';
import { createResyncTabLists, tabListFrom } from '@liveworkspace/workbench/lib/resync-tab-list';
import { applyRoomOpToTabs } from './room-op-apply';

export type ResyncTabList = Extract<RoomOp, { kind: 'project-meta' }>;

export const tabListOf = (item: {
  name: string;
  tabs: readonly TabSummary[];
}): ResyncTabList | null => tabListFrom('project-meta', item);

export const TAB_LISTS = createResyncTabLists<Tab, ResyncTabList>(applyRoomOpToTabs);
export const { applyTabList, applyTabListOnScreen } = TAB_LISTS;

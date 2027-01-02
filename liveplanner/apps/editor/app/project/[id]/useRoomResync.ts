import type { TabSummary } from '@liveplanner/api-schema';
import type { Tab } from '@liveplanner/project';
import {
  createRoomResync,
  type RoomResyncOptions,
} from '@liveworkspace/workbench/hooks/collab/useRoomResync';
import { apiLoadProject, apiLoadShared, apiLoadTabRevisioned } from '@/lib/api-client';
import { track } from '@/lib/telemetry';
import { rebaseLocalEdits, rebaseSnapshot } from './rebase-local-edits';
import { TAB_LISTS, tabListOf, type ResyncTabList } from './resync-tab-list';
import { peerElements } from './room-op-apply';
import {
  closeSaveWindow,
  openSaveWindow,
  withOpsSince,
  type RemoteOpJournal,
} from './save-baseline';

// The project's stored tab list, through the share link for a visitor.
async function loadHead(
  selfId: string,
  projectId: string,
  shareCode: string | null,
  onRead: (stored: TabSummary[]) => void,
): Promise<{ list: ResyncTabList | null } | null> {
  try {
    const stored = shareCode
      ? await apiLoadShared(shareCode, selfId).then((shared) =>
          shared && 'project' in shared ? shared.project : null,
        )
      : await apiLoadProject(selfId, projectId);
    if (!stored) return null;
    onRead(stored.tabs);
    return { list: tabListOf(stored) };
  } catch {
    return null;
  }
}

// This editor's binding of the shared resync (docs/specs/012-collaboration/resync-without-reload.md;
// @liveworkspace/workbench/hooks/collab/useRoomResync).
const useResync = createRoomResync({
  onResync: () => track('Error', 'Client', 'RealtimeResync'),
  loadHead,
  loadTab: (selfId, projectId, tabId, shareCode, options) =>
    apiLoadTabRevisioned(selfId, projectId, tabId, shareCode, options),
  openSaveWindow,
  closeSaveWindow,
  withOpsSince,
  tabLists: TAB_LISTS,
  placeOf: (tab: Tab) => ({ folder: tab.folder, folderColor: tab.folderColor }),
  rebaseLocalEdits,
  // A form's fields go by what others changed in an undo snapshot.
  rebaseSnapshot,
  wholeTabs: (onScreen, base, theirs, onSnapshot) =>
    peerElements.wholeTabs(onScreen, base, theirs, onSnapshot),
  // Its start panel stays as it is when a list replaces every tab.
  onListRead: null,
});

type Options = Omit<
  RoomResyncOptions<Tab, { list: ResyncTabList | null }, RemoteOpJournal>,
  'itemId' | 'setItemName' | 'receiveHead'
> & {
  projectId: string | null;
  setProjectName: RoomResyncOptions<Tab, unknown, unknown>['setItemName'];
};

export function useRoomResync({ projectId, setProjectName, ...opts }: Options) {
  return useResync({ ...opts, itemId: projectId, setItemName: setProjectName, receiveHead: null });
}

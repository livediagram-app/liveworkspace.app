import type { TabSummary } from '@livedesign/api-schema';
import type { Tab } from '@livedesign/design';
import { closeStartsOnReplacedTabs } from '@liveworkspace/workbench/components/start/replaced-tab-starts';
import {
  createRoomResync,
  type RoomResyncOptions,
} from '@liveworkspace/workbench/hooks/collab/useRoomResync';
import { startClosedKeys } from '@/components/start/start-closed-key';
import { apiLoadDesign, apiLoadShared, apiLoadTabRevisioned } from '@/lib/api-client';
import { track } from '@/lib/telemetry';
import { rebaseLocalEdits } from './rebase-local-edits';
import { TAB_LISTS, tabListOf, type ResyncTabList } from './resync-tab-list';
import { peerElements } from './room-op-apply';
import {
  closeSaveWindow,
  openSaveWindow,
  withOpsSince,
  type RemoteOpJournal,
} from './save-baseline';

// The design's stored tab list, through the share link for a visitor. The link's answer is not told to `onRead`, so a
// visitor's first join of the room reads no tab again.
async function loadHead(
  selfId: string,
  designId: string,
  shareCode: string | null,
  onRead: (stored: TabSummary[]) => void,
): Promise<{ list: ResyncTabList | null } | null> {
  try {
    if (shareCode) {
      const shared = await apiLoadShared(shareCode, selfId, designId);
      return shared && 'design' in shared ? { list: tabListOf(shared.design) } : null;
    }
    const stored = await apiLoadDesign(selfId, designId);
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
  loadTab: (selfId, designId, tabId, shareCode, options) =>
    apiLoadTabRevisioned(selfId, designId, tabId, shareCode, options),
  openSaveWindow,
  closeSaveWindow,
  withOpsSince,
  tabLists: TAB_LISTS,
  placeOf: (tab: Tab) => ({ folder: tab.folder, folderColor: tab.folderColor }),
  rebaseLocalEdits,
  rebaseSnapshot: rebaseLocalEdits,
  wholeTabs: (onScreen, base, theirs, onSnapshot) =>
    peerElements.wholeTabs(onScreen, base, theirs, onSnapshot),
  onListRead: (savedTabs, listed) => closeStartsOnReplacedTabs(savedTabs, listed, startClosedKeys),
});

type Options = Omit<
  RoomResyncOptions<Tab, { list: ResyncTabList | null }, RemoteOpJournal>,
  'itemId' | 'setItemName' | 'receiveHead'
> & {
  designId: string | null;
  setDesignName: RoomResyncOptions<Tab, unknown, unknown>['setItemName'];
};

export function useRoomResync({ designId, setDesignName, ...opts }: Options) {
  return useResync({ ...opts, itemId: designId, setItemName: setDesignName, receiveHead: null });
}

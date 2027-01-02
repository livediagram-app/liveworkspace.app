import type { TabSummary } from '@livesites/api-schema';
import type { Tab } from '@livesites/design';
import { closeStartsOnReplacedTabs } from '@liveworkspace/workbench/components/start/replaced-tab-starts';
import {
  createRoomResync,
  type RoomResyncOptions,
} from '@liveworkspace/workbench/hooks/collab/useRoomResync';
import type { LeaveAsIs } from '@liveworkspace/workbench/lib/remote-op-log';
import { startClosedKeys } from '@/components/start/start-closed-key';
import { apiLoadSite, apiLoadShared, apiLoadTabRevisioned } from '@/lib/api-client';
import { track } from '@/lib/telemetry';
import { rebaseLocalEdits } from './rebase-local-edits';
import { TAB_LISTS, tabListOf, type ResyncTabList } from './resync-tab-list';
import { peerElements, sitesUnderSnapshot } from './room-op-apply';
import {
  closeSaveWindow,
  openSaveWindow,
  withOpsSince,
  type RemoteOpJournal,
} from './save-baseline';

// The site's stored tab list, through the share link for a visitor. The link's answer is not told to `onRead`, so a
// visitor's first join of the room reads no tab again.
async function loadHead(
  selfId: string,
  siteId: string,
  shareCode: string | null,
  onRead: (stored: TabSummary[]) => void,
): Promise<{ list: ResyncTabList | null } | null> {
  try {
    if (shareCode) {
      const shared = await apiLoadShared(shareCode, selfId, siteId);
      return shared && 'site' in shared ? { list: tabListOf(shared.site) } : null;
    }
    const stored = await apiLoadSite(selfId, siteId);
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
  loadTab: (selfId, siteId, tabId, shareCode, options) =>
    apiLoadTabRevisioned(selfId, siteId, tabId, shareCode, options),
  openSaveWindow,
  closeSaveWindow,
  withOpsSince,
  tabLists: TAB_LISTS,
  placeOf: (tab: Tab) => ({ folder: tab.folder, folderColor: tab.folderColor }),
  rebaseLocalEdits,
  rebaseSnapshot: rebaseLocalEdits,
  wholeTabs: (onScreen, base, theirs, onSnapshot) => {
    const tabs = peerElements.wholeTabs(onScreen, base, theirs, onSnapshot);
    // A site inside an undo snapshot keeps what others changed in it, page by page.
    return Object.assign((prev: Tab[]) => onScreen(prev), {
      onSnapshot: (prev: Tab[], leave: LeaveAsIs) =>
        sitesUnderSnapshot(tabs.onSnapshot(prev, leave), prev, base, theirs, (what, mine) =>
          leave(theirs, what, mine),
        ),
    });
  },
  onListRead: (savedTabs, listed) => closeStartsOnReplacedTabs(savedTabs, listed, startClosedKeys),
});

type Options = Omit<
  RoomResyncOptions<Tab, { list: ResyncTabList | null }, RemoteOpJournal>,
  'itemId' | 'setItemName' | 'receiveHead'
> & {
  siteId: string | null;
  setSiteName: RoomResyncOptions<Tab, unknown, unknown>['setItemName'];
};

export function useRoomResync({ siteId, setSiteName, ...opts }: Options) {
  return useResync({ ...opts, itemId: siteId, setItemName: setSiteName, receiveHead: null });
}

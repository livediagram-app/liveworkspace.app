import { useCallback } from 'react';
import type { TabSummary } from '@livediagram/api-schema';
import type { Tab } from '@livediagram/document';
import { closeStartsOnReplacedTabs } from '@liveworkspace/workbench/components/start/replaced-tab-starts';
import {
  createRoomResync,
  type RoomResyncOptions,
} from '@liveworkspace/workbench/hooks/collab/useRoomResync';
import { startClosedKeys } from '@/components/start/start-closed-key';
import { apiLoadDocument, apiLoadShared, apiLoadTabRevisioned } from '@/lib/api-client';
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

// The document's stored tab list and slide deck, through the share link for a visitor.
async function loadHead(
  selfId: string,
  documentId: string,
  shareCode: string | null,
  onRead: (stored: TabSummary[]) => void,
): Promise<{ list: ResyncTabList | null; presentation: string | null } | null> {
  try {
    const stored = shareCode
      ? await apiLoadShared(shareCode, selfId).then((shared) =>
          shared && 'document' in shared ? shared.document : null,
        )
      : await apiLoadDocument(selfId, documentId);
    if (!stored) return null;
    onRead(stored.tabs);
    return { list: tabListOf(stored), presentation: stored.presentation ?? null };
  } catch {
    return null;
  }
}

// This editor's binding of the shared resync (docs/specs/012-collaboration/resync-without-reload.md;
// @liveworkspace/workbench/hooks/collab/useRoomResync).
const useResync = createRoomResync({
  onResync: () => track('Error', 'Client', 'RealtimeResync'),
  loadHead,
  loadTab: (selfId, documentId, tabId, shareCode, options) =>
    apiLoadTabRevisioned(selfId, documentId, tabId, shareCode, options),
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
  documentId: string | null;
  setDocumentName: RoomResyncOptions<Tab, unknown, unknown>['setItemName'];
  // The stored slide deck, on a full resync (docs/specs/012-collaboration/presentation-mode.md "Slides an agent
  // appends"): the deck takes in the slides it lacks. Absent, the deck is not read back. Stable.
  receiveStoredDeck?: (presentation: string | null) => void;
};

export function useRoomResync({
  documentId,
  setDocumentName,
  receiveStoredDeck,
  ...opts
}: Options) {
  const receiveHead = useCallback(
    (head: { presentation: string | null }) => receiveStoredDeck?.(head.presentation),
    [receiveStoredDeck],
  );
  return useResync({ ...opts, itemId: documentId, setItemName: setDocumentName, receiveHead });
}

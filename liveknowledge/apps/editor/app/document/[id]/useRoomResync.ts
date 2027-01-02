import { useCallback } from 'react';
import type { TabSummary } from '@liveknowledge/api-schema';
import type { Tab } from '@liveknowledge/document';
import {
  createRoomResync,
  type RoomResyncOptions,
} from '@liveworkspace/workbench/hooks/collab/useRoomResync';
import { apiLoadDocument, apiLoadShared, apiLoadTabRevisioned } from '@/lib/api-client';
import { knowledgeSettingsStore } from '@/lib/knowledge-settings/knowledge-settings-store';
import { knowledgeStyleStore } from '@/lib/knowledge-style/knowledge-style-store';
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

// The document's stored tab list, through the share link for a visitor.
async function loadHead(
  selfId: string,
  documentId: string,
  shareCode: string | null,
  onRead: (stored: TabSummary[]) => void,
): Promise<{ list: ResyncTabList | null } | null> {
  try {
    const stored = shareCode
      ? await apiLoadShared(shareCode, selfId).then((shared) =>
          shared && 'document' in shared ? shared.document : null,
        )
      : await apiLoadDocument(selfId, documentId);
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
  loadTab: (selfId, documentId, tabId, shareCode, options) =>
    apiLoadTabRevisioned(selfId, documentId, tabId, shareCode, options),
  openSaveWindow,
  closeSaveWindow,
  withOpsSince,
  tabLists: TAB_LISTS,
  // The folder alone: a page's entry here carries no folder colour.
  placeOf: (tab: Tab) => ({ folder: tab.folder }),
  rebaseLocalEdits,
  rebaseSnapshot: rebaseLocalEdits,
  wholeTabs: (onScreen, base, theirs, onSnapshot) =>
    peerElements.wholeTabs(onScreen, base, theirs, onSnapshot),
  // Its start panel stays as it is when a list replaces every tab.
  onListRead: null,
});

type Options = Omit<
  RoomResyncOptions<Tab, { list: ResyncTabList | null }, RemoteOpJournal>,
  'itemId' | 'setItemName' | 'receiveHead'
> & {
  documentId: string | null;
  setDocumentName: RoomResyncOptions<Tab, unknown, unknown>['setItemName'];
};

export function useRoomResync({ documentId, setDocumentName, ...opts }: Options) {
  // The Knowledgebase Style and settings as stored, in case the op that changed them was lost in the gap.
  const receiveHead = useCallback(
    ({ list }: { list: ResyncTabList | null }) => {
      if (!documentId) return;
      if (list?.knowledgeSettings) knowledgeSettingsStore.take(documentId, list.knowledgeSettings);
      if (list?.knowledgeStyle) knowledgeStyleStore.take(documentId, list.knowledgeStyle);
    },
    [documentId],
  );
  return useResync({ ...opts, itemId: documentId, setItemName: setDocumentName, receiveHead });
}

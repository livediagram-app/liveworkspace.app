// Take Offline from inside the editor, with no reload (@liveworkspace/workbench/hooks/persistence/useTakeOfflineInPlace),
// bound to this editor's offline store, telemetry and names.
import { createTakeOfflineInPlace } from '@liveworkspace/workbench/hooks/persistence/useTakeOfflineInPlace';
import { SyncStillSavingError, takeCloudOffline } from '@/lib/offline/offline-convert';
import { track } from '@/lib/telemetry';
import { SYNC_SAVE_WAIT_MS } from './useSyncInPlace';

const useTakeItemOffline = createTakeOfflineInPlace({
  SyncStillSavingError,
  takeCloudOffline,
  trackTakenOffline: () => track('Document', 'Moved', 'TakenOffline'),
  SYNC_SAVE_WAIT_MS,
});

export function useTakeOfflineInPlace(deps: {
  siteId: string | null;
  ownerId: string;
  hasUnsavedChanges: () => boolean;
  setSiteServerStored: (stored: boolean) => void;
  refreshSiteList: (ownerId: string) => void;
}): () => Promise<void> {
  const { siteId, ownerId } = deps;
  return useTakeItemOffline({
    documentId: siteId,
    ownerId,
    hasUnsavedChanges: deps.hasUnsavedChanges,
    setDocumentServerStored: deps.setSiteServerStored,
    refreshDocumentList: deps.refreshSiteList,
  });
}

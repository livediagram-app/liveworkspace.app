// Take Offline from inside the editor, with no reload (@liveworkspace/workbench/hooks/persistence/useTakeOfflineInPlace),
// bound to this editor's offline store, telemetry and names.
import { createTakeOfflineInPlace } from '@liveworkspace/workbench/hooks/persistence/useTakeOfflineInPlace';
import { SyncStillSavingError, takeCloudOffline } from '@/lib/offline/offline-convert';
import { planChangesWait } from '@/lib/offline-queue/plan-queue';
import { track } from '@/lib/telemetry';
import { SYNC_SAVE_WAIT_MS } from './useSyncInPlace';

const useTakeItemOffline = createTakeOfflineInPlace({
  SyncStillSavingError,
  takeCloudOffline,
  trackTakenOffline: () => track('Project', 'Moved', 'TakenOffline'),
  SYNC_SAVE_WAIT_MS,
});

export function useTakeOfflineInPlace(deps: {
  projectId: string | null;
  ownerId: string;
  hasUnsavedChanges: () => boolean;
  setProjectServerStored: (stored: boolean) => void;
  refreshProjectList: (ownerId: string) => void;
}): () => Promise<void> {
  const { projectId, ownerId } = deps;
  return useTakeItemOffline({
    documentId: projectId,
    ownerId,
    hasUnsavedChanges: () =>
      // A card or sheet change still waiting to be sent, too.
      deps.hasUnsavedChanges() || (projectId !== null && planChangesWait(projectId, ownerId)),
    setDocumentServerStored: deps.setProjectServerStored,
    refreshDocumentList: deps.refreshProjectList,
  });
}

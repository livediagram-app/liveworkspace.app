import { handTemplatePick, readTemplatePick } from '@liveworkspace/explorer';
import { SyncStillSavingError, takeCloudOffline } from '@/lib/offline/offline-convert';
import { planChangesWait } from '@/lib/offline-queue/plan-queue';
import { track } from '@/lib/telemetry';
import { debugLog } from '@liveworkspace/workbench/lib/debug-log';
import { useLatest } from '@liveworkspace/workbench/hooks/ui/useLatest';
import { SYNC_SAVE_WAIT_MS } from './useSyncInPlace';

const SAVE_POLL_MS = 100;

// Take Offline from inside the editor, with no reload (docs/specs/006-project/offline-mode.md "Taking offline in
// place"), for the start screen's Sync Plan to Server switch, which shows only on a fresh plan nobody else
// has, so it asks nothing. Waits for the pending save and any waiting card or sheet change, closes the room so the server delete never reaches this
// editor as a deletion, then takes the plan offline. The offline index announces the move, which the badge and
// every later save follow on their own; a failure reopens the room and the plan stays on the server.
export function useTakeOfflineInPlace(deps: {
  projectId: string | null;
  ownerId: string;
  hasUnsavedChanges: () => boolean;
  setProjectServerStored: (stored: boolean) => void;
  refreshProjectList: (ownerId: string) => void;
}): () => Promise<void> {
  const latest = useLatest(deps);
  return async () => {
    const { projectId, ownerId, hasUnsavedChanges } = latest.current;
    if (!projectId || ownerId === 'self') return;
    const deadline = Date.now() + SYNC_SAVE_WAIT_MS;
    while (hasUnsavedChanges() || planChangesWait(projectId, ownerId)) {
      if (Date.now() > deadline) throw new SyncStillSavingError();
      await new Promise((r) => setTimeout(r, SAVE_POLL_MS));
    }
    latest.current.setProjectServerStored(false);
    try {
      await takeCloudOffline(projectId, ownerId, null, () => latest.current.hasUnsavedChanges());
    } catch (e) {
      latest.current.setProjectServerStored(true);
      throw e;
    }
    // A template picked now has no server folder to go to.
    if (readTemplatePick()?.itemId === projectId) handTemplatePick(null);
    latest.current.refreshProjectList(ownerId);
    debugLog('[offline] taken offline in place');
    track('Project', 'Moved', 'TakenOffline');
  };
}

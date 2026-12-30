import { handTemplatePick, readTemplatePick } from '@liveworkspace/explorer';
import { SyncStillSavingError, takeCloudOffline } from '@/lib/offline/offline-convert';
import { track } from '@/lib/telemetry';
import { debugLog } from '@liveworkspace/workbench/lib/debug-log';
import { useLatest } from '@liveworkspace/workbench/hooks/ui/useLatest';
import { SYNC_SAVE_WAIT_MS } from './useSyncInPlace';

const SAVE_POLL_MS = 100;

// Take Offline from inside the editor, with no reload (docs/specs/006-site/offline-mode.md "Taking offline in
// place"), for the start screen's Sync Site to Server switch, which shows only on a fresh site nobody else
// has, so it asks nothing. Waits for the pending save, closes the room so the server delete never reaches this
// editor as a deletion, then takes the site offline. The offline index announces the move, which the badge and
// every later save follow on their own; a failure reopens the room and the site stays on the server.
export function useTakeOfflineInPlace(deps: {
  siteId: string | null;
  ownerId: string;
  hasUnsavedChanges: () => boolean;
  setSiteServerStored: (stored: boolean) => void;
  refreshSiteList: (ownerId: string) => void;
}): () => Promise<void> {
  const latest = useLatest(deps);
  return async () => {
    const { siteId, ownerId, hasUnsavedChanges } = latest.current;
    if (!siteId || ownerId === 'self') return;
    const deadline = Date.now() + SYNC_SAVE_WAIT_MS;
    while (hasUnsavedChanges()) {
      if (Date.now() > deadline) throw new SyncStillSavingError();
      await new Promise((r) => setTimeout(r, SAVE_POLL_MS));
    }
    latest.current.setSiteServerStored(false);
    try {
      await takeCloudOffline(siteId, ownerId, null, () => latest.current.hasUnsavedChanges());
    } catch (e) {
      latest.current.setSiteServerStored(true);
      throw e;
    }
    // A template picked now has no server folder to go to.
    if (readTemplatePick()?.itemId === siteId) handTemplatePick(null);
    latest.current.refreshSiteList(ownerId);
    debugLog('[offline] taken offline in place');
    track('Document', 'Moved', 'TakenOffline');
  };
}

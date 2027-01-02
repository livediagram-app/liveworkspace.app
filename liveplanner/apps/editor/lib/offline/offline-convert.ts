// Offline Mode conversions (docs/specs/006-project/offline-mode.md): move a project between the browser-only
// IndexedDB store and the cloud API, in both directions.
//
// Ordering is chosen so a failure never loses the project: the destination is
// written before the source is removed. Taking a cloud project offline is
// destructive on the server (the whole point — it must leave the account and
// every other device), so the UI gates it behind a confirmation.

import { fetchItems } from '../api/items';
import { fetchCloudThreads } from '../api/card-threads';
import { apiLoadProject, apiLoadTab } from '@/lib/api-client';
import { PROJECT_CONVERSION_HEADER } from '@liveplanner/api-schema';
import { isSignInLapsedError } from '@liveworkspace/workbench/lib/api/sign-in-lapsed';
import {
  ConversionInProgressError,
  conversionInProgress,
  oneConversion,
} from '@liveworkspace/workbench/lib/offline/one-conversion';
import {
  cloudCopyOf,
  createTakeOffline,
  everyTab,
} from '@liveworkspace/workbench/lib/offline/take-offline';
import { API_BASE, ApiError, apiDelete, apiFetch, apiHeaders } from '@/lib/api/core';
import {
  offlineDeleteIfUnchanged,
  offlinePutRecord,
  type OfflineProjectRecord,
} from './offline-store';
import { fetchAllSheets } from '../api/sheets';
import { planChangesWait } from '../offline-queue/plan-queue';
import {
  OfflineSyncIncompleteError,
  syncOfflineProject,
  uploadMark,
  type OfflineSyncResult,
} from './offline-sync';

export { ConversionInProgressError, conversionInProgress };

// Offline → Cloud ("Sync Project"), in ./offline-sync. Returns the (unchanged) project id, for an editor
// syncing in place.
//
// `saving`: whether the editor it is open in has an edit still to save.
export function saveOfflineToCloud(
  offlineId: string,
  ownerId: string,
  saving: () => boolean = () => false,
): Promise<OfflineSyncResult> {
  return oneConversion(offlineId, () => syncOfflineProject(offlineId, ownerId), {
    saving,
    refuse: () => new SyncStillSavingError(),
  });
}

// The whole item as the record it becomes. Everything but its tabs' place is the only other copy's: the server's is
// deleted once it is written.
async function downloadCloudCopy(
  projectId: string,
  ownerId: string,
  shareCode: string | null,
): Promise<{ rec: OfflineProjectRecord; savedAt: number | undefined }> {
  const liveDoc = await apiLoadProject(ownerId, projectId);
  if (!liveDoc) throw new Error('project not found');
  const fetchedTabs = await everyTab(liveDoc.tabs, (tabId) =>
    apiLoadTab(ownerId, projectId, tabId, shareCode),
  );
  // The item store too, all or nothing, for the same reason: the server copy is deleted below
  // (docs/specs/026-plan/items.md "Offline projects"). A failed fetch throws and aborts.
  const itemStore = await fetchItems({ ownerId, projectId, shareCode, tabId: null });
  // And the sheet store, all or nothing (docs/specs/029-sheets/sheet-store.md "Offline projects").
  const sheets = await fetchAllSheets({ ownerId, projectId, shareCode, tabId: null });
  // And the comment threads the plan stores (docs/specs/026-plan/items.md "Cards coming and going"), on its own cards:
  // a thread shared in from another plan stays that plan's.
  const threads = (await fetchCloudThreads({ ownerId, projectId, shareCode, tabId: null })).flatMap(
    (t) => {
      if (t.home !== projectId) return [];
      const cards = t.cards.filter((c) => c.projectId === projectId);
      return cards.length ? [{ ...t, cards }] : [];
    },
  );
  const tabs = fetchedTabs;

  const now = Date.now();
  const rec: OfflineProjectRecord = {
    id: liveDoc.id,
    name: liveDoc.name,
    // Keep its place: the server row, the only other copy, is
    // deleted below. A team folder isn't a place in the personal tree the
    // offline record lives in, so a team project lands at the root of My Work.
    folderId: liveDoc.teamId ? null : (liveDoc.folderId ?? null),
    createdAt: liveDoc.createdAt ?? now,
    savedAt: now,
    tabs,
    ...(liveDoc.itemTypes ? { itemTypes: liveDoc.itemTypes } : {}),
    ...(itemStore.items.length
      ? { items: itemStore.items, itemsRev: itemStore.rev, itemsNextKey: itemStore.nextKey }
      : {}),
    ...(sheets.length ? { sheets } : {}),
    ...(threads.length ? { threads } : {}),
  };
  return { rec, savedAt: liveDoc.savedAt };
}

// Cloud → Offline ("Take offline"), the order of it every editor's (@liveworkspace/workbench/lib/offline/take-offline): the
// whole project written to IndexedDB, then the server record (and thus any share links) DELETED. The delete goes through the
// raw `apiDelete`, and is declared as a conversion (docs/specs/006-project/offline-mode.md + docs/specs/013-workspace/history.md).
export const takeCloudOffline = createTakeOffline<OfflineProjectRecord>({
  download: downloadCloudCopy,
  savedAtNow: async (projectId, ownerId) => (await apiLoadProject(ownerId, projectId))?.savedAt,
  // A card or sheet change still waiting to be sent (offline-changes.md) is in no copy the server could give.
  changesWait: (projectId, ownerId) => planChangesWait(projectId, ownerId),
  refuse: () => new SyncStillSavingError(),
  putRecord: (rec) => offlinePutRecord(rec),
  takeBackRecord: async (rec) =>
    (await offlineDeleteIfUnchanged(rec.id, (now) => uploadMark(now) === uploadMark(rec)))
      .outcome === 'deleted',
  deleteCloudCopy: (projectId, ownerId) =>
    apiDelete(`${API_BASE}/projects/${projectId}`, ownerId, {
      action: 'take offline',
      extra: { [PROJECT_CONVERSION_HEADER]: 'offline' },
    }),
  cloudCopy: (projectId, ownerId) =>
    cloudCopyOf(async () =>
      apiFetch(`${API_BASE}/projects/${projectId}`, { headers: await apiHeaders(ownerId) }),
    ),
});

// Toast copy for a failed Sync Project, shared by the Explorer menus (via
// useOfflineConversion) and the Share dialog's offline gate. A 413 is the
// hard per-tab size cap (usually a large embedded image whose gallery
// upload failed, leaving the data URI in the tab JSON): retrying won't
// help, so it must not read as a connection problem.
// A sync or a Take Offline that found this browser's last save, or a waiting change, still going after
// SYNC_SAVE_WAIT_MS (app/project/[id]/useSyncInPlace.ts): refused rather than racing it.
export class SyncStillSavingError extends Error {
  constructor() {
    super('Still saving this plan. Try again in a moment.');
    this.name = 'SyncStillSavingError';
  }
}

// A sync stopped by its own checks (./offline-sync) names what happened: the local copy is kept
// either way, and a retry is the fix.
export function syncFailureMessage(e: unknown): string {
  if (e instanceof SyncStillSavingError) return e.message;
  if (e instanceof OfflineSyncIncompleteError)
    return e.reason === 'kept_changing'
      ? 'This plan kept changing while syncing. Your copy is safe: try again soon.'
      : 'The cloud copy was missing cards or sheets, so yours was kept. Try again.';
  if (e instanceof ApiError && e.status === 413)
    return 'Too large to sync, usually a big image on a tab. Shrink it and try again.';
  // The network is fine: the server couldn't tie the sync to anyone (a lapsed sign-in, or a guest token gone), as
  // the autosave's 'unauthenticated' status (@liveworkspace/workbench/lib/api/save-failure).
  if (isSignInLapsedError(e))
    return 'Your sign-in has lapsed, so this plan can’t sync. Sign in and try again.';
  return 'Could not sync this plan. Check your connection and try again.';
}

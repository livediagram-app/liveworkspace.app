// Offline Mode conversions (docs/specs/006-design/offline-mode.md): move a design between the browser-only
// IndexedDB store and the cloud API, in both directions.
//
// Ordering is chosen so a failure never loses the design: the destination is
// written before the source is removed. Taking a cloud design offline is
// destructive on the server (the whole point — it must leave the account and
// every other device), so the UI gates it behind a confirmation.

import { apiLoadDesign, apiLoadTab } from '@/lib/api-client';
import { apiLoadComponents } from '@/lib/api/components';
import { DESIGN_CONVERSION_HEADER } from '@livedesign/api-schema';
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
import { toastName } from '@liveworkspace/workbench/lib/toast-name';
import { embedTabImages, isDataImageId, tabImageIds } from './offline-images';
import {
  offlineDeleteIfUnchanged,
  offlinePutRecord,
  type OfflineDesignRecord,
} from './offline-store';
import { offlinePutBlobs } from '../photo-editor/offline-blobs';
import { downloadTabBlobs } from './offline-blob-moves';
import {
  OfflineSyncIncompleteError,
  syncOfflineDesign,
  type OfflineSyncResult,
} from './offline-sync';

export { ConversionInProgressError, conversionInProgress };

// Offline → Cloud ("Sync Design"), in ./offline-sync. Returns the (unchanged) design id and the images it
// re-homed (data URI -> gallery id), for an editor syncing in place.
//
// `saving`: whether the editor it is open in has an edit still to save.
export function saveOfflineToCloud(
  offlineId: string,
  ownerId: string,
  saving: () => boolean = () => false,
): Promise<OfflineSyncResult> {
  return oneConversion(offlineId, () => syncOfflineDesign(offlineId, ownerId), {
    saving,
    refuse: () => new SyncStillSavingError(),
  });
}

// The whole item as the record it becomes. Everything but its tabs' place is the only other copy's: the server's is
// deleted once it is written.
async function downloadCloudCopy(
  designId: string,
  ownerId: string,
  shareCode: string | null,
): Promise<{ rec: OfflineDesignRecord; savedAt: number | undefined }> {
  const liveDoc = await apiLoadDesign(ownerId, designId);
  if (!liveDoc) throw new Error('design not found');
  const fetchedTabs = await everyTab(liveDoc.tabs, (tabId) =>
    apiLoadTab(ownerId, designId, tabId, shareCode),
  );
  // Embed referenced R2 images as data URIs BEFORE the server delete below:
  // once the design row is gone, its images count as unused and the api's
  // 30-day retention reaper would delete the bytes the offline design still
  // points at (docs/specs/009-elements/images.md + /76).
  const tabs = await embedTabImages(fetchedTabs, { ownerId, designId, shareCode });
  // Embedding is best-effort per image, but the DELETE below is not: if any
  // image failed to embed, aborting here keeps the server copy (and its
  // images) alive instead of quietly signing the stragglers up for the
  // 30-day reaper. The caller surfaces the failure; the user can retry.
  const unembedded = tabs.some((t) => tabImageIds(t).some((id) => !isDataImageId(id)));
  if (unembedded) throw new Error('image embed incomplete');

  // The library comes along (docs/specs/009-elements/components.md "Offline"). A failed read aborts before the
  // server copy goes, like a tab that would not load.
  const components = await apiLoadComponents(ownerId, designId, shareCode);
  // The photo and model blobs too (docs/specs/031-photo/photo-store.md "Offline Mode designs"): the server delete
  // releases them, so every one comes down into this browser first, or the move is refused.
  await offlinePutBlobs(await downloadTabBlobs({ ownerId, designId, shareCode }, tabs));
  const now = Date.now();
  const rec: OfflineDesignRecord = {
    id: liveDoc.id,
    name: liveDoc.name,
    // Keep its place: the server row, the only other copy, is
    // deleted below. A team folder isn't a place in the personal tree the
    // offline record lives in, so a team design lands at the root of My Work.
    folderId: liveDoc.teamId ? null : (liveDoc.folderId ?? null),
    createdAt: liveDoc.createdAt ?? now,
    savedAt: now,
    tabs,
    ...(components.length > 0 ? { components } : {}),
  };
  return { rec, savedAt: liveDoc.savedAt };
}

// Cloud → Offline ("Take offline"), the order of it every editor's (@liveworkspace/workbench/lib/offline/take-offline): the
// whole design written to IndexedDB, then the server record (and thus any share links) DELETED. The delete goes through the
// raw `apiDelete`, and is declared as a conversion (docs/specs/006-design/offline-mode.md + docs/specs/013-workspace/history.md).
export const takeCloudOffline = createTakeOffline<OfflineDesignRecord>({
  download: downloadCloudCopy,
  savedAtNow: async (designId, ownerId) => (await apiLoadDesign(ownerId, designId))?.savedAt,
  changesWait: null,
  refuse: () => new SyncStillSavingError(),
  putRecord: (rec) => offlinePutRecord(rec),
  takeBackRecord: async (rec) =>
    (await offlineDeleteIfUnchanged(rec.id, (now) => now.savedAt === rec.savedAt)).outcome ===
    'deleted',
  deleteCloudCopy: (designId, ownerId) =>
    apiDelete(`${API_BASE}/designs/${designId}`, ownerId, {
      action: 'take offline',
      extra: { [DESIGN_CONVERSION_HEADER]: 'offline' },
    }),
  cloudCopy: (designId, ownerId) =>
    cloudCopyOf(async () =>
      apiFetch(`${API_BASE}/designs/${designId}`, { headers: await apiHeaders(ownerId) }),
    ),
});

// Toast copy for a failed Sync Design, shared by the Explorer menus (via
// useOfflineConversion) and the Share dialog's offline gate. A 413 is the
// hard per-tab size cap (usually a large embedded image whose gallery
// upload failed, leaving the data URI in the tab JSON): retrying won't
// help, so it must not read as a connection problem.
// A sync from inside the editor that found this browser's last save still going after
// SYNC_SAVE_WAIT_MS (app/design/[id]/useSyncInPlace.ts): refused rather than racing it.
export class SyncStillSavingError extends Error {
  constructor() {
    super('Still saving this design. Try again in a moment.');
    this.name = 'SyncStillSavingError';
  }
}

// A sync stopped by its own checks (./offline-sync) names what happened: the local copy is kept
// either way, and a retry is the fix. Given the design's `name`, the toast names it: a sync from the Explorer's
// menus is not always of the design on screen.
export function syncFailureMessage(e: unknown, name?: string | null): string {
  if (e instanceof SyncStillSavingError) return e.message;
  const named = toastName(name);
  if (e instanceof OfflineSyncIncompleteError)
    return 'This design kept changing while syncing. Your copy is safe: try again soon.';
  if (e instanceof ApiError && e.status === 413)
    return named
      ? `${named} is too large to sync. Shrink a big image and try again.`
      : 'Too large to sync, usually a big image on a tab. Shrink it and try again.';
  // The network is fine: the server couldn't tie the sync to anyone (a lapsed sign-in, or a guest token gone), as
  // the autosave's 'unauthenticated' status (@liveworkspace/workbench/lib/api/save-failure).
  if (isSignInLapsedError(e))
    return `Your sign-in has lapsed, so ${named ?? 'this design'} can’t sync. Sign in and try again.`;
  return `Could not sync ${named ?? 'this design'}. Check your connection and try again.`;
}

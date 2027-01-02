// Offline Mode conversions (docs/specs/006-document/offline-mode.md): move a document between the browser-only
// IndexedDB store and the cloud API, in both directions.
//
// Ordering is chosen so a failure never loses the document: the destination is
// written before the source is removed. Taking a cloud document offline is
// destructive on the server (the whole point — it must leave the account and
// every other device), so the UI gates it behind a confirmation.

import { apiLoadDocument, apiLoadTab } from '@/lib/api-client';
import { DOCUMENT_CONVERSION_HEADER } from '@liveknowledge/api-schema';
import { carriedKnowledgeStyle, storedKnowledgeSettings } from '@liveknowledge/document';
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
import { embedTabImages, isDataImageId, tabImageIds } from './offline-images';
import {
  offlineDeleteIfUnchanged,
  offlinePutRecord,
  type OfflineDocumentRecord,
} from './offline-store';
import {
  OfflineSyncIncompleteError,
  syncOfflineDocument,
  type OfflineSyncResult,
} from './offline-sync';

export { ConversionInProgressError, conversionInProgress };

// Offline → Cloud ("Sync Document"), in ./offline-sync. Returns the (unchanged) document id and the images it
// re-homed (data URI -> gallery id), for an editor syncing in place.
//
// `saving`: whether the editor it is open in has an edit still to save.
export function saveOfflineToCloud(
  offlineId: string,
  ownerId: string,
  saving: () => boolean = () => false,
): Promise<OfflineSyncResult> {
  return oneConversion(offlineId, () => syncOfflineDocument(offlineId, ownerId), {
    saving,
    refuse: () => new SyncStillSavingError(),
  });
}

// The whole item as the record it becomes. Everything but its tabs' place is the only other copy's: the server's is
// deleted once it is written.
async function downloadCloudCopy(
  documentId: string,
  ownerId: string,
  shareCode: string | null,
): Promise<{ rec: OfflineDocumentRecord; savedAt: number | undefined }> {
  const liveDoc = await apiLoadDocument(ownerId, documentId);
  if (!liveDoc) throw new Error('document not found');
  const fetchedTabs = await everyTab(liveDoc.tabs, (tabId) =>
    apiLoadTab(ownerId, documentId, tabId, shareCode),
  );
  // Embed referenced R2 images as data URIs BEFORE the server delete below:
  // once the document row is gone, its images count as unused and the api's
  // 30-day retention reaper would delete the bytes the offline document still
  // points at (docs/specs/009-elements/images.md + /76).
  const tabs = await embedTabImages(fetchedTabs, { ownerId, documentId, shareCode });
  // Embedding is best-effort per image, but the DELETE below is not: if any
  // image failed to embed, aborting here keeps the server copy (and its
  // images) alive instead of quietly signing the stragglers up for the
  // 30-day reaper. The caller surfaces the failure; the user can retry.
  const unembedded = tabs.some((t) => tabImageIds(t).some((id) => !isDataImageId(id)));
  if (unembedded) throw new Error('image embed incomplete');

  const now = Date.now();
  const rec: OfflineDocumentRecord = {
    id: liveDoc.id,
    name: liveDoc.name,
    // Keep its place and its deck: the server row, the only other copy, is
    // deleted below. A team folder isn't a place in the personal tree the
    // offline record lives in, so a team document lands at the root of My Work.
    folderId: liveDoc.teamId ? null : (liveDoc.folderId ?? null),
    createdAt: liveDoc.createdAt ?? now,
    savedAt: now,
    tabs,
    ...(liveDoc.presentation ? { presentation: liveDoc.presentation } : {}),
    // Its Knowledgebase Style stays with it; the default is not written down.
    ...carriedKnowledgeStyle(liveDoc.knowledgeStyle),
    // Its Review Period, labels and AI Editing stay with it; the defaults (every 90 days, no labels, Suggest Edits
    // Only) are not written down.
    ...(liveDoc.knowledgeSettings && storedKnowledgeSettings(liveDoc.knowledgeSettings) !== null
      ? { knowledgeSettings: liveDoc.knowledgeSettings }
      : {}),
  };
  return { rec, savedAt: liveDoc.savedAt };
}

// Cloud → Offline ("Take offline"), the order of it every editor's (@liveworkspace/workbench/lib/offline/take-offline): the
// whole document written to IndexedDB, then the server record (and thus any share links) DELETED. The delete goes through the
// raw `apiDelete`, and is declared as a conversion (docs/specs/006-document/offline-mode.md + docs/specs/013-workspace/history.md).
export const takeCloudOffline = createTakeOffline<OfflineDocumentRecord>({
  download: downloadCloudCopy,
  savedAtNow: async (documentId, ownerId) => (await apiLoadDocument(ownerId, documentId))?.savedAt,
  changesWait: null,
  refuse: () => new SyncStillSavingError(),
  putRecord: (rec) => offlinePutRecord(rec),
  takeBackRecord: async (rec) =>
    (await offlineDeleteIfUnchanged(rec.id, (now) => now.savedAt === rec.savedAt)).outcome ===
    'deleted',
  deleteCloudCopy: (documentId, ownerId) =>
    apiDelete(`${API_BASE}/documents/${documentId}`, ownerId, {
      action: 'take offline',
      extra: { [DOCUMENT_CONVERSION_HEADER]: 'offline' },
    }),
  cloudCopy: (documentId, ownerId) =>
    cloudCopyOf(async () =>
      apiFetch(`${API_BASE}/documents/${documentId}`, { headers: await apiHeaders(ownerId) }),
    ),
});

// Toast copy for a failed Sync Document, shared by the Explorer menus (via
// useOfflineConversion) and the Share dialog's offline gate. A 413 is the
// hard per-tab size cap (usually a large embedded image whose gallery
// upload failed, leaving the data URI in the tab JSON): retrying won't
// help, so it must not read as a connection problem.
// A sync from inside the editor that found this browser's last save still going after
// SYNC_SAVE_WAIT_MS (app/document/[id]/useSyncInPlace.ts): refused rather than racing it.
export class SyncStillSavingError extends Error {
  constructor() {
    super('Still saving this knowledgebase. Try again in a moment.');
    this.name = 'SyncStillSavingError';
  }
}

// A sync stopped by its own checks (./offline-sync) names what happened: the local copy is kept
// either way, and a retry is the fix.
export function syncFailureMessage(e: unknown): string {
  if (e instanceof SyncStillSavingError) return e.message;
  if (e instanceof OfflineSyncIncompleteError)
    return 'This knowledgebase kept changing while syncing. Your copy is safe: try again soon.';
  if (e instanceof ApiError && e.status === 413)
    return 'Too large to sync, usually a big image on a page. Shrink it and try again.';
  // The network is fine: the server couldn't tie the sync to anyone (a lapsed sign-in, or a guest token gone), as
  // the autosave's 'unauthenticated' status (@liveworkspace/workbench/lib/api/save-failure).
  if (isSignInLapsedError(e))
    return 'Your sign-in has lapsed, so this knowledgebase can’t sync. Sign in and try again.';
  return 'Could not sync this knowledgebase. Check your connection and try again.';
}

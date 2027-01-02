// Offline → Cloud ("Sync Document", docs/specs/006-document/offline-mode.md "Save to server").
// Creates the cloud copy first, then removes the local one, so a network failure leaves the
// offline document intact. `apiCreateDocument` does not dispatch on the offline index, so it
// always writes to the server even while the id is still registered offline.
//
// The order of it, and when it uploads again, is every editor's (@liveworkspace/workbench/lib/offline/sync-to-cloud).

import {
  createFiled,
  createOfflineSync,
  OfflineSyncIncompleteError,
} from '@liveworkspace/workbench/lib/offline/sync-to-cloud';
import { DOCUMENT_CONVERSION_HEADER } from '@liveknowledge/api-schema';
import { apiCreateDocument } from '@/lib/api-client';
import { API_BASE, ApiError, apiDelete } from '@/lib/api/core';
import { uploadEmbeddedImages } from './offline-images';
import {
  offlineDeleteIfUnchanged,
  offlineGetRecord,
  type OfflineDocumentRecord,
} from './offline-store';

export { OfflineSyncIncompleteError };

// What the upload carried, as far as a later write would change it: every edit stamps savedAt (tabs,
// name, deck, folder). A star or an open does not, and needs no new upload.
function uploadMark(rec: OfflineDocumentRecord): string {
  return String(rec.savedAt);
}

// What a finished sync hands back: the (unchanged) document id, and every image it re-homed (data URI ->
// gallery id), so an editor syncing in place can re-point its own copy (docs/specs/006-document/offline-mode.md
// "Syncing in place").
export type OfflineSyncResult = { id: string; imageIds: Map<string, string> };

// The cloud copy's delete, declared as a move into this browser (docs/specs/006-document/offline-mode.md).
const deleteCloudCopy = (id: string, ownerId: string) =>
  apiDelete(`${API_BASE}/documents/${id}`, ownerId, {
    action: 'sync take back',
    extra: { [DOCUMENT_CONVERSION_HEADER]: 'offline' },
  });

// Uploads the record and answers the images it re-homed.
async function upload(rec: OfflineDocumentRecord, ownerId: string): Promise<Map<string, string>> {
  // Re-home embedded data-URI images to R2 first (docs/specs/009-elements/images.md + /76): the cloud
  // copy gets real gallery images instead of bloated tab JSON. Best-effort
  // per image; a kept data URI still renders.
  const { tabs, imageIds } = await uploadEmbeddedImages(ownerId, rec.tabs);
  // Declare the conversion so the feed says "Synced to the Cloud" rather than
  // reporting a brand-new document (docs/specs/006-document/offline-mode.md + docs/specs/013-workspace/history.md).
  // Everything the record holds besides tabs travels too: the local copy is
  // deleted next, so a deck or placement left behind is gone for good.
  const create = (folderId: string | null) =>
    apiCreateDocument(
      ownerId,
      {
        id: rec.id,
        name: rec.name,
        tabs,
        folderId,
        createdAt: rec.createdAt,
        presentation: rec.presentation ?? null,
        // The Knowledgebase Style chosen while it was kept here goes with it.
        ...(rec.knowledgeStyle ? { knowledgeStyle: rec.knowledgeStyle } : {}),
        // The Review Period chosen while it was kept here goes with it.
        ...(rec.knowledgeSettings ? { knowledgeSettings: rec.knowledgeSettings } : {}),
      },
      { conversion: 'sync' },
    );
  await createFiled(create, rec.folderId ?? null, (err) =>
    err instanceof ApiError ? (err.code ?? null) : null,
  );
  return imageIds;
}

const sync = createOfflineSync({
  getRecord: (id) => offlineGetRecord(id),
  noun: 'document',
  deleteIfUnchanged: (id, unchanged) => offlineDeleteIfUnchanged(id, unchanged),
  upload,
  uploadMark,
  cloudHoldsStores: null,
  deleteCloudCopy,
});

// Callers go through ./offline-convert's saveOfflineToCloud, which refuses a second conversion of the
// same document while one runs. The images re-homed are gathered across attempts.
export async function syncOfflineDocument(
  offlineId: string,
  ownerId: string,
): Promise<OfflineSyncResult> {
  const { id, uploads } = await sync(offlineId, ownerId);
  return { id, imageIds: new Map(uploads.flatMap((images) => [...images])) };
}

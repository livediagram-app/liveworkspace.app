// Offline → Cloud ("Sync Design", docs/specs/006-design/offline-mode.md "Save to server").
// Creates the cloud copy first, then removes the local one, so a network failure leaves the
// offline design intact. `apiCreateDesign` does not dispatch on the offline index, so it
// always writes to the server even while the id is still registered offline.
//
// The order of it, and when it uploads again, is every editor's (@liveworkspace/workbench/lib/offline/sync-to-cloud).

import {
  createFiled,
  createOfflineSync,
  OfflineSyncIncompleteError,
  takeBackCloudCopy,
} from '@liveworkspace/workbench/lib/offline/sync-to-cloud';
import { DESIGN_CONVERSION_HEADER } from '@livedesign/api-schema';
import { apiCreateDesign } from '@/lib/api-client';
import { cloudPutComponent } from '@/lib/api/components';
import { API_BASE, ApiError, apiDelete } from '@/lib/api/core';
import { uploadEmbeddedImages } from './offline-images';
import { uploadTabBlobs } from './offline-blob-moves';
import {
  offlineDeleteIfUnchanged,
  offlineGetRecord,
  type OfflineDesignRecord,
} from './offline-store';

export { OfflineSyncIncompleteError };

// What the upload carried, as far as a later write would change it: every edit stamps savedAt (tabs,
// name, folder). A star or an open does not, and needs no new upload.
function uploadMark(rec: OfflineDesignRecord): string {
  return String(rec.savedAt);
}

// What a finished sync hands back: the (unchanged) design id, and every image it re-homed (data URI ->
// gallery id), so an editor syncing in place can re-point its own copy (docs/specs/006-design/offline-mode.md
// "Syncing in place").
export type OfflineSyncResult = { id: string; imageIds: Map<string, string> };

// The cloud copy's delete, declared as a move into this browser (docs/specs/006-design/offline-mode.md).
const deleteCloudCopy = (id: string, ownerId: string) =>
  apiDelete(`${API_BASE}/designs/${id}`, ownerId, {
    action: 'sync take back',
    extra: { [DESIGN_CONVERSION_HEADER]: 'offline' },
  });

// Uploads the record and answers the images it re-homed.
async function upload(rec: OfflineDesignRecord, ownerId: string): Promise<Map<string, string>> {
  // Re-home embedded data-URI images to R2 first (docs/specs/009-elements/images.md + /76): the cloud
  // copy gets real gallery images instead of bloated tab JSON. Best-effort
  // per image; a kept data URI still renders.
  const { tabs, imageIds } = await uploadEmbeddedImages(ownerId, rec.tabs);
  // Declare the conversion so the feed says "Synced to the Cloud" rather than
  // reporting a brand-new design (docs/specs/006-design/offline-mode.md + docs/specs/013-workspace/history.md).
  // Everything the record holds besides tabs travels too: the local copy is
  // deleted next, so a placement left behind is gone for good.
  const create = (folderId: string | null) =>
    apiCreateDesign(
      ownerId,
      {
        id: rec.id,
        name: rec.name,
        tabs,
        folderId,
        createdAt: rec.createdAt,
      },
      { conversion: 'sync' },
    );
  await createFiled(create, rec.folderId ?? null, (err) =>
    err instanceof ApiError ? (err.code ?? null) : null,
  );
  // The library travels too (docs/specs/009-elements/components.md "Offline"): without it every instance on
  // the cloud copy would draw as missing. One request per main; a design rarely holds more than a few.
  // Nothing is half-uploaded: a main that fails to go up takes the cloud copy back, so the local one stays the only
  // copy and a retry is a genuine create again.
  try {
    for (const component of rec.components ?? [])
      await cloudPutComponent(ownerId, rec.id, component, null);
  } catch (err) {
    console.warn('[offline-sync] library-short, local copy kept');
    await takeBackCloudCopy(() => deleteCloudCopy(rec.id, ownerId));
    throw err;
  }
  // And the photo and model blobs its tabs name (docs/specs/031-photo/photo-store.md "Offline Mode designs"):
  // they live only in this browser, so the cloud tabs would draw blank without them. Same rule: a blob that
  // fails to go up takes the cloud copy back.
  try {
    await uploadTabBlobs(ownerId, rec.id, rec.tabs);
  } catch (err) {
    console.warn('[offline-sync] blobs-short, local copy kept');
    await takeBackCloudCopy(() => deleteCloudCopy(rec.id, ownerId));
    throw err;
  }
  return imageIds;
}

const sync = createOfflineSync({
  getRecord: (id) => offlineGetRecord(id),
  noun: 'design',
  deleteIfUnchanged: (id, unchanged) => offlineDeleteIfUnchanged(id, unchanged),
  upload,
  uploadMark,
  cloudHoldsStores: null,
  deleteCloudCopy,
});

// Callers go through ./offline-convert's saveOfflineToCloud, which refuses a second conversion of the
// same design while one runs. The images re-homed are gathered across attempts.
export async function syncOfflineDesign(
  offlineId: string,
  ownerId: string,
): Promise<OfflineSyncResult> {
  const { id, uploads } = await sync(offlineId, ownerId);
  return { id, imageIds: new Map(uploads.flatMap((images) => [...images])) };
}

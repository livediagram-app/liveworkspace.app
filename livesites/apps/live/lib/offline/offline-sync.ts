// Offline → Cloud ("Sync Site", docs/specs/006-site/offline-mode.md "Save to server").
// Creates the cloud copy first, then removes the local one, so a network failure leaves the
// offline site intact. `apiCreateSite` does not dispatch on the offline index, so it
// always writes to the server even while the id is still registered offline.
//
// The order of it, and when it uploads again, is every editor's (@liveworkspace/workbench/lib/offline/sync-to-cloud).

import {
  createFiled,
  createOfflineSync,
  OfflineSyncIncompleteError,
  takeBackCloudCopy,
} from '@liveworkspace/workbench/lib/offline/sync-to-cloud';
import { SITE_CONVERSION_HEADER } from '@livesites/api-schema';
import { apiCreateSite } from '@/lib/api-client';
import { cloudPutComponent } from '@/lib/api/components';
import { API_BASE, ApiError, apiDelete } from '@/lib/api/core';
import { uploadEmbeddedImages } from './offline-images';
import {
  offlineDeleteIfUnchanged,
  offlineGetRecord,
  type OfflineSiteRecord,
} from './offline-store';

export { OfflineSyncIncompleteError };

// What the upload carried, as far as a later write would change it: every edit stamps savedAt (tabs,
// name, folder). A star or an open does not, and needs no new upload.
function uploadMark(rec: OfflineSiteRecord): string {
  return String(rec.savedAt);
}

// What a finished sync hands back: the (unchanged) design id, and every image it re-homed (data URI ->
// gallery id), so an editor syncing in place can re-point its own copy (docs/specs/006-site/offline-mode.md
// "Syncing in place").
export type OfflineSyncResult = { id: string; imageIds: Map<string, string> };

// The cloud copy's delete, declared as a move into this browser (docs/specs/006-site/offline-mode.md).
const deleteCloudCopy = (id: string, ownerId: string) =>
  apiDelete(`${API_BASE}/sites/${id}`, ownerId, {
    action: 'sync take back',
    extra: { [SITE_CONVERSION_HEADER]: 'offline' },
  });

// Uploads the record and answers the images it re-homed.
async function upload(rec: OfflineSiteRecord, ownerId: string): Promise<Map<string, string>> {
  // Re-home embedded data-URI images to R2 first (docs/specs/009-elements/images.md + /76): the cloud
  // copy gets real gallery images instead of bloated tab JSON. Best-effort
  // per image; a kept data URI still renders.
  const { tabs, imageIds } = await uploadEmbeddedImages(ownerId, rec.tabs);
  // Declare the conversion so the feed says "Synced to the Cloud" rather than
  // reporting a brand-new site (docs/specs/006-site/offline-mode.md + docs/specs/013-workspace/history.md).
  // Everything the record holds besides tabs travels too: the local copy is
  // deleted next, so a placement left behind is gone for good.
  const create = (folderId: string | null) =>
    apiCreateSite(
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
  // the cloud copy would draw as missing. One request per main; a site rarely holds more than a few.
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
  return imageIds;
}

const sync = createOfflineSync({
  getRecord: (id) => offlineGetRecord(id),
  noun: 'site',
  deleteIfUnchanged: (id, unchanged) => offlineDeleteIfUnchanged(id, unchanged),
  upload,
  uploadMark,
  cloudHoldsStores: null,
  deleteCloudCopy,
});

// Callers go through ./offline-convert's saveOfflineToCloud, which refuses a second conversion of the
// same site while one runs. The images re-homed are gathered across attempts.
export async function syncOfflineSite(
  offlineId: string,
  ownerId: string,
): Promise<OfflineSyncResult> {
  const { id, uploads } = await sync(offlineId, ownerId);
  return { id, imageIds: new Map(uploads.flatMap((images) => [...images])) };
}

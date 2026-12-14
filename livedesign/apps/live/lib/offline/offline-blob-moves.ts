// A design's photo and model blobs crossing between this browser and the server with the design
// (docs/specs/031-photo/photo-store.md "Offline Mode designs"). An Offline Mode design keeps its blobs in
// IndexedDB (../photo-editor/offline-blobs.ts) and a cloud one in the server's blob store, so a conversion
// that moved only the tabs would leave every photo naming bytes the other side never had: Take Offline's
// server delete releases them, and Sync Design's cloud tabs would draw blank.
import { PHOTO_BLOB_TYPES, type PhotoBlobEntry, type PhotoBlobType } from '@livedesign/api-schema';
import { modelBlobIdsOf } from '@livedesign/model-engine';
import { photoBlobIdsOf } from '@livedesign/photo-engine';
import { cloudFetchBlob, cloudUploadBlobs } from '../photo-editor/blob-client';
import { offlineBlobsFor } from '../photo-editor/offline-blobs';
import { batchesOf } from '../photo-editor/upload-queue';

type BlobTab = { id: string; photos?: unknown; models?: unknown };

/** Every blob a tab's photos and models name. */
export function tabBlobIds(tab: BlobTab): string[] {
  return [...new Set([...photoBlobIdsOf(tab), ...modelBlobIdsOf(tab)])];
}

/** A blob a conversion could not move: the conversion refuses, and the source copy stays. */
export class PhotoBlobMoveError extends Error {
  constructor(direction: 'download' | 'upload') {
    super(`photo blob ${direction} incomplete`);
    this.name = 'PhotoBlobMoveError';
  }
}

/** Take Offline: every blob the tabs name, read from the server. Any one missing refuses the move. */
export async function downloadTabBlobs(
  scope: { ownerId: string; designId: string; shareCode: string | null },
  tabs: readonly BlobTab[],
): Promise<PhotoBlobEntry[]> {
  const out: PhotoBlobEntry[] = [];
  const seen = new Set<string>();
  for (const tab of tabs) {
    for (const id of tabBlobIds(tab)) {
      if (seen.has(id)) continue;
      seen.add(id);
      const blob = await cloudFetchBlob(scope, tab.id, id).catch(() => null);
      const type = blob?.type as PhotoBlobType | undefined;
      if (!blob || !type || !PHOTO_BLOB_TYPES.includes(type))
        throw new PhotoBlobMoveError('download');
      out.push({ id, type, bytes: new Uint8Array(await blob.arrayBuffer()) });
    }
  }
  return out;
}

/** Sync Design: every blob the tabs name that this browser holds, stored on each tab of the cloud copy.
 * A blob this browser never had (a design taken offline before blobs moved with it) has nothing to send. */
export async function uploadTabBlobs(
  ownerId: string,
  designId: string,
  tabs: readonly BlobTab[],
): Promise<void> {
  const scope = { ownerId, designId, shareCode: null };
  for (const tab of tabs) {
    const ids = tabBlobIds(tab);
    if (ids.length === 0) continue;
    const entries = await offlineBlobsFor(ids);
    if (entries.length < ids.length)
      console.warn(
        `[offline-sync] photo blobs not in this browser count=${ids.length - entries.length}`,
      );
    for (const batch of batchesOf(entries)) {
      try {
        await cloudUploadBlobs(scope, tab.id, batch);
      } catch {
        throw new PhotoBlobMoveError('upload');
      }
    }
  }
}

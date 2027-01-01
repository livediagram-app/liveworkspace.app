// Offline → Cloud, the order of it (each product's docs/specs/006-*/offline-mode.md "Save to server"): the cloud copy
// first, then the local one goes, so a network failure leaves the offline item intact. What goes up is the product's
// (its lib/offline/offline-sync.ts): a deck, a library, cards and sheets, a photo's pixels.
//
// The upload takes seconds, and the item stays editable (and writable from another tab)
// while it runs. So the local copy is removed only if it still matches what went up, checked and
// deleted in one transaction; a change in between takes the cloud copy back and uploads again.
import type { OfflineDeleteOutcome } from './offline-store-core';

// How many times a sync uploads an item that keeps changing under it before giving up. Each
// change during the upload costs one more upload; three covers a person still typing for a few
// seconds after choosing to sync, without retrying forever against a busy other tab.
const SYNC_UPLOAD_ATTEMPTS = 3;

/** Why a sync stopped with the local copy kept: it changed during every upload, or the cloud copy came up short of what
 *  the record holds beside its tabs (liveplanner's cards and sheets). */
export type OfflineSyncStop = 'kept_changing' | 'stores_short';

export class OfflineSyncIncompleteError extends Error {
  readonly reason: OfflineSyncStop;
  constructor(reason: OfflineSyncStop) {
    super(`offline sync incomplete: ${reason}`);
    this.reason = reason;
    this.name = 'OfflineSyncIncompleteError';
  }
}

/** What a product binds once, at module scope: each is asked for, so a product that leaves one out does not compile. */
export type OfflineSyncConfig<Rec extends { id: string }, Uploaded> = {
  // The raw record, read at call time; the product's word for the item when there is none.
  getRecord: (id: string) => Promise<Rec | null>;
  noun: string;
  // Removes the local record if `unchanged` still holds of it, both in one transaction.
  deleteIfUnchanged: (
    id: string,
    unchanged: (rec: Rec) => boolean,
  ) => Promise<OfflineDeleteOutcome<Rec>>;
  // The record whole, in the cloud; answers what the editor is told of it (the images re-homed).
  upload: (rec: Rec, ownerId: string) => Promise<Uploaded>;
  // What the upload carried, as far as a later write would change it.
  uploadMark: (rec: Rec) => string;
  // Whether the cloud copy holds what is stored beside its tabs. Null where the create itself carries everything, or
  // fails whole.
  cloudHoldsStores: ((rec: Rec, ownerId: string) => Promise<boolean>) | null;
  // Deletes the cloud copy, declared as a move into this browser.
  deleteCloudCopy: (id: string, ownerId: string) => Promise<unknown>;
};

/** Takes back a cloud copy the local one was not swapped for, so a retry is a genuine create again.
 *  Declared as a move into this browser, which is what it is, so it bypasses the Trash and the feed
 *  does not report a deletion. Best-effort. */
export async function takeBackCloudCopy(remove: () => Promise<unknown>): Promise<void> {
  try {
    await remove();
  } catch (err) {
    console.warn('[offline-sync] take-back failed', err);
  }
}

/** The create, filed where the record was. The server refuses a folder deleted since, or not the caller's, by name and
 *  writes nothing (each product's docs/specs/013-workspace/folders.md "Placement on create"). The sync files the item in
 *  the root of My Work instead, on its own say-so, rather than losing the conversion over a folder. `codeOf`: a refusal's
 *  own code, null for any other failure. */
export async function createFiled(
  create: (folderId: string | null) => Promise<unknown>,
  folderId: string | null,
  codeOf: (err: unknown) => string | null,
): Promise<void> {
  try {
    await create(folderId);
  } catch (err) {
    const code = codeOf(err);
    if (code !== 'folder_not_found' && code !== 'folder_scope_mismatch') throw err;
    console.warn(`[offline-sync] placement refused reason=${code}, filed at root`);
    await create(null);
  }
}

/** The sync. Callers go through the product's ./offline-convert saveOfflineToCloud, which refuses a second conversion of
 *  the same item while one runs. Answers what every upload answered, in order: a retry uploads the record as it changed,
 *  which may hold pictures the first upload never saw. */
export function createOfflineSync<Rec extends { id: string }, Uploaded>(
  config: OfflineSyncConfig<Rec, Uploaded>,
) {
  return async function syncOffline(
    offlineId: string,
    ownerId: string,
  ): Promise<{ id: string; uploads: Uploaded[] }> {
    let rec = await config.getRecord(offlineId);
    if (!rec) throw new Error(`offline ${config.noun} not found`);
    const uploads: Uploaded[] = [];
    const takeBack = (id: string) => takeBackCloudCopy(() => config.deleteCloudCopy(id, ownerId));
    for (let attempt = 1; ; attempt++) {
      uploads.push(await config.upload(rec, ownerId));
      if (config.cloudHoldsStores && !(await config.cloudHoldsStores(rec, ownerId))) {
        console.warn('[offline-sync] stores-short, local copy kept');
        await takeBack(rec.id);
        throw new OfflineSyncIncompleteError('stores_short');
      }
      const uploaded = config.uploadMark(rec);
      const done = await config.deleteIfUnchanged(
        rec.id,
        (now) => config.uploadMark(now) === uploaded,
      );
      // `missing`: another tab finished a sync of it first. Nothing here is left to move.
      if (done.outcome !== 'changed') return { id: rec.id, uploads };
      console.warn(`[offline-sync] changed-during-upload attempt=${attempt}`);
      await takeBack(rec.id);
      if (attempt >= SYNC_UPLOAD_ATTEMPTS) throw new OfflineSyncIncompleteError('kept_changing');
      rec = done.rec;
    }
  };
}

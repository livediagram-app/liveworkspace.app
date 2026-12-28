// One item write put into an Offline project's record (docs/specs/026-plan/items.md "Offline projects"): the api's own
// checks (readItemWrite, writtenItemsRefusal), then the same pure transition the api applies.
import { debugLog } from '@liveworkspace/workbench/lib/debug-log';
import {
  EMPTY_ITEM_STORE,
  applyItemWrite,
  legacyCatalogue,
  readItemWrite,
  typesOf,
  writtenItemsRefusal,
  type ItemPerson,
  type ItemStoreState,
  type ItemWrite,
} from '@liveplanner/items';
import { withoutLegacyThread } from '@liveplanner/project';
import { migratedRecord, threadsAfterItemWrite } from './offline-thread-write';
import { ApiError } from '../api/core';
import type { OfflineProjectRecord } from './offline-store';
import type { ItemWriteAnswer } from '../api/items';

export function recordItemStore(rec: OfflineProjectRecord | null): ItemStoreState {
  if (!rec) return EMPTY_ITEM_STORE;
  // A card's old single thread is a thread now (offline-thread-write.ts), never one of its fields.
  return {
    items: (rec.items ?? []).map(withoutLegacyThread),
    rev: rec.itemsRev ?? 0,
    nextKey: rec.itemsNextKey ?? 1,
  };
}

const STATUS = { item_not_found: 404, item_exists: 409, items_full: 413, time_full: 400 } as const;

// A write the api's checks refuse: the 400 the api answers, by the same name.
function refused(error: string): ApiError {
  debugLog('[items] items.offline.rejected', { error });
  return new ApiError('item write', 400, error);
}

/** The record with a write in it, made at `now`: the api's own checks (write-checks), then the write. Throws what the
 *  api answers. */
export function withItemWrite(
  stored: OfflineProjectRecord | undefined,
  write: ItemWrite,
  by: ItemPerson,
  now: number,
): { rec: OfflineProjectRecord; answer: ItemWriteAnswer } {
  const read = readItemWrite(write);
  if ('error' in read) throw refused(read.error);
  if (!stored || stored.trashedAt !== undefined) throw new ApiError('item write', 404, 'not_found');
  const rec = migratedRecord(stored);
  const store = recordItemStore(rec);
  const result = applyItemWrite(store, read, { now, by });
  if (!result.ok) throw new ApiError('item write', STATUS[result.error], result.error);
  const types = typesOf(legacyCatalogue(rec.itemTypes ?? null, store.items.length > 0));
  const after = writtenItemsRefusal(read, store.items, result.upserts, types);
  if (after) throw refused(after.error);
  const { items, rev, nextKey } = result.state;
  // A card deleted for good leaves its threads; one put back goes back on them (the write as sent: its creates
  // carry the threads).
  const threads = threadsAfterItemWrite(rec.threads ?? [], write, rec.id, result.upserts);
  return {
    rec: {
      ...rec,
      items,
      itemsRev: rev,
      itemsNextKey: nextKey,
      ...(threads.length || rec.threads ? { threads } : {}),
    },
    answer: { upserts: result.upserts, removed: result.removed, rev },
  };
}

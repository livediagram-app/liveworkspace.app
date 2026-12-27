// Puts the card and sheet writes a closing page left into an Offline project's record (offline-writes.ts), in the order
// they were made. Loaded only when there are some, as it carries the item and sheet engines.
import { debugLog } from '@liveworkspace/workbench/lib/debug-log';
import { writeLimitedTo } from '@liveplanner/items';
import { withItemWrite } from './offline-item-write';
import { withSheetWrite } from './offline-sheet-write';
import type { OfflineProjectRecord } from './offline-store';
import {
  partHash,
  withItemTypes,
  writeTouches,
  type KeptWrite,
  type OfflineWriteOp,
} from './offline-write-parts';

// The part of a write to the cards still as they were; a merge or a whole import goes in whole or not at all.
function still(op: OfflineWriteOp, ids: string[]): OfflineWriteOp | null {
  if (ids.length === writeTouches(op).length) return op;
  if (op.kind !== 'items' || ('merge' in op.write && op.write.merge)) return null;
  const write = writeLimitedTo(op.write, new Set(ids));
  return write && { ...op, write, ids };
}

function written(rec: OfflineProjectRecord, op: OfflineWriteOp): OfflineProjectRecord {
  if (op.kind === 'items') return withItemWrite(rec, op.write, op.by, op.at).rec;
  if (op.kind === 'sheet') return withSheetWrite(rec, op.sheetId, op.request, op.by, op.at).rec;
  return withItemTypes(rec, op.itemTypes, op.at);
}

export function restoreWrites(
  rec: OfflineProjectRecord,
  kept: unknown,
): OfflineProjectRecord | undefined {
  let next = rec;
  for (const { op, over } of kept as KeptWrite[]) {
    const same = writeTouches(op).filter((id) => partHash(next, op, id) === over[id]);
    // Landed after all, or changed since by another browser tab: left as it is.
    const now = still(op, same);
    if (!now) continue;
    try {
      next = written(next, now);
    } catch (err) {
      debugLog('[offline-store] a last write was refused', { error: String(err) });
    }
  }
  return next === rec ? undefined : next;
}

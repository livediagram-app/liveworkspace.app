// An offline project's item store (docs/specs/026-plan/items.md "Offline projects"): the items
// live in the project's own record, and every write is the same pure transition the api applies
// (@liveplanner/items applyItemWrite), serialised with the record's other writes. A write passes the
// api's own checks first (readItemWrite, writtenItemsRefusal) and is refused as the api refuses it, so
// the record never holds what Sync to Cloud would refuse.

import { debugLog } from '@liveworkspace/workbench/lib/debug-log';
import {
  itemIdsOfWrite,
  type ItemPerson,
  type ItemStoreState,
  type ItemWrite,
} from '@liveplanner/items';
import { recordItemStore, withItemWrite } from './offline-item-write';
import {
  offlineGetRecord,
  offlineUpdateRecord,
  serializeOfflineWrite,
  type OfflineProjectRecord,
} from './offline-store';
import { noteWritesRecord, sendOfflineWrite } from './offline-writes';
import type { ItemWriteAnswer } from '../api/items';

export { recordItemStore };

export async function offlineFetchItems(projectId: string): Promise<ItemStoreState> {
  const rec = await offlineGetRecord(projectId);
  noteWritesRecord(rec);
  return recordItemStore(rec);
}

export async function offlineWriteItem(
  projectId: string,
  write: ItemWrite,
  by: ItemPerson,
): Promise<ItemWriteAnswer> {
  const at = Date.now();
  const op = { kind: 'items', write, ids: itemIdsOfWrite(write), by, at } as const;
  const apply = (rec: OfflineProjectRecord) => withItemWrite(rec, write, by, at).rec;
  return sendOfflineWrite(projectId, op, apply, () =>
    serializeOfflineWrite(async () => {
      let made: ReturnType<typeof withItemWrite> | undefined;
      await offlineUpdateRecord(
        projectId,
        (stored) => (made = withItemWrite(stored, write, by, at)).rec,
      );
      debugLog('[items] items.offline.write', { kind: write.kind });
      return made!;
    }),
  );
}

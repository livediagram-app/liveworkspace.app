import { createRecordOpen } from '@liveworkspace/workbench/lib/offline/local-opens';
import {
  offlineUpdateRecord,
  serializeOfflineWrite,
  type OfflineSiteRecord,
} from './offline-store';

// This browser's own opens of the sites stored only here (docs/specs/013-workspace/explorer-home.md "Opens"), over this
// editor's own store.
export { localOpensOf, nextLocalOpens } from '@liveworkspace/workbench/lib/offline/local-opens';

/** Count an open of a local site. Never throws: a failure is logged and the load goes on. */
export const offlineRecordOpen = createRecordOpen<OfflineSiteRecord>({
  serializeOfflineWrite: (write) => serializeOfflineWrite(write),
  offlineUpdateRecord: (id, change) => offlineUpdateRecord(id, change),
});

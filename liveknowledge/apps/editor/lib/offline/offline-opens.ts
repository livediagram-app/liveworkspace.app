import type { DocumentSummary } from '@liveknowledge/api-schema';
import { createRecordOpen, openedRecords } from '@liveworkspace/workbench/lib/offline/local-opens';
import {
  offlineBackend,
  offlineUpdateRecord,
  recordToSummary,
  serializeOfflineWrite,
  type LocalOpens,
  type OfflineDocumentRecord,
} from './offline-store';

// This browser's own opens of the documents stored only here (docs/specs/013-workspace/explorer-home.md "Opens"), over this
// editor's own store.
export { localOpensOf, nextLocalOpens } from '@liveworkspace/workbench/lib/offline/local-opens';

/** Count an open of a local document. Never throws: a failure is logged and the load goes on. */
export const offlineRecordOpen = createRecordOpen<OfflineDocumentRecord>({
  serializeOfflineWrite: (write) => serializeOfflineWrite(write),
  offlineUpdateRecord: (id, change) => offlineUpdateRecord(id, change),
});

/** Every live local document that has been opened, with its opens, as Home's Recent merges it. */
export async function offlineListOpens(): Promise<
  { document: DocumentSummary; opens: LocalOpens }[]
> {
  return openedRecords(await offlineBackend().all(), (rec, opens) => ({
    document: recordToSummary(rec),
    opens,
  }));
}

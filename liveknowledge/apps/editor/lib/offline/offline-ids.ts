// The offline id cache (docs/specs/006-document/offline-mode.md "Persistence architecture"): the editors' one cache
// (@liveworkspace/workbench/lib/offline/offline-ids), over this editor's store. Every tab hears the others' changes on the channel named
// for the app's offline database, which the Explorer page tells a delete on too (the registry's offlineStore).
import { createOfflineIds } from '@liveworkspace/workbench/lib/offline/offline-ids';
import { APP_ITEMS } from '@liveworkspace/sites';
import { reportApiWarning } from '../api/error-report';
import { OfflineStoreUnavailableError, offlineBackend } from './offline-backend';
import { publishThisBrowser } from './this-browser';

export const {
  isOfflineId,
  offlineIdCount,
  isOfflineIdSync,
  subscribeOfflineIds,
  rememberOfflineId,
  forgetOfflineId,
  resetOfflineIds,
} = createOfflineIds({
  channel: APP_ITEMS.liveknowledge.offlineStore.db,
  allRecords: () => offlineBackend().all(),
  holds: (id) => offlineBackend().has(id),
  publish: (records) => publishThisBrowser(records),
  isStoreUnavailable: (err) => err instanceof OfflineStoreUnavailableError,
  warn: (type) => reportApiWarning(type),
});

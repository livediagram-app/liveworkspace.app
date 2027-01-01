import { describeOfflineOpens } from '@liveworkspace/editor-suites/offline-opens-suite';
import { localOpensOf, nextLocalOpens, offlineListOpens, offlineRecordOpen } from './offline-opens';
import { __setOfflineBackend, offlineGetRecord, offlinePutRecord } from './offline-store';
import * as kit from './offline-test-utils';

// docs/specs/013-workspace/explorer-home.md "Opens", over this editor's own store.
describeOfflineOpens({
  kit,
  __setOfflineBackend,
  offlineGetRecord,
  offlinePutRecord,
  localOpensOf,
  nextLocalOpens,
  offlineRecordOpen,
  listOpens: async () =>
    (await offlineListOpens()).map(({ document, opens }) => ({ item: document, opens })),
});

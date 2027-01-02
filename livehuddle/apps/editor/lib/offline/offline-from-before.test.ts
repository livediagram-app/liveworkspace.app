// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { describeOfflineFromBefore } from '@liveworkspace/editor-suites/offline-from-before-suite';

// docs/specs/006-document/offline-mode.md "Where offline documents live": the database, store and keys are spelled out as
// this editor wrote them before its offline code was shared, so a change to any of them fails here.
describeOfflineFromBefore({
  db: {
    name: 'livehuddle-offline',
    version: 3,
    store: 'documents',
    otherStores: [],
  },
  element: {
    id: 'e1',
    type: 'shape',
    shape: 'desk',
    x: 1,
    y: 2,
    width: 300,
    height: 200,
    label: 'Kept',
  },
  unsavedTab: { is: '48.2de4m7wbx4b', over: '3m.1a64qi4asg8', keepsKind: true },
  openStore: async () => {
    const store = await import('./offline-store');
    const { offlineRecordOpen } = await import('./offline-opens');
    return {
      loadItem: store.offlineLoadDocument,
      loadTab: store.offlineLoadTab,
      getRecord: store.offlineGetRecord,
      recordOpen: offlineRecordOpen,
    };
  },
});

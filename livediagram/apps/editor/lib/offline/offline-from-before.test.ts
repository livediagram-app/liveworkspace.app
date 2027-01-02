// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { describeOfflineFromBefore } from '@liveworkspace/editor-suites/offline-from-before-suite';

// docs/specs/006-document/offline-mode.md "Where offline documents live": the database, store and keys are spelled out as
// this editor wrote them before its offline code was shared, so a change to any of them fails here.
describeOfflineFromBefore({
  db: {
    name: 'livediagram-offline',
    version: 3,
    store: 'documents',
    otherStores: ['retired-parts'],
  },
  element: { id: 'e1', type: 'text', x: 1, y: 2, width: 30, height: 20, label: 'Kept' },
  unsavedTab: { is: '3q.wktx8qbteb', over: '34.1jn2yrgwa97', keepsKind: true },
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

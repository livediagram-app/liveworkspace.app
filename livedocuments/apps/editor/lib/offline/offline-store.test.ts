import { describeOfflineStore } from '@liveworkspace/editor-suites/offline-store-suite';
import { nextLocalOpens } from './offline-opens';
import * as store from './offline-store';
import * as kit from './offline-test-utils';

describeOfflineStore({
  noun: 'document',
  store: {
    ...store,
    offlineCreateItem: store.offlineCreateDocument,
    offlineDeleteItem: store.offlineDeleteDocument,
    offlineListItems: store.offlineListDocuments,
    offlineLoadItem: store.offlineLoadDocument,
    offlineSaveItemMeta: store.offlineSaveDocumentMeta,
    recordToItem: store.recordToDocument,
  },
  kit,
  nextLocalOpens,
  importsInBulk: false,
  retiresSchemes: false,
  saysNoIntent: false,
  stampsKind: false,
});

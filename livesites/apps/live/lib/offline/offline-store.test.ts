import { describeOfflineStore } from '@liveworkspace/editor-suites/offline-store-suite';
import { nextLocalOpens } from './offline-opens';
import * as store from './offline-store';
import * as kit from './offline-test-utils';

describeOfflineStore({
  noun: 'site',
  store: {
    ...store,
    offlineCreateItem: store.offlineCreateSite,
    offlineDeleteItem: store.offlineDeleteSite,
    offlineListItems: store.offlineListSites,
    offlineLoadItem: store.offlineLoadSite,
    offlineSaveItemMeta: store.offlineSaveSiteMeta,
    recordToItem: store.recordToSite,
  },
  kit,
  nextLocalOpens,
  importsInBulk: false,
  retiresSchemes: true,
  saysNoIntent: false,
  stampsKind: true,
});

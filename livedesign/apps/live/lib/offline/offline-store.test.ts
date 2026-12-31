import { describeOfflineStore } from '@liveworkspace/editor-suites/offline-store-suite';
import { nextLocalOpens } from './offline-opens';
import * as store from './offline-store';
import * as kit from './offline-test-utils';

describeOfflineStore({
  noun: 'design',
  store: {
    ...store,
    offlineCreateItem: store.offlineCreateDesign,
    offlineDeleteItem: store.offlineDeleteDesign,
    offlineListItems: store.offlineListDesigns,
    offlineLoadItem: store.offlineLoadDesign,
    offlineSaveItemMeta: store.offlineSaveDesignMeta,
    recordToItem: store.recordToDesign,
  },
  kit,
  nextLocalOpens,
  importsInBulk: false,
  retiresSchemes: true,
  saysNoIntent: false,
  stampsKind: true,
});

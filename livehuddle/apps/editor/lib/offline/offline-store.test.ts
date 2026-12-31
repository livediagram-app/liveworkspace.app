import { describeOfflineStore } from '@liveworkspace/editor-suites/offline-store-suite';
import { describe, expect, it } from 'vitest';
import type { Tab } from '@livehuddle/document';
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
  importsInBulk: true,
  retiresSchemes: true,
  saysNoIntent: true,
  stampsKind: true,
});

const { upsertTab } = store;
const { testRecord } = kit;

describe('upsertTab: a tab kind from elsewhere', () => {
  it('stamps the ordinary kind over one this product does not have', () => {
    const foreign = { id: 't', name: 'T', elements: [], kind: 'event-storming' } as unknown as Tab;
    expect(upsertTab(testRecord({ tabs: [] }), foreign, 2).tabs[0]!.kind).toBe('diagram');
  });
});

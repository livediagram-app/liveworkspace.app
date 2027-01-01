import { describeOfflineStore } from '@liveworkspace/editor-suites/offline-store-suite';
import { describe, expect, it } from 'vitest';
import type { Tab } from '@livediagram/document';
import type { OfflineDocumentRecord } from './offline-store';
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

describe('upsertTab: a workshop board', () => {
  const rec = (): OfflineDocumentRecord =>
    ({
      id: 'off:1',
      name: 'D',
      folderId: null,
      createdAt: 1,
      savedAt: 1,
      tabs: [],
    }) satisfies OfflineDocumentRecord;
  const tab = (over: Partial<Tab> = {}): Tab => ({ id: 't', name: 'T', elements: [], ...over });

  it('keeps a workshop board a workshop board', () => {
    expect(upsertTab(rec(), tab({ kind: 'event-storming' }), 2).tabs[0]!.kind).toBe(
      'event-storming',
    );
    const legacy = tab({ layers: [{ id: 'layer:es:board', name: 'Event Storming' }] });
    expect(upsertTab(rec(), legacy, 2).tabs[0]!.kind).toBe('event-storming');
  });
});

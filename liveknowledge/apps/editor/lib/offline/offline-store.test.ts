import { describeOfflineStore } from '@liveworkspace/editor-suites/offline-store-suite';
import { describe, expect, it } from 'vitest';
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

const { applyMeta, recordToDocument, tabToSummary } = store;
const { testRecord, testTab } = kit;

describe('a page’s own fields offline', () => {
  it("tabToSummary carries a subpage's parent, so the tree keeps its shape before the page's body loads", () => {
    expect(tabToSummary(testTab('t2', { parent: 't1' }), 'd1', 1, 5)).toMatchObject({
      id: 't2',
      parent: 't1',
    });
    expect(Object.hasOwn(tabToSummary(testTab('t1'), 'd1', 0, 5), 'parent')).toBe(false);
    const d = recordToDocument(
      testRecord({ tabs: [testTab('t1'), testTab('t2', { parent: 't1' })] }),
    );
    expect(d.tabs.map((t) => t.parent)).toEqual([undefined, 't1']);
  });

  it('tabToSummary carries a page’s icon and verified state, so the tree shows them before its body loads', () => {
    const knowledge = { verifiedAt: 1 };
    expect(
      tabToSummary(testTab('t1', { icon: { iconId: 'rocket' }, knowledge }), 'd1', 0, 5),
    ).toMatchObject({
      icon: { iconId: 'rocket' },
      knowledge,
    });
    const bare = tabToSummary(testTab('t1'), 'd1', 0, 5);
    expect(Object.hasOwn(bare, 'icon') || Object.hasOwn(bare, 'knowledge')).toBe(false);
  });

  it("applyMeta keeps the labels when the Review Period changes, and tabToSummary carries a page's labels", () => {
    const labels = [{ id: 'lbl_a', name: 'A', colour: 'blue' }];
    const withLabels = applyMeta(
      testRecord(),
      { knowledgeSettings: { reviewEvery: 30, labels } },
      200,
    );
    const out = applyMeta(withLabels, { knowledgeSettings: { reviewEvery: 'never' } }, 300);
    expect(out.knowledgeSettings).toEqual({ reviewEvery: 'never', labels });
    expect(tabToSummary(testTab('t1', { labels: ['lbl_a'] }), 'd1', 0, 5).labels).toEqual([
      'lbl_a',
    ]);
    expect(Object.hasOwn(tabToSummary(testTab('t1'), 'd1', 0, 5), 'labels')).toBe(false);
  });
});

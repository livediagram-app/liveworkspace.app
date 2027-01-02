// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest';
import { DEFAULT_KNOWLEDGE_STYLE } from '@liveknowledge/document';
import type { OfflineBackend } from './offline-store';
import { testRecord, testTab } from './offline-test-utils';

// docs/specs/006-document/offline-mode.md "The last edits as the page goes": the rules are the shared store's own tests;
// here, that this editor's records take them. A closing page's database never answers it.
let disk: Awaited<ReturnType<OfflineBackend['get']>> & object;

beforeEach(() => {
  disk = testRecord();
  localStorage.clear();
});

const page = async (closing: boolean) => {
  vi.resetModules();
  const store = await import('./offline-store');
  const never = () => new Promise<never>(() => {});
  store.__setOfflineBackend({
    get: async () => structuredClone(disk),
    all: async () => [structuredClone(disk)],
    has: async () => true,
    put: never,
    delete: never,
    update: async (_id, change) => {
      if (closing) return never();
      const next = change(structuredClone(disk));
      if (next && next !== 'delete') disk = next;
    },
  } satisfies OfflineBackend);
  return store;
};
const kept = () => Object.keys(localStorage).filter((k) => k.includes(':unsaved:'));

it('puts the edits of a closing page into the document at its next open', async () => {
  const closing = await page(true);
  await closing.offlineLoadDocument('d1');
  await closing.offlineLoadTab('d1', 't1');
  closing.offlineFlushDocument(
    'd1',
    {
      tabs: [testTab('t1', { name: 'Renamed' })],
      meta: {
        name: 'New name',
        presentation: 'deck',
        tabs: [{ id: 't2' }, { id: 't1', parent: 't2' } as { id: string }],
      },
    },
    500,
  );
  const next = await page(false);
  expect((await next.offlineLoadTab('d1', 't1'))?.name).toBe('Renamed');
  expect(disk).toMatchObject({ name: 'New name', presentation: 'deck', savedAt: 500 });
  expect(disk.tabs.map((t) => [t.id, (t as { parent?: unknown }).parent])).toEqual([
    ['t2', undefined],
    ['t1', 't2'],
  ]);
  expect(kept()).toEqual([]);
}, 30_000);

it('puts a style and a setting chosen as the page goes into the knowledgebase', async () => {
  const closing = await page(true);
  const { tellOfLeaving } = await import('@liveworkspace/workbench/lib/offline/leaving');
  await closing.offlineLoadDocument('d1');
  const style = { ...DEFAULT_KNOWLEDGE_STYLE, textSize: 'large' } as const;
  const label = { id: 'l1', name: 'Policy', colour: 'blue' };
  void closing.offlineSaveKnowledgeStyle('d1', style, 500);
  void closing.offlineSaveDocumentMeta('d1', { knowledgeSettings: { reviewEvery: 30 } }, 600);
  void closing.offlineSaveDocumentMeta('d1', { knowledgeSettings: { labels: [label] } }, 700);
  tellOfLeaving(() => true)();
  expect(kept()).toHaveLength(1);
  const loaded = await (await page(false)).offlineLoadDocument('d1');
  expect(loaded).toMatchObject({
    knowledgeStyle: style,
    knowledgeSettings: { reviewEvery: 30, labels: [{ id: 'l1', name: 'Policy' }] },
  });
  expect(kept()).toEqual([]);
}, 30_000);

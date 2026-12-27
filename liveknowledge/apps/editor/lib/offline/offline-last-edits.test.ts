// @vitest-environment jsdom
import { expect, it, vi } from 'vitest';
import type { OfflineBackend } from './offline-store';
import { testRecord, testTab } from './offline-test-utils';

// docs/specs/006-document/offline-mode.md "The last edits as the page goes": the rules are the shared store's own tests;
// here, that this editor's records take them. A closing page's database never answers it.
it('puts the edits of a closing page into the document at its next open', async () => {
  let disk = testRecord();
  const page = async (closing: boolean) => {
    vi.resetModules();
    const store = await import('./offline-store');
    const never = () => new Promise<never>(() => {});
    store.__setOfflineBackend({
      get: async () => structuredClone(disk),
      all: async () => [structuredClone(disk)],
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
  expect(Object.keys(localStorage).filter((k) => k.includes(':unsaved:'))).toEqual([]);
}, 30_000);

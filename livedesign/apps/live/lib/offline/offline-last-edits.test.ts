// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest';
import type { DesignComponent } from '@livedesign/design';
import type { OfflineBackend } from './offline-store';
import { testRecord, testTab } from './offline-test-utils';

// docs/specs/006-design/offline-mode.md "The last edits as the page goes": the rules are the shared store's own tests;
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

it('puts the edits of a closing page into the design at its next open', async () => {
  const closing = await page(true);
  await closing.offlineLoadDesign('d1');
  await closing.offlineLoadTab('d1', 't1');
  closing.offlineFlushDesign(
    'd1',
    { tabs: [testTab('t1', { name: 'Renamed' })], meta: { name: 'New name' } },
    500,
  );
  const next = await page(false);
  expect((await next.offlineLoadTab('d1', 't1'))?.name).toBe('Renamed');
  expect(disk).toMatchObject({ name: 'New name', savedAt: 500 });
  expect(kept()).toEqual([]);
}, 30_000);

it('puts a component made as the page goes into the design, over none another window changed', async () => {
  const main = (id: string, name: string) =>
    ({ id, name, width: 1, height: 1, elements: [], updatedAt: 1 }) as DesignComponent;
  disk.components = [main('c1', 'Header'), main('c2', 'Footer')];
  const closing = await page(true);
  const { tellOfLeaving } = await import('@liveworkspace/workbench/lib/offline/leaving');
  await closing.offlineLoadDesign('d1');
  for (const c of [main('c1', 'Mine'), main('c2', 'Mine'), main('c3', 'New')])
    void closing.offlineSaveComponent('d1', c);
  tellOfLeaving(() => true)();
  expect(kept()).toHaveLength(1);
  disk.components = [main('c1', 'Header'), main('c2', 'Theirs')];
  // Read by the library's own load, which asks for nothing else of the record.
  const names = (await (await page(false)).offlineLoadComponents('d1')).map((c) => c.name);
  expect(names.sort()).toEqual(['Mine', 'New', 'Theirs']);
  expect(kept()).toEqual([]);
}, 30_000);

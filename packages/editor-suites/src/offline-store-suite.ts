import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Bound, TestTab } from './bindings';

type StoredRecord = {
  name: string;
  savedAt: number;
  tabs: { id: string; name: string; folder?: string; kind?: string }[];
  opens?: unknown;
};
type StoredItem = { name: string; tabs: object[] };
type Backend = { get: (id: string) => Promise<StoredRecord | undefined> };
type Made = { id: string; name: string; tabs?: TestTab[] };

export type OfflineStoreBindings = {
  noun: string;
  /** The product's Offline Mode store, its item's calls under neutral names (`offlineCreateItem`). */
  store: {
    __setOfflineBackend: Bound<[backend: object | null], void>;
    applyMeta: Bound<[record: object, meta: object, now: number], StoredRecord>;
    isOfflineId: (id: string) => Promise<boolean>;
    isOfflineIdSync: (id: string) => boolean;
    offlineCreateItem: Bound<[item: Made, now?: number, opts?: object], Promise<unknown>>;
    offlineDeleteIfUnchanged: Bound<
      [id: string, unchanged: (record: StoredRecord) => boolean],
      Promise<object>
    >;
    offlineGetRecord: (id: string) => Promise<object | null>;
    offlinePutRecord: Bound<[record: object], Promise<unknown>>;
    offlineDeleteItem: (id: string) => Promise<unknown>;
    offlineDeleteTab: Bound<[id: string, tabId: string, now?: number], Promise<unknown>>;
    offlineIdCount: () => Promise<number>;
    offlineListItems: () => Promise<{ id: string }[]>;
    offlineLoadItem: (id: string) => Promise<StoredItem | null>;
    offlineLoadTab: (id: string, tabId: string) => Promise<{ name: string } | null>;
    offlineSaveItemMeta: Bound<[id: string, meta: object, now?: number], Promise<unknown>>;
    offlineSaveTab: Bound<[id: string, tab: TestTab, now?: number], Promise<unknown>>;
    OFFLINE_OWNER_ID: string;
    recordToItem: Bound<[record: object], StoredItem>;
    removeTab: Bound<[record: object, tabId: string, now: number], StoredRecord>;
    tabToSummary: Bound<[tab: TestTab, id: string, index: number, now: number], object>;
    upsertTab: Bound<[record: object, tab: TestTab, now: number], StoredRecord>;
  };
  kit: {
    memBackend: () => Backend;
    testRecord: Bound<[over?: object], object>;
    testTab: Bound<[id: string, over?: object], TestTab>;
  };
  nextLocalOpens: (opens: undefined, now: number) => unknown;
  /** Whether a bulk import makes items without counting a use. */
  importsInBulk: boolean;
  /** Whether a tab saved against a retired colour scheme moves to the brand's on load. */
  retiresSchemes: boolean;
  /** Whether a listed item says it records no creation intent. */
  saysNoIntent: boolean;
  /** Whether a tab is stamped with the ordinary kind on the way in. */
  stampsKind: boolean;
};

/** A product's Offline Mode store over a stand-in backend. */
export function describeOfflineStore({
  noun,
  store,
  kit: { memBackend, testRecord: rec, testTab: tab },
  nextLocalOpens,
  importsInBulk,
  retiresSchemes,
  saysNoIntent,
  stampsKind,
}: OfflineStoreBindings): void {
  const {
    __setOfflineBackend,
    applyMeta,
    isOfflineId,
    isOfflineIdSync,
    offlineCreateItem,
    offlineDeleteIfUnchanged,
    offlineGetRecord,
    offlinePutRecord,
    offlineDeleteItem,
    offlineDeleteTab,
    offlineIdCount,
    offlineListItems,
    offlineLoadItem,
    offlineLoadTab,
    offlineSaveItemMeta,
    offlineSaveTab,
    OFFLINE_OWNER_ID,
    recordToItem,
    removeTab,
    tabToSummary,
    upsertTab,
  } = store;

  afterEach(() => __setOfflineBackend(null));

  describe('offline transforms', () => {
    it('projects a record into a valid, unshared item', () => {
      const d = recordToItem(rec({ tabs: [tab('t1', { folder: 'A' })] }));
      expect(d).toMatchObject({
        id: 'd1',
        ownerId: OFFLINE_OWNER_ID,
        shareable: false,
        shareCode: null,
        teamId: null,
        source: null,
      });
      expect(d.tabs).toEqual([
        { id: 't1', [`${noun}Id`]: 'd1', name: 't1', orderIndex: 0, updatedAt: 100, folder: 'A' },
      ]);
    });

    it('tabToSummary omits folder when absent', () => {
      expect(tabToSummary(tab('t1'), 'd1', 2, 5)).toEqual({
        id: 't1',
        [`${noun}Id`]: 'd1',
        name: 't1',
        orderIndex: 2,
        updatedAt: 5,
      });
    });

    it('applyMeta renames and reorders tabs by id + refreshes folder', () => {
      const out = applyMeta(
        rec(),
        { name: 'New', tabs: [{ id: 't2', folder: 'F' }, { id: 't1' }] },
        200,
      );
      expect(out.name).toBe('New');
      expect(out.savedAt).toBe(200);
      expect(out.tabs.map((t) => t.id)).toEqual(['t2', 't1']);
      expect(out.tabs[0]!.folder).toBe('F');
    });

    it('upsertTab appends a new tab and replaces an existing one', () => {
      const appended = upsertTab(rec(), tab('t3'), 200);
      expect(appended.tabs.map((t) => t.id)).toEqual(['t1', 't2', 't3']);
      const replaced = upsertTab(rec(), tab('t1', { name: 'renamed' }), 200);
      expect(replaced.tabs[0]!.name).toBe('renamed');
      expect(replaced.tabs).toHaveLength(2);
    });

    it('removeTab drops the tab', () => {
      expect(removeTab(rec(), 't1', 200).tabs.map((t) => t.id)).toEqual(['t2']);
    });
  });

  describe('offline store ops (in-memory backend)', () => {
    it('create → load → list → isOfflineId → delete round-trip', async () => {
      __setOfflineBackend(memBackend());
      await offlineCreateItem({ id: 'd1', name: 'Doc', tabs: [tab('t1')] }, 100);

      expect(await isOfflineId('d1')).toBe(true);
      expect(await isOfflineId('other')).toBe(false);
      expect((await offlineLoadItem('d1'))?.name).toBe('Doc');
      expect((await offlineListItems()).map((s) => s.id)).toEqual(['d1']);

      await offlineDeleteItem('d1');
      expect(await isOfflineId('d1')).toBe(false);
      expect(await offlineLoadItem('d1')).toBeNull();
    });

    it('starts the record of uses with its making (docs/specs/013-workspace/explorer-home.md)', async () => {
      const backend = memBackend();
      __setOfflineBackend(backend);
      const now = Date.UTC(2026, 9, 3, 18);
      await offlineCreateItem({ id: 'd1', name: 'Doc' }, now);
      expect((await backend.get('d1'))?.opens).toEqual(nextLocalOpens(undefined, now));
      expect((await backend.get('d1'))?.opens).toEqual({ days: ['2026-10-03'], lastOpenedAt: now });
    });

    if (importsInBulk)
      it('starts no record for a making that is no use (a bulk import)', async () => {
        const backend = memBackend();
        __setOfflineBackend(backend);
        await offlineCreateItem({ id: 'd1', name: 'Doc' }, 100, { markUsed: false });
        expect((await backend.get('d1'))?.opens).toBeUndefined();
      });

    if (retiresSchemes)
      it('migrates a tab saved against a retired scheme on load (docs/specs/011-theme/retired-schemes.md)', async () => {
        vi.spyOn(console, 'info').mockImplementation(() => {});
        __setOfflineBackend(memBackend());
        const charcoal = tab('t1', {
          theme: 'charcoal',
          backgroundColor: '#2b2b33',
          patternColor: '#636373',
        });
        await offlineCreateItem({ id: 'd1', name: 'Doc', tabs: [charcoal] }, 100);
        expect(await offlineLoadTab('d1', 't1')).toMatchObject({
          theme: 'brand',
          backgroundColor: '#0d121a',
        });
      });

    it('saves + loads + deletes individual tabs', async () => {
      __setOfflineBackend(memBackend());
      await offlineCreateItem({ id: 'd1', name: 'Doc', tabs: [] }, 100);

      await offlineSaveTab('d1', tab('t1', { name: 'First' }), 150);
      expect((await offlineLoadTab('d1', 't1'))?.name).toBe('First');

      await offlineSaveTab('d1', tab('t1', { name: 'Edited' }), 160);
      expect((await offlineLoadTab('d1', 't1'))?.name).toBe('Edited');

      await offlineDeleteTab('d1', 't1', 170);
      expect(await offlineLoadTab('d1', 't1')).toBeNull();
    });

    if (saysNoIntent)
      it('records no creation intent in the browser', async () => {
        __setOfflineBackend(memBackend());
        await offlineCreateItem({ id: 'd1', name: 'Doc', tabs: [] }, 100);
        // No creation intent is recorded in the browser (docs/specs/013-workspace/default-folders.md).
        expect((await offlineListItems())[0]).toMatchObject({
          folderId: null,
          opensIn: null,
          tabKind: null,
          templateFamily: null,
        });
      });

    it('saveItemMeta renames without touching tabs', async () => {
      __setOfflineBackend(memBackend());
      await offlineCreateItem({ id: 'd1', name: 'Doc', tabs: [tab('t1')] }, 100);
      await offlineSaveItemMeta('d1', { name: 'Renamed' }, 200);
      expect((await offlineLoadItem('d1'))?.name).toBe('Renamed');
    });
  });

  // Both stores must agree on what a tab IS. An offline board that lost its
  // kind would come back from a Sync as an ordinary diagram: the
  // cloud copy would then be wrong too, and nothing could tell.
  if (stampsKind)
    describe('upsertTab: tab kind', () => {
      const blank = { id: 'off:1', name: 'D', folderId: null, createdAt: 1, savedAt: 1, tabs: [] };

      it('stamps the ordinary kind on the way in', () => {
        expect(upsertTab(blank, { id: 't', name: 'T', elements: [] }, 2).tabs[0]!.kind).toBe(
          'diagram',
        );
      });
    });

  describe('offlineDeleteIfUnchanged (Sync, docs/specs/006-document/offline-mode.md)', () => {
    it('removes the record and forgets the id when it still matches', async () => {
      __setOfflineBackend(memBackend());
      await offlinePutRecord(rec({ id: 'd1', savedAt: 5 }));
      const out = await offlineDeleteIfUnchanged('d1', (r) => r.savedAt === 5);
      expect(out).toMatchObject({ outcome: 'deleted', rec: { savedAt: 5 } });
      expect(await offlineGetRecord('d1')).toBeNull();
      expect(isOfflineIdSync('d1')).toBe(false);
    });

    it('keeps a record that changed, answering it as it is now', async () => {
      __setOfflineBackend(memBackend());
      await offlinePutRecord(rec({ id: 'd1', savedAt: 5 }));
      await offlineSaveTab('d1', tab('t9'), 6);
      const out = await offlineDeleteIfUnchanged('d1', (r) => r.savedAt === 5);
      expect(out).toMatchObject({ outcome: 'changed', rec: { savedAt: 6 } });
      expect(await offlineGetRecord('d1')).not.toBeNull();
      expect(isOfflineIdSync('d1')).toBe(true);
    });

    it('answers missing for a record already gone', async () => {
      __setOfflineBackend(memBackend());
      expect(await offlineDeleteIfUnchanged('gone', () => true)).toEqual({ outcome: 'missing' });
    });
  });

  // A cheap gate for a caller that would otherwise read every record: a count off the cached index, never a full read.
  describe('offlineIdCount', () => {
    it('counts the items this browser holds', async () => {
      __setOfflineBackend(memBackend());
      expect(await offlineIdCount()).toBe(0);
      await offlineCreateItem({ id: 'a', name: 'A' }, 1);
      await offlineCreateItem({ id: 'b', name: 'B' }, 2);
      expect(await offlineIdCount()).toBe(2);
    });
  });
}

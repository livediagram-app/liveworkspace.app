import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Bound } from './bindings';

type Loaded = { name: string } | null;

export type OfflineFromBeforeBindings = {
  /** The database as the editor wrote it before its offline code was shared, spelled out: never read from the code. */
  db: { name: string; version: number; store: string; otherStores: string[] };
  /** An element of a kind the editor still holds, on the tab that was edited. */
  element: { id: string; type: string; [field: string]: unknown };
  /** How that editor fingerprinted the edited tab, now and as it was stored, and whether it kept the tab's kind. */
  unsavedTab: { is: string; over: string; keepsKind: boolean };
  /** A fresh copy of the editor's store, as a page opened today has. */
  openStore: () => Promise<{
    loadItem: (id: string) => Promise<Loaded>;
    loadTab: Bound<
      [id: string, tabId: string],
      Promise<{ name: string; elements: unknown[] } | null>
    >;
    recordOpen: (id: string, now: number) => Promise<void>;
    getRecord: (
      id: string,
    ) => Promise<{ name: string; tabs: { name: string }[]; opens?: unknown } | null>;
  }>;
};

/** Work an older version of the editor left in this browser (docs/specs/006-document/offline-mode.md "Where offline
 *  documents live" and "The last edits as the page goes"), spelled out byte for byte and read by today's code. The
 *  caller runs in jsdom and loads `fake-indexeddb/auto` first. */
export function describeOfflineFromBefore({
  db,
  element: KEPT,
  unsavedTab,
  openStore,
}: OfflineFromBeforeBindings): void {
  const RECORD = {
    id: 'd1',
    name: 'Doc',
    folderId: null,
    createdAt: 100,
    savedAt: 100,
    tabs: [
      { id: 't1', name: 't1', elements: [KEPT] },
      { id: 't2', name: 't2', elements: [] },
    ],
  };
  const UNSAVED_KEY = `${db.name}:unsaved:d1:500-m1x3fg`;
  const { keepsKind, is, over } = unsavedTab;
  const unsaved = {
    v: 1,
    at: 500,
    seen: [100],
    tabs: [
      {
        id: 't1',
        is,
        over: [over],
        keys: ['id', 'name', 'elements', ...(keepsKind ? ['kind'] : [])],
        set: { name: 'Renamed', ...(keepsKind ? { kind: 'diagram' } : {}) },
        elements: [KEPT.id],
      },
    ],
    gone: [],
    name: { to: 'New name', over: ['Doc'] },
  };

  const seed = (record: object) =>
    new Promise<void>((resolve, reject) => {
      const gone = indexedDB.deleteDatabase(db.name);
      gone.onerror = () => reject(gone.error ?? new Error('seed failed'));
      gone.onsuccess = () => {
        const req = indexedDB.open(db.name, db.version);
        req.onupgradeneeded = () => {
          for (const store of [db.store, ...db.otherStores])
            req.result.createObjectStore(store, { keyPath: 'id' });
        };
        req.onerror = () => reject(req.error ?? new Error('seed failed'));
        req.onsuccess = () => {
          const tx = req.result.transaction(db.store, 'readwrite');
          tx.objectStore(db.store).put(record);
          tx.onerror = () => reject(tx.error ?? new Error('seed failed'));
          tx.oncomplete = () => {
            req.result.close();
            resolve();
          };
        };
      };
    });

  describe('offline work an older version left in this browser', () => {
    beforeEach(() => {
      localStorage.clear();
      vi.resetModules();
    });

    it('opens an item from the database it wrote', async () => {
      await seed(RECORD);
      const store = await openStore();
      expect((await store.loadItem('d1'))?.name).toBe('Doc');
      const tab = await store.loadTab('d1', 't1');
      expect(tab?.name).toBe('t1');
      expect(tab?.elements).toEqual([KEPT]);
      expect(await store.getRecord('d1')).toMatchObject(RECORD);
    });

    it('puts back the last edits it kept as its page went, then lets the kept copy go', async () => {
      await seed(RECORD);
      localStorage.setItem(UNSAVED_KEY, JSON.stringify(unsaved));
      const store = await openStore();
      expect((await store.loadItem('d1'))?.name).toBe('New name');
      const tab = await store.loadTab('d1', 't1');
      expect(tab?.name).toBe('Renamed');
      expect(tab?.elements).toEqual([KEPT]);
      const stored = await store.getRecord('d1');
      expect(stored?.name).toBe('New name');
      expect(stored?.tabs.map((t) => t.name)).toEqual(['Renamed', 't2']);
      expect(localStorage.getItem(UNSAVED_KEY)).toBeNull();
    });

    it('counts an open on a record that kept its opens the earlier way', async () => {
      const day = Date.UTC(2026, 8, 30, 10);
      await seed({
        ...RECORD,
        opens: { openDays: 2, lastOpenDay: '2026-09-29', lastOpenedAt: 5, frecencyKey: 1 },
      });
      const store = await openStore();
      await store.recordOpen('d1', day);
      expect((await store.getRecord('d1'))?.opens).toEqual({
        days: ['2026-09-30', '2026-09-29'],
        lastOpenedAt: day,
      });
    });
  });
}

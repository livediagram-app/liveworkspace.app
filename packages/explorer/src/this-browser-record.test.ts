// The Explorer page's in-place Delete of an item kept only in this browser (liveworkspace/docs/specs/004-index/
// one-explorer.md "Take Offline, Sync and Delete"): the record leaves the app's offline store, the open editor tabs are
// told, and the item leaves Offline's list and the Inbox; where the store isn't there, nothing is made.
import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it, vi } from 'vitest';
import { APP_ITEMS } from '@liveworkspace/sites';
import { readThisBrowser, writeThisBrowser } from './this-browser';
import { readInboxSnapshot, writeInboxSnapshot } from './this-browser-inbox';
import { keepThisBrowserPress, thisBrowserPresses } from './this-browser-pressed';
import {
  finishThisBrowserPresses,
  removeThisBrowserRecord,
  renameThisBrowserRecord,
} from './this-browser-record';

const { db: DB, store: STORE } = APP_ITEMS.livedocuments.offlineStore;

async function seed(idb: IDBFactory, ids: string[], version = 2, store = STORE): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const req = idb.open(DB, version);
    req.onupgradeneeded = () => req.result.createObjectStore(store, { keyPath: 'id' });
    req.onerror = () => reject(req.error ?? new Error('the database did not open'));
    req.onsuccess = () => {
      const tx = req.result.transaction(store, 'readwrite');
      for (const id of ids) tx.objectStore(store).put({ id, name: id });
      tx.oncomplete = () => {
        req.result.close();
        resolve();
      };
    };
  });
}

async function keys(idb: IDBFactory): Promise<string[]> {
  return new Promise((resolve) => {
    const req = idb.open(DB);
    req.onsuccess = () => {
      const all = req.result.transaction(STORE).objectStore(STORE).getAllKeys();
      all.onsuccess = () => {
        req.result.close();
        resolve((all.result as string[]).sort());
      };
    };
  });
}

async function record(idb: IDBFactory, id: string): Promise<Record<string, unknown> | undefined> {
  return new Promise((resolve) => {
    const req = idb.open(DB);
    req.onsuccess = () => {
      const get = req.result.transaction(STORE).objectStore(STORE).get(id);
      get.onsuccess = () => {
        req.result.close();
        resolve(get.result as Record<string, unknown> | undefined);
      };
    };
  });
}

const item = (id: string) => ({
  id,
  title: id,
  createdAt: 1,
  updatedAt: 1,
  lastOpenedAt: 1,
  trashedAt: null,
});

describe('removeThisBrowserRecord', () => {
  it('deletes the one record, tells the editor tabs, and drops it from the list and the Inbox', async () => {
    const idb = new IDBFactory();
    await seed(idb, ['a', 'b']);
    writeThisBrowser('livedocuments', [item('a'), item('b')]);
    const row = { itemId: 'a', actionId: 'x' } as never;
    const other = { itemId: 'b', actionId: 'y' } as never;
    writeInboxSnapshot('livedocuments', ['me'], { actions: [row, other], threads: [] });
    const tell = vi.fn();

    await expect(
      removeThisBrowserRecord('livedocuments', 'a', { indexedDB: idb, tell }),
    ).resolves.toBe('removed');
    expect(await keys(idb)).toEqual(['b']);
    expect(tell).toHaveBeenCalledWith(DB, { kind: 'remove', id: 'a' });
    expect(readThisBrowser('livedocuments').map((i) => i.id)).toEqual(['b']);
    expect(readInboxSnapshot('livedocuments')!.rows.actions.map((r) => r.itemId)).toEqual(['b']);
  });

  it("takes with it the last edits a closed editor page left on the item, and no other item's", async () => {
    const idb = new IDBFactory();
    await seed(idb, ['a', 'ab']);
    localStorage.setItem(`${DB}:unsaved:a:5-x`, '{}');
    localStorage.setItem(`${DB}:unsaved:ab:5-x`, '{}');
    await removeThisBrowserRecord('livedocuments', 'a', { indexedDB: idb, tell: vi.fn() });
    expect(localStorage.getItem(`${DB}:unsaved:a:5-x`)).toBeNull();
    expect(localStorage.getItem(`${DB}:unsaved:ab:5-x`)).toBe('{}');
    localStorage.removeItem(`${DB}:unsaved:ab:5-x`);
  });

  it('never makes the database where there is none, and answers unreachable', async () => {
    const idb = new IDBFactory();
    const tell = vi.fn();
    await expect(
      removeThisBrowserRecord('livedocuments', 'a', { indexedDB: idb, tell }),
    ).resolves.toBe('unreachable');
    expect((await idb.databases()).map((d) => d.name)).not.toContain(DB);
    expect(tell).not.toHaveBeenCalled();
  });

  it('answers unreachable where the store is named otherwise (an editor not opened since an upgrade)', async () => {
    const idb = new IDBFactory();
    await seed(idb, ['a'], 1, 'older-name');
    writeThisBrowser('livedocuments', [item('a')]);
    await expect(removeThisBrowserRecord('livedocuments', 'a', { indexedDB: idb })).resolves.toBe(
      'unreachable',
    );
    expect(readThisBrowser('livedocuments').map((i) => i.id)).toEqual(['a']);
  });

  it('answers unreachable without IndexedDB, or when it never answers', async () => {
    await expect(
      removeThisBrowserRecord('livedocuments', 'a', { indexedDB: undefined }),
    ).resolves.toBe('unreachable');
    const silent = { open: () => ({}) } as unknown as IDBFactory;
    await expect(
      removeThisBrowserRecord('livedocuments', 'a', { indexedDB: silent, timeoutMs: 10 }),
    ).resolves.toBe('unreachable');
  });

  it('renames: writes the name into the record and the list, keeping the archive mark', async () => {
    const idb = new IDBFactory();
    await seed(idb, ['a', 'b']);
    writeThisBrowser('livedocuments', [{ ...item('a'), archivedAt: 9 }, item('b')]);
    await expect(
      renameThisBrowserRecord('livedocuments', 'a', 'Put away', { indexedDB: idb, now: () => 50 }),
    ).resolves.toBe('renamed');
    expect(await record(idb, 'a')).toEqual({ id: 'a', name: 'Put away', savedAt: 50 });
    expect(await record(idb, 'b')).toEqual({ id: 'b', name: 'b' });
    expect(readThisBrowser('livedocuments').find((i) => i.id === 'a')).toMatchObject({
      title: 'Put away',
      updatedAt: 50,
      archivedAt: 9,
    });
  });

  it('renames: missing for a record that isn’t there, unreachable without the store', async () => {
    const idb = new IDBFactory();
    await expect(
      renameThisBrowserRecord('livedocuments', 'a', 'New', { indexedDB: idb }),
    ).resolves.toBe('unreachable');
    expect((await idb.databases()).map((d) => d.name)).not.toContain(DB);
    await seed(idb, ['b']);
    writeThisBrowser('livedocuments', [item('a')]);
    await expect(
      renameThisBrowserRecord('livedocuments', 'a', 'New', { indexedDB: idb }),
    ).resolves.toBe('missing');
    expect(readThisBrowser('livedocuments')[0]!.title).toBe('a');
  });

  it('has a store named for every app', () => {
    for (const app of Object.keys(APP_ITEMS) as (keyof typeof APP_ITEMS)[]) {
      expect(APP_ITEMS[app].offlineStore.db).toBe(`${app}-offline`);
      expect(APP_ITEMS[app].offlineStore.store).toMatch(/^[a-z]+$/);
    }
  });
});

// one-explorer.md "Take Offline, Sync and Delete": a page closed before its write landed.
describe('a press the page closed on', () => {
  const press = async (over: Record<string, unknown> = {}) => {
    localStorage.clear();
    const idb = new IDBFactory();
    await seed(idb, ['a', 'b']);
    if (Object.keys(over).length) await put(idb, { ...(await record(idb, 'a')), ...over });
    writeThisBrowser('livedocuments', [item('a'), item('b')]);
    return idb;
  };
  const put = (idb: IDBFactory, rec: Record<string, unknown>) =>
    new Promise<void>((resolve) => {
      const req = idb.open(DB);
      req.onsuccess = () => {
        const tx = req.result.transaction(STORE, 'readwrite');
        tx.objectStore(STORE).put(rec);
        tx.oncomplete = () => {
          req.result.close();
          resolve();
        };
      };
    });
  // A database that never answers: the page goes before its write lands.
  const closing = { open: () => ({}) } as unknown as IDBFactory;

  it('is a delete finished by the next listing, and told as any', async () => {
    const idb = await press({ savedAt: 5 });
    void removeThisBrowserRecord('livedocuments', 'a', { indexedDB: closing, tell: vi.fn() });
    expect(thisBrowserPresses(DB)).toHaveLength(1);
    const tell = vi.fn();
    await finishThisBrowserPresses('livedocuments', { indexedDB: idb, tell });
    expect(await keys(idb)).toEqual(['b']);
    expect(readThisBrowser('livedocuments').map((i) => i.id)).toEqual(['b']);
    expect(tell).toHaveBeenCalledWith(DB, { kind: 'remove', id: 'a' });
    expect(thisBrowserPresses(DB)).toEqual([]);
  });

  it('is a rename finished by the next listing', async () => {
    const idb = await press();
    void renameThisBrowserRecord('livedocuments', 'a', 'New', { indexedDB: closing });
    await finishThisBrowserPresses('livedocuments', { indexedDB: idb });
    expect((await record(idb, 'a'))?.name).toBe('New');
    expect(readThisBrowser('livedocuments').find((i) => i.id === 'a')?.title).toBe('New');
    expect(thisBrowserPresses(DB)).toEqual([]);
  });

  it('renames an item edited since without moving its times back', async () => {
    const idb = await press({ savedAt: 9 });
    writeThisBrowser('livedocuments', [{ ...item('a'), updatedAt: 9 }, item('b')]);
    keepThisBrowserPress(DB, 'a', { name: 'New', from: 'a', at: 8 });
    await finishThisBrowserPresses('livedocuments', { indexedDB: idb });
    expect(await record(idb, 'a')).toMatchObject({ name: 'New', savedAt: 9 });
    const listed = readThisBrowser('livedocuments').find((i) => i.id === 'a');
    expect(listed).toMatchObject({ title: 'New', updatedAt: 9 });
  });

  it('never goes over a record saved, or a name given, since', async () => {
    const idb = await press({ savedAt: 9 });
    keepThisBrowserPress(DB, 'a', { gone: true, at: 8 });
    await finishThisBrowserPresses('livedocuments', { indexedDB: idb });
    expect(await keys(idb)).toEqual(['a', 'b']);
    keepThisBrowserPress(DB, 'a', { name: 'New', from: 'older', at: 8 });
    await finishThisBrowserPresses('livedocuments', { indexedDB: idb });
    expect((await record(idb, 'a'))?.name).toBe('a');
    expect(thisBrowserPresses(DB)).toEqual([]);
  });

  it('is dropped as its write lands, and waits where the store can’t be reached', async () => {
    const idb = await press();
    await removeThisBrowserRecord('livedocuments', 'b', { indexedDB: idb, tell: vi.fn() });
    expect(thisBrowserPresses(DB)).toEqual([]);
    keepThisBrowserPress(DB, 'a', { gone: true, at: 8 });
    await finishThisBrowserPresses('livedocuments', { indexedDB: new IDBFactory() });
    expect(thisBrowserPresses(DB)).toHaveLength(1);
  });

  it('is finished as it stands at its turn, never put back over one pressed since', async () => {
    const idb = await press({ savedAt: 5 });
    for (const id of ['a', 'b'])
      keepThisBrowserPress(DB, id, { name: `${id} renamed`, from: id, at: 8 });
    const finishing = finishThisBrowserPresses('livedocuments', { indexedDB: idb, tell: vi.fn() });
    // Both are deleted while the first one's write is on its way.
    for (const id of ['a', 'b']) keepThisBrowserPress(DB, id, { gone: true, at: 9 });
    await finishing;
    expect(thisBrowserPresses(DB).map((p) => p.press)).not.toContainEqual(
      expect.objectContaining({ name: expect.anything() }),
    );
    await finishThisBrowserPresses('livedocuments', { indexedDB: idb, tell: vi.fn() });
    expect(await keys(idb)).toEqual([]);
  });

  it('leaves alone what it can’t read', () => {
    localStorage.clear();
    localStorage.setItem(`${DB}:pressed:a`, '{"at":1}');
    localStorage.setItem(`${DB}:pressed:b`, 'x');
    localStorage.setItem('other', 'x');
    expect(thisBrowserPresses(DB)).toEqual([]);
    expect(Object.keys(localStorage)).toEqual(['other']);
  });
});

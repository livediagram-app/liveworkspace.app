// Deleting an item kept only in this browser from the Explorer page on the app's own address
// (liveworkspace/docs/specs/004-index/one-explorer.md "Take Offline, Sync and Delete"), in place: the page shares the
// app's origin, so it can reach the app's offline store, and removing a record needs nothing of what it holds. The
// store's names are the registry's (`offlineStore`), the same the app's editor opens it by. Renaming an archived one
// (one-explorer.md "Archived") writes the record's name the same way, since its editor won't open it.
//
// It never creates or upgrades the database: it opens it at whatever version it is, and where the database or its
// store isn't there (an editor never opened here, or not since an upgrade renamed its store) it answers `unreachable`,
// and the caller hands the Delete over to the editor instead.
import type { App } from '@liveworkspace/index-client';
import { APP_ITEMS } from '@liveworkspace/sites';
import { dropThisBrowserItem, putThisBrowserItem, readThisBrowser } from './this-browser';
import { dropInboxItem } from './this-browser-inbox';
import {
  dropUnsavedEdits,
  keepThisBrowserPress,
  thisBrowserPress,
  thisBrowserPresses,
} from './this-browser-pressed';

export type ThisBrowserRecordRemoval = 'removed' | 'unreachable';

// How long the database may take to open and delete: past it the hand-over takes over.
export const THIS_BROWSER_REMOVE_TIMEOUT_MS = 4000;

type Deps = {
  indexedDB?: IDBFactory | undefined;
  // The app's offline-ids channel, told so its open editor tabs stop routing writes to the item.
  tell?: (channel: string, message: { kind: 'remove'; id: string }) => void;
  timeoutMs?: number;
};

const broadcast = (channel: string, message: { kind: 'remove'; id: string }) => {
  if (typeof BroadcastChannel === 'undefined') return;
  const c = new BroadcastChannel(channel);
  try {
    c.postMessage(message);
  } finally {
    c.close();
  }
};

/** Runs `change` on the app's offline store in one readwrite transaction, at the database's own version (never
 *  making or upgrading it). False where the database or its store isn't there, it failed, or it timed out. */
function inStore(
  app: App,
  idb: IDBFactory | undefined,
  timeoutMs: number,
  change: (store: IDBObjectStore) => void,
): Promise<boolean> {
  const { db: dbName, store } = APP_ITEMS[app].offlineStore;
  if (!idb) return Promise.resolve(false);
  return new Promise<boolean>((resolve) => {
    let settled = false;
    const done = (ok: boolean, db?: IDBDatabase) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      db?.close();
      resolve(ok);
    };
    const timer = setTimeout(() => done(false), timeoutMs);
    let req: IDBOpenDBRequest;
    try {
      // No version: the database as it is. A missing one would be made here, so its making is called off.
      req = idb.open(dbName);
    } catch {
      done(false);
      return;
    }
    req.onupgradeneeded = () => req.transaction?.abort();
    req.onerror = () => done(false);
    req.onblocked = () => done(false);
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => db.close();
      if (!db.objectStoreNames.contains(store)) {
        done(false, db);
        return;
      }
      try {
        const tx = db.transaction(store, 'readwrite');
        change(tx.objectStore(store));
        tx.oncomplete = () => done(true, db);
        tx.onerror = () => done(false, db);
        tx.onabort = () => done(false, db);
      } catch {
        done(false, db);
      }
    };
  });
}

/** Deletes one item's record from the app's offline store, for good, then drops it from Offline's list and its
 *  rows from the Inbox snapshot. Never throws: `unreachable` when it couldn't. */
export async function removeThisBrowserRecord(
  app: App,
  id: string,
  {
    indexedDB: idb = globalThis.indexedDB,
    tell = broadcast,
    timeoutMs = THIS_BROWSER_REMOVE_TIMEOUT_MS,
  }: Deps = {},
): Promise<ThisBrowserRecordRemoval> {
  const done = keepThisBrowserPress(APP_ITEMS[app].offlineStore.db, id, {
    gone: true,
    at: Date.now(),
  });
  const deleted = await inStore(app, idb, timeoutMs, (store) => store.delete(id));
  done();
  if (!deleted) return 'unreachable';
  forgetRemoved(app, id, tell);
  return 'removed';
}

/** The record is gone: the open editor tabs hear it, what a closed one left unsaved goes with it, and it leaves
 *  Offline's list and the Inbox snapshot. */
function forgetRemoved(app: App, id: string, tell: NonNullable<Deps['tell']>): void {
  dropUnsavedEdits(APP_ITEMS[app].offlineStore.db, id);
  try {
    tell(APP_ITEMS[app].offlineStore.db, { kind: 'remove', id });
  } catch {
    // An editor tab that misses this finds the record gone on its next read, and never writes it back.
  }
  dropThisBrowserItem(app, id);
  dropInboxItem(app, id);
}

export type ThisBrowserRecordRename = 'renamed' | 'unreachable' | 'missing';

/** Renames one item kept only in this browser that its editor won't open (an archived one): the record's `name` and
 *  `savedAt` in the app's offline store, as the editor's own rename writes them (every app's record has both), then
 *  its row in Offline's list, its archive mark kept. Never throws. */
export async function renameThisBrowserRecord(
  app: App,
  id: string,
  title: string,
  {
    indexedDB: idb = globalThis.indexedDB,
    timeoutMs = THIS_BROWSER_REMOVE_TIMEOUT_MS,
    now = Date.now,
  }: Omit<Deps, 'tell'> & { now?: () => number } = {},
): Promise<ThisBrowserRecordRename> {
  const at = now();
  const item = readThisBrowser(app).find((i) => i.id === id);
  const done = keepThisBrowserPress(APP_ITEMS[app].offlineStore.db, id, {
    name: title,
    from: item?.title ?? '',
    at,
  });
  let found = false;
  const written = await inStore(app, idb, timeoutMs, (store) => {
    const get = store.get(id);
    get.onsuccess = () => {
      const rec = get.result as Record<string, unknown> | undefined;
      if (!rec) return;
      found = true;
      store.put({ ...rec, name: title, savedAt: at });
    };
  });
  done();
  if (!written) return 'unreachable';
  if (!found) return 'missing';
  noteRenamed(app, id, title, at);
  return 'renamed';
}

function noteRenamed(app: App, id: string, title: string, at: number): void {
  const item = readThisBrowser(app).find((i) => i.id === id);
  if (item) putThisBrowserItem(app, { ...item, title, updatedAt: Math.max(item.updatedAt, at) });
}

/** Finishes the deletes and renames a page closed on before they landed: never over a record saved, or a name given,
 *  since. Nothing is asked of IndexedDB when there are none. Never throws. */
export async function finishThisBrowserPresses(
  app: App,
  {
    indexedDB: idb = globalThis.indexedDB,
    tell = broadcast,
    timeoutMs = THIS_BROWSER_REMOVE_TIMEOUT_MS,
  }: Deps = {},
): Promise<void> {
  const { db } = APP_ITEMS[app].offlineStore;
  for (const { id } of thisBrowserPresses(db)) {
    // Read again at its turn: a write before it took a while, and one pressed again since is finished as it is now.
    const press = thisBrowserPress(db, id);
    if (!press) continue;
    const done = keepThisBrowserPress(db, id, press);
    let did = false;
    const written = await inStore(app, idb, timeoutMs, (store) => {
      const get = store.get(id);
      get.onsuccess = () => {
        const rec = get.result as { name?: unknown; savedAt?: unknown } | undefined;
        if ('gone' in press) {
          did = !rec || !(Number(rec.savedAt) > press.at);
          if (rec && did) store.delete(id);
        } else if (rec && rec.name === press.from) {
          did = true;
          // Edited since under its old name: the record's time never moves back.
          store.put({
            ...rec,
            name: press.name,
            savedAt: Math.max(Number(rec.savedAt) || 0, press.at),
          });
        }
      };
    });
    // Not reached: it waits for the next listing.
    if (!written) continue;
    done();
    if (!did) continue;
    if ('gone' in press) forgetRemoved(app, id, tell);
    else noteRenamed(app, id, press.name, press.at);
  }
}

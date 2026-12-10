// Offline previews (liveworkspace/docs/specs/004-index/one-explorer.md "Offline previews"): a picture of each item an
// app keeps only in this browser, drawn by the app's own code from its offline store (only it knows how to draw its
// items), kept here so every Explorer on the app's origin shows it: the editor's panel, and the Explorer page, which is
// liveworkspace's build and can't run the app's renderer. Beside the Offline list (this-browser.ts), but in IndexedDB:
// a drawing is far too big for localStorage, which the list and the Inbox snapshot share.
//
// One database, two stores: `meta` (app, id, the item's `updatedAt` the drawing was made at, when it was kept) read
// whole to trim and to find stale drawings without loading any picture, and `art` (the drawing in light and dark) read
// one at a time. At most PREVIEW_STORE_MAX per app, the least recently kept out; a drawing over PREVIEW_SVG_MAX is never
// kept (its item shows Offline's picture). Every failure (no IndexedDB, private mode, a quota) reads as "none kept":
// a preview is a nicety and never stops a list.
//
// Plain TypeScript, no React: the apps' offline stores import it to write their drawings.

import type { App } from '@liveworkspace/index-client';

/** One item's kept drawing: the item's `updatedAt` it was drawn at, and the SVG in each appearance. */
export type ThisBrowserPreview = { version: number; light: string; dark: string };

/** What an app's renderer answers for one item: its drawing in each appearance, or null when it has none to show. */
export type ThisBrowserDrawing = { light: string; dark: string } | null;

export const PREVIEW_STORE_MAX = 200;
// A drawing's most characters, each appearance: past it the item keeps Offline's picture.
export const PREVIEW_SVG_MAX = 512 * 1024;

const DB_NAME = 'liveworkspace-this-browser-previews';
const DB_VERSION = 1;
const META = 'meta';
const ART = 'art';
// Changes, to the other tabs of this browser; the same tab hears them through PREVIEW_EVENT.
const CHANNEL = 'liveworkspace:this-browser-previews';
const PREVIEW_EVENT = 'liveworkspace:this-browser-preview';

type MetaRow = { key: string; app: App; id: string; version: number; at: number };
type ArtRow = { key: string; light: string; dark: string };

const keyOf = (app: App, id: string) => `${app}:${id}`;

let dbOpen: Promise<IDBDatabase | null> | null = null;

function openDb(): Promise<IDBDatabase | null> {
  if (dbOpen) return dbOpen;
  dbOpen = new Promise<IDBDatabase | null>((resolve) => {
    let req: IDBOpenDBRequest;
    try {
      if (typeof indexedDB === 'undefined') return resolve(null);
      req = indexedDB.open(DB_NAME, DB_VERSION);
    } catch {
      return resolve(null);
    }
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(META)) db.createObjectStore(META, { keyPath: 'key' });
      if (!db.objectStoreNames.contains(ART)) db.createObjectStore(ART, { keyPath: 'key' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(null);
    req.onblocked = () => resolve(null);
  });
  return dbOpen;
}

/** Test seam: forget the open database, so the next call opens it again (a fresh fake-indexeddb). */
export function __resetThisBrowserPreviews(): void {
  void dbOpen?.then((db) => db?.close());
  dbOpen = null;
}

function done<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('preview store request failed'));
  });
}

function committed(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('preview store write failed'));
    tx.onabort = () => reject(tx.error ?? new Error('preview store write aborted'));
  });
}

/** The drawing kept for one item, or null when none is (or the store can't be read). */
export async function readThisBrowserPreview(
  app: App,
  id: string,
): Promise<ThisBrowserPreview | null> {
  try {
    const db = await openDb();
    if (!db) return null;
    const tx = db.transaction([META, ART], 'readonly');
    const key = keyOf(app, id);
    const [meta, art] = await Promise.all([
      done(tx.objectStore(META).get(key) as IDBRequest<MetaRow | undefined>),
      done(tx.objectStore(ART).get(key) as IDBRequest<ArtRow | undefined>),
    ]);
    if (!meta || !art) return null;
    return { version: meta.version, light: art.light, dark: art.dark };
  } catch {
    return null;
  }
}

/** Each kept item's version, by id, for one app: what a backfill compares with its items, no picture read. */
export async function thisBrowserPreviewVersions(app: App): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  try {
    const db = await openDb();
    if (!db) return out;
    const rows = await done(
      db.transaction(META, 'readonly').objectStore(META).getAll() as IDBRequest<MetaRow[]>,
    );
    for (const row of rows) if (row.app === app) out.set(row.id, row.version);
  } catch {
    // None kept, as far as anyone can tell.
  }
  return out;
}

/** Keeps one item's drawing (made at its `version`), trimming the app's oldest past PREVIEW_STORE_MAX. Answers whether
 *  it was kept: never one too big, and never over a newer one. */
export async function putThisBrowserPreview(
  app: App,
  id: string,
  preview: ThisBrowserPreview,
  now: number = Date.now(),
): Promise<boolean> {
  if (preview.light.length > PREVIEW_SVG_MAX || preview.dark.length > PREVIEW_SVG_MAX) return false;
  try {
    const db = await openDb();
    if (!db) return false;
    const key = keyOf(app, id);
    const tx = db.transaction([META, ART], 'readwrite');
    const meta = tx.objectStore(META);
    const all = await done(meta.getAll() as IDBRequest<MetaRow[]>);
    const kept = all.find((row) => row.key === key);
    // A drawing of a newer version, kept meanwhile by another tab, stays.
    if (kept && kept.version > preview.version) {
      tx.abort();
      return false;
    }
    meta.put({ key, app, id, version: preview.version, at: now } satisfies MetaRow);
    tx.objectStore(ART).put({ key, light: preview.light, dark: preview.dark } satisfies ArtRow);
    const mine = all
      .filter((row) => row.app === app && row.key !== key)
      .sort((a, b) => b.at - a.at);
    for (const old of mine.slice(PREVIEW_STORE_MAX - 1)) {
      meta.delete(old.key);
      tx.objectStore(ART).delete(old.key);
    }
    await committed(tx);
    announce(app, id);
    return true;
  } catch {
    return false;
  }
}

/** Drops one item's drawing: the item left this browser (deleted, synced to the account). */
export async function dropThisBrowserPreview(app: App, id: string): Promise<void> {
  try {
    const db = await openDb();
    if (!db) return;
    const tx = db.transaction([META, ART], 'readwrite');
    const key = keyOf(app, id);
    tx.objectStore(META).delete(key);
    tx.objectStore(ART).delete(key);
    await committed(tx);
    announce(app, id);
  } catch {
    // Nothing to drop, or nothing to drop it from.
  }
}

type Change = { app: App; id: string };

let channel: BroadcastChannel | null | undefined;
function previewChannel(): BroadcastChannel | null {
  if (channel !== undefined) return channel;
  channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(CHANNEL);
  return channel;
}

function announce(app: App, id: string): void {
  if (typeof window === 'undefined') return;
  const change: Change = { app, id };
  window.dispatchEvent(new CustomEvent<Change>(PREVIEW_EVENT, { detail: change }));
  try {
    previewChannel()?.postMessage(change);
  } catch {
    // Another tab hears it on its next read.
  }
}

/** Hears every change to one app's kept drawings, this tab's and other tabs': `onChange` gets the item's id. */
export function subscribeThisBrowserPreviews(app: App, onChange: (id: string) => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const hear = (change: Change | undefined) => {
    if (change && change.app === app && typeof change.id === 'string') onChange(change.id);
  };
  const onEvent = (e: Event) => hear((e as CustomEvent<Change>).detail);
  const onMessage = (e: MessageEvent<Change>) => hear(e.data);
  window.addEventListener(PREVIEW_EVENT, onEvent);
  const ch = previewChannel();
  ch?.addEventListener('message', onMessage);
  return () => {
    window.removeEventListener(PREVIEW_EVENT, onEvent);
    ch?.removeEventListener('message', onMessage);
  };
}

// Offline comes along (liveworkspace/docs/specs/004-index/one-explorer.md "Offline comes along", Work Tracker 2018).
// The Explorer lives on liveworkspace.app, which can't read an app's browser storage, and a guest's new item is kept
// Offline, so a guest who made something and went to the Explorer found nothing there. So the editors' doors to the
// Explorer carry the app's Offline list in the address's fragment (which never leaves the browser), and
// liveworkspace.app keeps a copy of it in its own storage, shown read-only. An open item's door for an Offline item
// goes straight to the app's own Offline view instead, which reads the list itself.
//
// Plain TypeScript, no React: the editors' boot (@liveworkspace/workbench) and the site both import it.

import type { App } from '@liveworkspace/index-client';
import { platformOrigins } from '@liveworkspace/sites';
import { cutText } from '@liveworkspace/model-core/text-cut';
import type { ThisBrowserItem } from './this-browser';

/** The fragment's key: `#lw-offline=<payload>`. */
export const OFFLINE_CARRY_PARAM = 'lw-offline';
/** At most this many live items are carried, newest change first. */
export const OFFLINE_CARRY_MAX = 100;
/** A carried title is cut to this many characters. */
export const OFFLINE_CARRY_TITLE_MAX = 200;
// An id is the app's own (a UUID); anything longer is no id of ours.
const ID_MAX = 200;
const VERSION = 1;

/** What a door carries: the app's live Offline items, as its list held them, and when. */
export type OfflineCarry = {
  app: App;
  at: number;
  // How many live items the app holds (`items` stops at OFFLINE_CARRY_MAX).
  n: number;
  items: ThisBrowserItem[];
};

type Row = [string, string, number, number, number | null, string | null];

const live = (i: ThisBrowserItem) => i.trashedAt === null && !i.archivedAt;

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(text: string): string | null {
  try {
    const binary = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
}

/** The payload for the app's list (its live items only, newest change first, capped). */
export function encodeOfflineCarry(
  app: App,
  items: readonly ThisBrowserItem[],
  at: number = Date.now(),
): string {
  const kept = items.filter(live).sort((a, b) => b.updatedAt - a.updatedAt);
  const rows: Row[] = kept
    .slice(0, OFFLINE_CARRY_MAX)
    .map((i) => [
      i.id,
      cutText(i.title, OFFLINE_CARRY_TITLE_MAX),
      i.createdAt,
      i.updatedAt,
      i.lastOpenedAt,
      i.folderId ?? null,
    ]);
  return toBase64Url(JSON.stringify({ v: VERSION, app, at, n: kept.length, items: rows }));
}

const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const goodId = (v: unknown): v is string =>
  typeof v === 'string' && v.length > 0 && v.length <= ID_MAX;

function rowOf(raw: unknown): ThisBrowserItem | null {
  if (!Array.isArray(raw) || raw.length !== 6) return null;
  const [id, title, createdAt, updatedAt, lastOpenedAt, folderId] = raw as unknown[];
  if (!goodId(id) || typeof title !== 'string' || !finite(createdAt) || !finite(updatedAt))
    return null;
  if (lastOpenedAt !== null && !finite(lastOpenedAt)) return null;
  if (folderId !== null && !goodId(folderId)) return null;
  return {
    id,
    title: cutText(title, OFFLINE_CARRY_TITLE_MAX),
    createdAt,
    updatedAt,
    lastOpenedAt,
    trashedAt: null,
    ...(folderId ? { folderId } : {}),
  };
}

/** The carry a payload holds for `app`, or null: another app's, another version, or anything malformed is refused
 *  whole, never read in part. */
export function decodeOfflineCarry(payload: string, app: App): OfflineCarry | null {
  const text = fromBase64Url(payload);
  if (text === null) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return null;
  }
  const p = parsed as {
    v?: unknown;
    app?: unknown;
    at?: unknown;
    n?: unknown;
    items?: unknown;
  } | null;
  if (!p || p.v !== VERSION || p.app !== app || !finite(p.at) || !finite(p.n)) return null;
  if (!Array.isArray(p.items) || p.items.length > OFFLINE_CARRY_MAX) return null;
  const items: ThisBrowserItem[] = [];
  for (const raw of p.items) {
    const item = rowOf(raw);
    if (!item) return null;
    items.push(item);
  }
  return { app, at: p.at, n: Math.max(p.n, items.length), items };
}

// ---------- The editors' doors ---------------------------------------------------------------------------------------

type Here = { href: string; origin: string };

const OFFLINE_PATH = '/explorer/offline';
const ITEM_PARAM = 'item';
const FROM_PARAM = 'from';

// liveworkspace.app's live and staging origins; locally, any page on this machine (a stack's site has its own port).
const PLATFORM_ORIGINS = new Set([...platformOrigins('production'), ...platformOrigins('staging')]);
const isPlatform = (url: URL) =>
  PLATFORM_ORIGINS.has(url.origin) ||
  (url.protocol === 'http:' && (url.hostname === 'localhost' || url.hostname === '127.0.0.1'));

const isExplorerPath = (path: string) => path === '/explorer' || path.startsWith('/explorer/');
const isOfflinePath = (path: string) =>
  path === OFFLINE_PATH || path.startsWith(`${OFFLINE_PATH}/`);

/** Where a followed link to the Explorer should go from the app's page `here`, given the app's Offline list:
 *  an open item's door for an item kept Offline, to the app's own Offline view (on this address); any other door to
 *  the Explorer (this address's `/explorer…`, which the router sends to liveworkspace.app, or liveworkspace.app's
 *  Explorer opened from this app) with the list in its fragment. Anything else, Offline's own links included, is
 *  returned as given. */
export function explorerDoorHref(
  app: App,
  href: string,
  here: Here,
  list: readonly ThisBrowserItem[],
): string {
  let url: URL;
  try {
    url = new URL(href, here.href);
  } catch {
    return href;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return href;
  const sameOrigin = url.origin === here.origin;
  // The platform's Explorer reached in full from this app (the account menu's, the phone's Apps drawer).
  const fromHere = !sameOrigin && isPlatform(url) && url.searchParams.get(FROM_PARAM) === app;
  if (!isExplorerPath(url.pathname) || (!sameOrigin && !fromHere)) return href;
  if (sameOrigin && isOfflinePath(url.pathname)) return href;
  const id = url.searchParams.get(ITEM_PARAM);
  if (id && list.some((i) => i.id === id && i.trashedAt === null)) {
    return `${here.origin}${OFFLINE_PATH}?${new URLSearchParams({ [ITEM_PARAM]: id })}`;
  }
  const fragment = new URLSearchParams(url.hash.replace(/^#/, ''));
  fragment.set(OFFLINE_CARRY_PARAM, encodeOfflineCarry(app, list));
  url.hash = fragment.toString();
  return url.toString();
}

// ---------- liveworkspace.app's side ---------------------------------------------------------------------------------

/** The payload an address's fragment carries, and the fragment without it (to put back in the address). */
export function takeOfflineCarry(hash: string): { payload: string | null; rest: string } {
  const fragment = new URLSearchParams(hash.replace(/^#/, ''));
  const payload = fragment.get(OFFLINE_CARRY_PARAM);
  if (payload === null) return { payload: null, rest: hash };
  fragment.delete(OFFLINE_CARRY_PARAM);
  const rest = fragment.toString();
  return { payload, rest: rest ? `#${rest}` : '' };
}

export const offlineCopyKey = (app: App) => `liveworkspace:offline-copy:${app}`;
const COPY_EVENT = 'liveworkspace:offline-copy';

function storage(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

/** Keeps a carry as this origin's copy of the app's Offline list, replacing the last whole. False when this browser
 *  would not keep it. */
export function writeOfflineCopy(carry: OfflineCarry, store: Storage | null = storage()): boolean {
  try {
    if (!store) return false;
    if (carry.items.length === 0) store.removeItem(offlineCopyKey(carry.app));
    else
      store.setItem(
        offlineCopyKey(carry.app),
        encodeOfflineCarry(carry.app, carry.items, carry.at),
      );
  } catch {
    return false;
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(COPY_EVENT, { detail: carry.app }));
  }
  return true;
}

/** The copy of the app's Offline list this origin keeps, or null. */
export function readOfflineCopy(app: App, store: Storage | null = storage()): OfflineCarry | null {
  try {
    const raw = store?.getItem(offlineCopyKey(app)) ?? null;
    return raw ? decodeOfflineCarry(raw, app) : null;
  } catch {
    return null;
  }
}

/** Calls `onChange` when the app's copy changes, in this tab or another. */
export function subscribeOfflineCopy(app: App, onChange: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const key = offlineCopyKey(app);
  const onStorage = (e: StorageEvent) => {
    if (e.key === key || e.key === null) onChange();
  };
  const onSameTab = (e: Event) => {
    if ((e as CustomEvent<App>).detail === app) onChange();
  };
  window.addEventListener('storage', onStorage);
  window.addEventListener(COPY_EVENT, onSameTab);
  return () => {
    window.removeEventListener('storage', onStorage);
    window.removeEventListener(COPY_EVENT, onSameTab);
  };
}

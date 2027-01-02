'use client';

// The Explorer's Offline (liveworkspace/docs/specs/010-site/site.md "The Explorer"). On liveworkspace.app, which can't
// read what an app keeps in its own storage, the pointers each app sends (one-explorer.md "Offline on
// liveworkspace.app"): every app's at once, each opening in its app, another browser's shown but not opened, and each
// verb (Sync, Delete, Move, Archive, Bring Back) a visit to the app's action page, which does it on the app's storage and comes
// back.
import { useMemo } from 'react';
import type { ThisBrowserHost } from '@liveworkspace/explorer';
import type { ThisBrowserItem } from '@liveworkspace/explorer/this-browser';
import { offlineActionHref, type OfflineAction } from '@liveworkspace/explorer/offline-action';
import type { App, ListedOfflinePointer } from '@liveworkspace/index-client';
import { appItemHref } from '@/lib/explorer/item-addresses';
import { appOrigin } from '@/lib/explorer/page-app';
import type { OfflinePointers } from '@/lib/explorer/offline-pointers';

const HELP_HREF = '/help/privacy-and-security/offline-mode/';

/** What an item from another of the person's browsers says, in place of its verbs. */
export const OTHER_BROWSER = 'Offline on another browser';

/** One pointer as an Offline item: its last change as its making too, and as when it was archived (the app sends no
 *  more). */
const asItem = (p: ListedOfflinePointer, archived: boolean): ThisBrowserItem => ({
  id: p.id,
  title: p.title,
  createdAt: p.updatedAt,
  updatedAt: p.updatedAt,
  lastOpenedAt: null,
  trashedAt: null,
  // Never 0, which would read as live.
  ...(archived ? { archivedAt: p.updatedAt || 1 } : {}),
});

/** Offline on liveworkspace.app, from the pointers: null once they are read and there are none. `back` is where each action page
 *  returns (the Explorer as it is now); `go` leaves for it. */
export function pointerHost(
  { items, archived, loaded, retry }: OfflinePointers,
  signedIn: boolean,
  back: () => string,
  go: (href: string) => void = (href) => window.location.assign(href),
): ThisBrowserHost | null {
  if (loaded && !retry && items.length === 0 && archived.length === 0) return null;
  const byId = new Map<string, ListedOfflinePointer>();
  const shown: ThisBrowserItem[] = [];
  const add = (put: boolean) => (p: ListedOfflinePointer) => {
    if (byId.has(p.id)) return;
    byId.set(p.id, p);
    shown.push(asItem(p, put));
  };
  items.forEach(add(false));
  archived.forEach(add(true));
  const appOf = (item: ThisBrowserItem): App => byId.get(item.id)!.app;
  const action = (what: OfflineAction) => (item: ThisBrowserItem) =>
    offlineActionHref(appOrigin(appOf(item)), what, item.id, back());
  return {
    items: shown,
    ...(loaded ? {} : { reading: true }),
    ...(retry ? { retry } : {}),
    itemHref: (item) => appItemHref(appOf(item), item.id),
    helpHref: HELP_HREF,
    elsewhere: true,
    appOf,
    unavailable: (item) => (byId.get(item.id)?.here ? null : OTHER_BROWSER),
    // A guest has no account to sync to: Sync is offered signed in, as on the app.
    ...(signedIn ? { syncHref: action('sync') } : {}),
    // Asked first by the Explorer's own dialog, then done on the app's page.
    remove: (item) => go(action('delete')(item)),
    archive: (item) => go(action('archive')(item)),
    move: (item) => go(action('move')(item)),
    bringBack: (item) => go(action('unarchive')(item)),
  };
}

/** Offline in the Explorer: the pointers as its host, back to the page as it is. */
export function useExplorerThisBrowser(
  signedIn: boolean,
  // The pointers the apps sent (lib/explorer/offline-pointers.ts).
  pointers: OfflinePointers,
): ThisBrowserHost | null {
  return useMemo(
    () => pointerHost(pointers, signedIn, () => window.location.href),
    [pointers, signedIn],
  );
}

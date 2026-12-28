'use client';

// The Explorer's Offline (liveworkspace/docs/specs/010-site/site.md "The Explorer"). On liveworkspace.app, which can't
// read what an app keeps in its own storage, the pointers each app sends (one-explorer.md "Offline on
// liveworkspace.app"): every app's at once, each opening in its app, another browser's shown but not opened, and each
// verb (Sync, Delete, Move, Archive) a visit to the app's action page, which does it on the app's storage and comes
// back. Under an app's address (an older router still serving the page there) the app's own list, read here.
import { useMemo } from 'react';
import { useThisBrowserList, type ThisBrowserHost } from '@liveworkspace/explorer';
import type { ThisBrowserItem } from '@liveworkspace/explorer/this-browser';
import { offlineActionHref, type OfflineAction } from '@liveworkspace/explorer/offline-action';
import type { App, ListedOfflinePointer } from '@liveworkspace/index-client';
import { APP_ITEMS, type AppName } from '@liveworkspace/sites';
import {
  offlineCreate,
  offlineHandOver,
  offlineItemMenu,
  offlineRemove,
  offlineSyncHref,
} from '@/lib/explorer/offline-moves';
import { appItemHref } from '@/lib/explorer/host';
import { appOrigin } from '@/lib/explorer/page-app';

const HELP_HREF = '/help/privacy-and-security/offline-mode/';

/** What an item from another of the person's browsers says, in place of its verbs. */
export const OTHER_BROWSER = 'Offline on another browser';

/** One pointer as an Offline item: its last change as its making too (the app sends no more). */
const asItem = (p: ListedOfflinePointer): ThisBrowserItem => ({
  id: p.id,
  title: p.title,
  createdAt: p.updatedAt,
  updatedAt: p.updatedAt,
  lastOpenedAt: null,
  trashedAt: null,
});

/** Offline on liveworkspace.app, from the pointers: null while there are none. `back` is where each action page
 *  returns (the Explorer as it is now); `go` leaves for it. */
export function pointerHost(
  pointers: readonly ListedOfflinePointer[],
  signedIn: boolean,
  back: () => string,
  go: (href: string) => void = (href) => window.location.assign(href),
): ThisBrowserHost | null {
  if (pointers.length === 0) return null;
  const byId = new Map<string, ListedOfflinePointer>();
  for (const p of pointers) if (!byId.has(p.id)) byId.set(p.id, p);
  const appOf = (item: ThisBrowserItem): App => byId.get(item.id)!.app;
  const action = (what: OfflineAction) => (item: ThisBrowserItem) =>
    offlineActionHref(appOrigin(appOf(item)), what, item.id, back());
  return {
    items: [...byId.values()].map(asItem),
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
  };
}

export function useExplorerThisBrowser(
  host: AppName | null,
  signedIn: boolean,
  // On liveworkspace.app: the pointers the apps sent (lib/explorer/offline-pointers.ts).
  pointers: readonly ListedOfflinePointer[],
) {
  // Offline on the app's own address: the app's list, read here and heard as it changes.
  const local = useThisBrowserList(host);
  const syncHref = useMemo(() => offlineSyncHref(host, signedIn), [host, signedIn]);
  const handOverHref = useMemo(() => offlineHandOver(host), [host]);
  const remove = useMemo(() => offlineRemove(host), [host]);
  const create = useMemo(() => offlineCreate(host), [host]);
  const thisBrowser: ThisBrowserHost | null = useMemo(
    () =>
      host
        ? {
            items: local,
            itemHref: (item) => `${APP_ITEMS[host].itemPath}${encodeURIComponent(item.id)}`,
            helpHref: HELP_HREF,
            ...(syncHref ? { syncHref } : {}),
            ...(handOverHref ? { handOverHref } : {}),
            ...(remove ? { remove } : {}),
            ...(create ? { create } : {}),
          }
        : pointerHost(pointers, signedIn, () => window.location.href),
    [host, local, syncHref, handOverHref, remove, create, pointers, signedIn],
  );
  // Take Offline on the app's own items, handed to the item in the app's editor.
  const itemMenu = useMemo(() => offlineItemMenu(host), [host]);

  return { thisBrowser, itemMenu };
}

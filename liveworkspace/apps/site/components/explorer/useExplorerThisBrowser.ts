'use client';

// The Explorer's Offline (liveworkspace/docs/specs/010-site/site.md "The Explorer"): on an app's own address, the
// app's items kept only in this browser, with its Sync, hand-over and Delete, and Take Offline on its own items; on
// liveworkspace.app, which can't read them, the copy the app's last door carried (one-explorer.md "Offline comes
// along"), read-only: each opens on the app's own address, whose Offline view has every other verb.
import { useMemo } from 'react';
import { useThisBrowserList, type ThisBrowserHost } from '@liveworkspace/explorer';
import { APP_ITEMS, type AppName } from '@liveworkspace/sites';
import {
  offlineCreate,
  offlineHandOver,
  offlineItemMenu,
  offlineRemove,
  offlineSyncHref,
} from '@/lib/explorer/offline-moves';
import { appItemHref } from '@/lib/explorer/host';
import { useOfflineCopy } from '@/lib/explorer/offline-copy';

export function useExplorerThisBrowser(
  host: AppName | null,
  signedIn: boolean,
  // The app the page is opened from (or the last used): whose carried copy liveworkspace.app shows.
  app: AppName,
) {
  // Offline on the app's own address: the app's list, read here and heard as it changes.
  const local = useThisBrowserList(host);
  // On liveworkspace.app: the app's carried copy.
  const copy = useOfflineCopy(host ? null : app);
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
            helpHref: '/help/privacy-and-security/offline-mode/',
            ...(syncHref ? { syncHref } : {}),
            ...(handOverHref ? { handOverHref } : {}),
            ...(remove ? { remove } : {}),
            ...(create ? { create } : {}),
          }
        : copy.length > 0
          ? {
              items: copy,
              itemHref: (item) => appItemHref(app, item.id),
              helpHref: '/help/privacy-and-security/offline-mode/',
              elsewhere: true,
            }
          : null,
    [host, local, syncHref, handOverHref, remove, create, copy, app],
  );
  // Take Offline on the app's own items, handed to the item in the app's editor.
  const itemMenu = useMemo(() => offlineItemMenu(host), [host]);

  return { thisBrowser, itemMenu };
}

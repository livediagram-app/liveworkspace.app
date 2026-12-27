'use client';

import { useMemo } from 'react';
import { useThisBrowserList, type ThisBrowserHost } from '@liveworkspace/explorer';
import { thisBrowserNewHref } from '@liveworkspace/explorer/this-browser';
import { useLatest } from '@liveworkspace/workbench/hooks/ui/useLatest';
import { useAppNavigation } from '@liveworkspace/workbench/hooks/navigation/useAppNavigation';
import { assignAppLocation } from '@liveworkspace/workbench/lib/app-location';
import { removeThisBrowserItem } from '@liveworkspace/workbench/lib/this-browser-remove';
import { offlineDeleteProject } from '@/lib/offline/offline-store';
import { drawOfflinePreview } from '@/lib/offline/offline-preview-keeper';
import { markProjectDeleted } from '@/lib/project-tombstones';
import { useOfflineConversions } from './useOfflineConversion';

// Offline in the editor's Explorer panel (docs/specs/013-workspace/explorer-structure.md "Offline"): the plans kept only in this browser, from the
// list the offline store keeps for the Explorer (@liveworkspace/explorer/this-browser), heard as it changes. The same
// host the Explorer page on this address builds (its items, addresses and help), with the editor's own verbs: each
// opens in the editor without a page load, and Sync (signed in) moves one into the account here, in place. One host per
// list change; the verbs read the newest conversions when chosen.
export function useThisBrowserHost(
  ownerId: string | null,
  signedIn: boolean,
  openId: string | null = null,
): ThisBrowserHost {
  const items = useThisBrowserList('liveplanner');
  const conversions = useLatest(useOfflineConversions(ownerId));
  const router = useAppNavigation();
  return useMemo<ThisBrowserHost>(
    () => ({
      items,
      itemHref: (item) => `/project/${encodeURIComponent(item.id)}`,
      helpHref: '/help/privacy-and-security/offline-mode/',
      open: (item) => router.push(`/project/${encodeURIComponent(item.id)}`),
      // New in Offline: /new keeps it in this browser and files it in that local folder (one-explorer.md "New in Offline").
      // A full page load, as every other New: an editor opened in place by /new is that page still, so a move to it there
      // would change the address and leave this item open under it.
      create: (folderId, variant) =>
        assignAppLocation(thisBrowserNewHref('/new', folderId, variant)),
      // Each plan's preview, drawn here from the stored plan when its card finds none kept, or an older one
      // (docs/specs/013-workspace/explorer-home.md "Previews").
      drawPreview: (item) => drawOfflinePreview(item.id),
      ...(signedIn
        ? {
            sync: (item) =>
              conversions.current.syncToCloud({ id: item.id, name: item.title || 'Untitled' }),
          }
        : {}),
      // Nothing else holds one, so Delete removes it for good (the Explorer asks first); the open plan is
      // tombstoned first and the editor leaves for the Explorer (@liveworkspace/workbench/lib/this-browser-remove).
      remove: (item) =>
        void removeThisBrowserItem(item.id, openId, {
          remove: offlineDeleteProject,
          tombstone: markProjectDeleted,
        }),
    }),
    [items, signedIn, conversions, router, openId],
  );
}

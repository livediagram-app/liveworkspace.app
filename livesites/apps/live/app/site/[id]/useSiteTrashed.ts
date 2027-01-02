'use client';

// The editor's deleted state (docs/specs/013-workspace/trash.md, "While a
// design is in the Trash"). Set when the load answers site_trashed, when
// the room says the site was trashed, or when a save is refused because
// of it. Whether the reader may restore it is the index's answer
// (liveworkspace/docs/specs/004-index/one-explorer-contracts.md): the item, which outlives the trashing, at edit for them (its owner,
// or a member of the team that owns it), and never for a share-link visitor.
import { useCallback, useEffect, useState } from 'react';
import type { TrashedSite } from '@/components/chrome/SiteTrashedCard';
import { indexClient } from '@liveworkspace/workbench/lib/index-client';
import { track } from '@/lib/telemetry';
import { movedTo } from '@liveworkspace/workbench/lib/offline/item-moves';
import { debugLog } from '@liveworkspace/workbench/lib/debug-log';
import { isSiteDeleted } from '@/lib/site-tombstones';

type SiteTrashedState = {
  trashed: boolean;
  setSiteTrashed: (trashed: boolean) => void;
  // When and why it went to the Trash, or null when the reader may not
  // restore it (or it hasn't been looked up yet).
  restorable: TrashedSite | null;
  restore: () => Promise<void>;
};

export function useSiteTrashed(opts: {
  siteId: string | null;
  // A share-link session never looks: a visitor holds no Trash for it.
  viaShareLink: boolean;
}): SiteTrashedState {
  const { siteId, viaShareLink } = opts;
  const [trashed, setTrashed] = useState(false);
  const [restorable, setRestorable] = useState<TrashedSite | null>(null);
  // Which Trash it sits in, for the telemetry `type`.
  const [from, setFrom] = useState<'Personal' | 'Team'>('Personal');

  const setSiteTrashed = useCallback(
    (next: boolean) => {
      // Deleted from this page (the Explorer's delete of the open site): it is already on its way to the
      // Explorer, so the room's echo of the delete must not flash the deleted page first.
      // Taken offline in another tab of this browser: this one goes on with the copy kept here (useFollowMove).
      if (next && siteId && movedTo(siteId) === 'here') return;
      if (next && siteId && isSiteDeleted(siteId)) {
        debugLog('[trash] own delete, leaving for the Explorer');
        return;
      }
      if (next) debugLog('[trash] open site is in the Trash');
      setTrashed(next);
    },
    [siteId],
  );

  useEffect(() => {
    if (!trashed || viaShareLink || !siteId) return;
    let live = true;
    indexClient
      .getItem(siteId)
      .then(({ item }) => {
        if (!live || item.trashedAt === null || item.access !== 'edit') return;
        setRestorable({
          trashedAt: item.trashedAt,
          reason: item.trashReason,
          purgeAt: item.purgeAt ?? null,
        });
        setFrom(item.teamId ? 'Team' : 'Personal');
      })
      // Not the reader's to restore, or the index unreachable: the card says it was deleted.
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [trashed, viaShareLink, siteId]);

  const restore = useCallback(async () => {
    if (!siteId || !restorable) return;
    await indexClient.restoreItem(siteId);
    track('Trash', 'Restored', from);
    // Reopen it from scratch: a fresh load is the one path that hydrates
    // everything a live site has.
    window.location.reload();
  }, [siteId, restorable, from]);

  return { trashed, setSiteTrashed, restorable, restore };
}

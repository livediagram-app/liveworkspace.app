'use client';

// An open item follows a move between this browser and the server made in another tab of this browser (each product's
// docs/specs/006-*/offline-mode.md "Edits made while it moves"). Its saves already go where the item is (lib/offline/
// item-moves.ts); this is the rest of the editor: the room opens once the item is on the server, where joining it reads
// what the other tab changed, and closes once the item is this browser's alone.
import { useEffect } from 'react';
import { movedTo } from '../../lib/offline/item-moves';
import { conversionInProgress } from '../../lib/offline/one-conversion';
import { debugLog } from '../../lib/debug-log';
import { useLatest } from '../ui/useLatest';

export function useFollowMove(opts: {
  itemId: string | null;
  // The editor is showing the item: a load still going settles this itself.
  hydrated: boolean;
  serverStored: boolean;
  setServerStored: (stored: boolean) => void;
  subscribeOfflineIds: (listener: (id: string) => void) => () => void;
  isOfflineIdSync: (id: string) => boolean;
  // The person's lists, read again once the item moved.
  onMoved: () => void;
}): void {
  const latest = useLatest(opts);
  const { itemId, subscribeOfflineIds } = opts;
  useEffect(() => {
    if (!itemId) return;
    return subscribeOfflineIds((id) => {
      const now = latest.current;
      // This tab's own move shows itself, once it is done (useSyncInPlace, useTakeOfflineInPlace).
      if (id !== itemId || !now.hydrated || conversionInProgress(itemId)) return;
      const here = now.isOfflineIdSync(itemId);
      // Gone from this browser without a move to the server: deleted, which is not this hook's to show.
      if (here !== now.serverStored || (!here && movedTo(itemId) !== 'server')) return;
      debugLog('[offline] moved in another tab, following', { here });
      now.setServerStored(!here);
      now.onMoved();
    });
  }, [itemId, subscribeOfflineIds, latest]);
}

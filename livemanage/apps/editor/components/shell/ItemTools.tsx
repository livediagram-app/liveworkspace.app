'use client';

// History of the open person in the foot's Tools, with their Snapshots in it.
import { useHistorySnapshotsHost } from '@liveworkspace/snapshots/ui';
import { useItemToolsRows } from '@liveworkspace/workbench/components/chrome/useItemToolsRows';
import { indexClient } from '@liveworkspace/workbench/lib/index-client';
import { useMemo } from 'react';
import { useOfflineMoves } from '@/hooks/persistence/useOfflineMoves';
import { itemHref, useTokenTeams } from '@/lib/explorer-host';
import { usePersonPage } from '../person/context';

const NO_PASSWORD = () => null;

export function ItemTools() {
  const { person, as, offline } = usePersonPage();
  const { syncToCloud } = useOfflineMoves();
  const snapshots = useHistorySnapshotsHost();
  const { id, name } = person;
  const sync = useMemo(
    () =>
      offline ? { sync: async () => void (await syncToCloud({ id, name })), ready: true } : null,
    [offline, syncToCloud, id, name],
  );
  return useItemToolsRows({
    snapshots,
    app: 'livemanage',
    signedIn: as.who.id !== '',
    offline: sync,
    history: as.shareCode
      ? null
      : {
          app: 'livemanage',
          client: indexClient,
          itemHref,
          viewerId: as.who.id || null,
          itemId: id,
          shareCode: null,
          sharePassword: NO_PASSWORD,
          useTeams: useTokenTeams,
        },
  });
}

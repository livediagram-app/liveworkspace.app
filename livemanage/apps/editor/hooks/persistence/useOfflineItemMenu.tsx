'use client';

import type { ItemMenuHost } from '@liveworkspace/explorer';
import * as Icon from '@/components/person/icons';
import { useAccountBootstrap } from './useAccountBootstrap';
import { useOfflineMoves } from './useOfflineMoves';

/** The Explorer panel's own verb on someone: only this app's origin can keep them in the browser. It takes them out of
 *  the account, so it is their owner's alone. */
export function useOfflineItemMenu(): ItemMenuHost | undefined {
  const { accountUserId } = useAccountBootstrap();
  const { takeOffline } = useOfflineMoves();
  if (!accountUserId) return undefined;
  return (item) =>
    item.app !== 'livemanage' || item.sharedVia || item.ownerId !== accountUserId
      ? []
      : [
          {
            id: 'take-offline',
            label: 'Take Offline',
            icon: <Icon.Offline />,
            onSelect: () => takeOffline({ id: item.id, name: item.title || 'Untitled' }),
          },
        ];
}

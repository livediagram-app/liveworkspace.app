'use client';

import { OfflineActionPage } from '@liveworkspace/workbench/components/offline-action/OfflineActionPage';
import { useAccountBootstrap } from '@/hooks/persistence/useAccountBootstrap';
import { NO_ACCOUNT, removeKept } from '@/lib/offline/kept';
import { syncToAccount } from '@/lib/offline/move';

export function OfflineAction() {
  const { accountUserId, accountDisplayName, authLoaded } = useAccountBootstrap();
  const identity = authLoaded
    ? { ownerId: accountUserId ?? NO_ACCOUNT, signedIn: !!accountUserId }
    : null;
  return (
    <OfflineActionPage
      app="livepeople"
      noun="person"
      identity={identity}
      remove={removeKept}
      sync={(id, ownerId) => syncToAccount(id, { id: ownerId, name: accountDisplayName ?? '' })}
    />
  );
}

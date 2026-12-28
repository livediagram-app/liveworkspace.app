'use client';

import { OfflineActionPage } from '@liveworkspace/workbench/components/offline-action/OfflineActionPage';
import { useAccountBootstrap } from '@/hooks/persistence/useAccountBootstrap';
import { useGuestId } from '@/hooks/persistence/useGuestId';
import { saveOfflineToCloud } from '@/lib/offline/offline-convert';
import { offlineDeleteDocument } from '@/lib/offline/offline-store';

// The action page the Explorer on liveworkspace.app sends an Offline canvas's Sync, Delete, Move and Archive to
// (liveworkspace/docs/specs/004-index/one-explorer.md "Offline on liveworkspace.app"): only a page on this origin can
// write what this browser keeps. The person is known once the account has answered: an account, or this browser's
// guest, who is told to sign in for Sync.
export function OfflineAction() {
  const { accountUserId, authLoaded } = useAccountBootstrap();
  const guestId = useGuestId(authLoaded, accountUserId);
  const identity = !authLoaded
    ? null
    : accountUserId
      ? { ownerId: accountUserId, signedIn: true }
      : { ownerId: guestId ?? '', signedIn: false };
  return (
    <OfflineActionPage
      app="livediagram"
      noun="canvas"
      identity={identity}
      remove={offlineDeleteDocument}
      sync={saveOfflineToCloud}
    />
  );
}

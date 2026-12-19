'use client';

import { SyncGateDialog } from '@liveworkspace/workbench/components/dialogs/SyncGateDialog';
import { syncFailureMessage } from '@/lib/offline/offline-convert';

// The Share dialog's offline gate (docs/specs/006-document/offline-mode.md "Sharing a document kept Offline"): an item
// kept Offline is stored only in this browser, so there are no links to mint until it is synced. It shows the shared
// Sync screen (liveworkspace/docs/specs/011-workbench/sync-and-sign-in-screens.md); the sync converts the open item in
// place, with no reload, and the Share dialog swaps the gate for its share options as it stops being offline. Sync
// waits for `ready` (the reader is known).
export function ShareOfflineGate({
  onSyncToCloud,
  ready = true,
  onClose,
}: {
  onSyncToCloud: () => Promise<void>;
  ready?: boolean;
  onClose: () => void;
}) {
  return (
    <SyncGateDialog
      app="liveknowledge"
      tool="Share This Knowledgebase"
      onSyncToCloud={onSyncToCloud}
      ready={ready}
      describeFailure={syncFailureMessage}
      onClose={onClose}
    />
  );
}

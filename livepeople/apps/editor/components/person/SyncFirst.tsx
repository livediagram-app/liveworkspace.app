'use client';

import { SyncGateDialog } from '@liveworkspace/workbench/components/dialogs/SyncGateDialog';
import { authHrefWithReturn } from '@liveworkspace/workbench/components/chrome/auth-routes';
import { useOfflineMoves } from '@/hooks/persistence/useOfflineMoves';
import { moveFailure } from '@/lib/offline/move';
import { usePersonPage } from './context';

/** What a person kept in this browser alone can't do yet, with the way to. */
export function SyncFirst({ tool, onClose }: { tool: string; onClose: () => void }) {
  const { person, as } = usePersonPage();
  const { syncToCloud } = useOfflineMoves();
  return (
    <SyncGateDialog
      app="livepeople"
      tool={tool}
      onSyncToCloud={() => syncToCloud(person)}
      signInHref={
        as.who.id
          ? undefined
          : authHrefWithReturn('/sign-in/', `/person/${encodeURIComponent(person.id)}`)
      }
      describeFailure={moveFailure}
      onClose={onClose}
    />
  );
}

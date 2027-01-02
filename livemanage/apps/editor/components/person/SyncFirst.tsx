'use client';

import { ConfirmDialog } from '@liveworkspace/workbench/components/dialogs/ConfirmDialog';
import { SyncGateDialog } from '@liveworkspace/workbench/components/dialogs/SyncGateDialog';
import { authHrefWithReturn } from '@liveworkspace/workbench/components/chrome/auth-routes';
import { use, useState } from 'react';
import { useOfflineMoves } from '@/hooks/persistence/useOfflineMoves';
import { moveFailure } from '@/lib/offline/move';
import { usePersonPage } from './context';
import { InForm } from './Form';

/** What a person kept in this browser alone can't do yet, with the way to. Both ways open the page again, so a form that
 *  isn't saved is asked about first. */
export function SyncFirst({ tool, onClose }: { tool: string; onClose: () => void }) {
  const { person, as } = usePersonPage();
  const { syncToCloud } = useOfflineMoves();
  const inForm = use(InForm);
  const [sure, setSure] = useState(!inForm);
  if (!sure)
    return (
      <ConfirmDialog
        open
        title="Leave This Form?"
        message={`${tool} needs them in your account, and putting them there opens this page again. What you typed here isn’t saved yet. Cancel to save it first.`}
        confirmLabel="Leave Form"
        onCancel={onClose}
        onConfirm={() => setSure(true)}
      />
    );
  return (
    <SyncGateDialog
      app="livemanage"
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

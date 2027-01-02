'use client';

// The Assign Action dialog (docs/specs/012-collaboration/assigned-actions.md §2), every editor's, bound to this one's
// noun, help, team read and telemetry.
import type { ComponentProps } from 'react';
import { createAssignActionDialog } from '@liveworkspace/workbench/components/dialogs/AssignActionDialog';
import { HelpArticleLink } from '@/components/primitives/HelpArticleLink';
import { apiTeamMembers } from '@/lib/api-client';
import { track } from '@/lib/telemetry';

const SharedAssignActionDialog = createAssignActionDialog({
  noun: 'document',
  help: <HelpArticleLink article="assignedActions" variant="header" />,
  loadTeamMembers: apiTeamMembers,
  onMovedToTeam: () => track('Action', 'Moved', 'DocumentToTeam'),
});

type AssignActionDialogProps = Omit<
  ComponentProps<typeof SharedAssignActionDialog>,
  'itemTeamId' | 'onDelete'
> & {
  // The document's team library team (null for a personal document).
  documentTeamId: string | null;
};

export function AssignActionDialog({ documentTeamId, ...rest }: AssignActionDialogProps) {
  return <SharedAssignActionDialog {...rest} itemTeamId={documentTeamId} />;
}

'use client';

// The Assign Action dialog (docs/specs/012-collaboration/assigned-actions.md §2), every editor's, bound to this one's
// noun, help, team read and telemetry.
import type { ComponentProps } from 'react';
import { createAssignActionDialog } from '@liveworkspace/workbench/components/dialogs/AssignActionDialog';
import { HelpArticleLink } from '@/components/primitives/HelpArticleLink';
import { apiTeamMembers } from '@/lib/api-client';
import { track } from '@/lib/telemetry';

const SharedAssignActionDialog = createAssignActionDialog({
  noun: 'plan',
  help: <HelpArticleLink article="assignedActions" variant="header" />,
  loadTeamMembers: apiTeamMembers,
  onMovedToTeam: () => track('Action', 'Moved', 'ProjectToTeam'),
});

type AssignActionDialogProps = Omit<
  ComponentProps<typeof SharedAssignActionDialog>,
  'itemTeamId'
> & {
  // The project's team library team (null for a personal project).
  projectTeamId: string | null;
};

export function AssignActionDialog({ projectTeamId, ...rest }: AssignActionDialogProps) {
  return <SharedAssignActionDialog {...rest} itemTeamId={projectTeamId} />;
}

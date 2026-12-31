'use client';

// The Assign Action dialog (docs/specs/012-collaboration/assigned-actions.md §2), every editor's, bound to this one's
// noun, help, team read and telemetry.
import { createAssignActionDialog } from '@liveworkspace/workbench/components/dialogs/AssignActionDialog';
import { HelpArticleLink } from '@/components/primitives/HelpArticleLink';
import { apiTeamMembers } from '@/lib/api-client';
import { track } from '@/lib/telemetry';

export const AssignActionDialog = createAssignActionDialog({
  noun: 'design',
  help: <HelpArticleLink article="assignedActions" variant="header" />,
  loadTeamMembers: apiTeamMembers,
  onMovedToTeam: () => track('Action', 'Moved', 'DesignToTeam'),
});

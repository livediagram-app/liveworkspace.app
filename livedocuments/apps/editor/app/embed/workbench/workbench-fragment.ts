// The workbench page's address and its ticket (docs/specs/013-workspace/workbench-embeds.md "The handoff"), shared by
// every editor and bound to this one's document scope.
import { WORKBENCH_TICKET_PATTERN } from '@livedocuments/api-schema';
import { createWorkbenchAddress } from '@liveworkspace/workbench/lib/embed/workbench-address';

export const { addressOf, takeTicketFromAddress } = createWorkbenchAddress({
  noun: 'document',
  ticketPattern: WORKBENCH_TICKET_PATTERN,
});

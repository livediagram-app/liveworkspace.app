// The workbench page's address and its ticket (docs/specs/013-workspace/workbench-embeds.md "The handoff"), shared by
// every editor and bound to this one's design scope.
import { WORKBENCH_TICKET_PATTERN } from '@livedesign/api-schema';
import { createWorkbenchAddress } from '@liveworkspace/workbench/lib/embed/workbench-address';

export const { addressOf, takeTicketFromAddress } = createWorkbenchAddress({
  noun: 'design',
  ticketPattern: WORKBENCH_TICKET_PATTERN,
});

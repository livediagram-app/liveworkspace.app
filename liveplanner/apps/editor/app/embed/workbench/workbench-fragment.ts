// The workbench page's address and its ticket (docs/specs/013-workspace/workbench-embeds.md "The handoff"), shared by
// every editor and bound to this one's project scope.
import { WORKBENCH_TICKET_PATTERN } from '@liveplanner/api-schema';
import { withoutTrailingSlashes } from '@liveworkspace/api-schema/url-slashes';
import { createWorkbenchAddress } from '@liveworkspace/workbench/lib/embed/workbench-address';

// The Inbox's card page (workbench-embeds.md "The card page"): the project scope, one card drawn alone.
export const INBOX_CARD_PAGE = '/embed/card';

/** Whether the address is the Inbox's card page. */
export const isInboxCardPage = (pathname: string): boolean =>
  withoutTrailingSlashes(pathname) === INBOX_CARD_PAGE;

export const { addressOf, takeTicketFromAddress } = createWorkbenchAddress({
  noun: 'project',
  ticketPattern: WORKBENCH_TICKET_PATTERN,
  itemPages: [INBOX_CARD_PAGE],
});

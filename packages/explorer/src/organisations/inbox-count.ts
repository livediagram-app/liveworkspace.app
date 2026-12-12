// How many rows wait in the Inbox's Organisations (organisations.md "Telling people"): the sidebar's Inbox count adds
// them, without loading the rows' own code.

import type { MyTeams } from '../data/teams';

export function organisationInboxCount(myTeams: MyTeams | null): number {
  const inbox = myTeams?.organisationInbox;
  return inbox ? inbox.requests.length + inbox.notices.length : 0;
}

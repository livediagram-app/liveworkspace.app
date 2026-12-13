// How many rows wait in the Inbox's Organisations (organisations.md "Telling people"): the sidebar's Inbox count adds
// them, without loading the rows' own code.

import type { MyTeams } from '../data/teams';

export function organisationInboxCount(myTeams: MyTeams | null): number {
  const inbox = myTeams?.organisationInbox;
  return inbox ? inbox.requests.length + inbox.notices.length : 0;
}

/** Everything from teams waiting in the Inbox: team invitations (owner, 2026-12-12: the Invitations page folded into
 *  the Inbox) and organisation requests and notices. */
export function teamsInboxCount(myTeams: MyTeams | null): number {
  return (myTeams?.invitations.length ?? 0) + organisationInboxCount(myTeams);
}

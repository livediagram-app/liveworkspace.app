// The Inbox's "Change Organisation", on a notice that a team's request was declined (organisations.md "Telling
// people"), opens the team's page with the dialog already open: the Inbox leaves the team's id here, and the team's
// actions take it once, as its page opens.

let asked: string | null = null;

/** Asks the team's page to open Change Organisation when it next opens. */
export function askChangeOrganisation(teamId: string): void {
  asked = teamId;
}

/** Whether the team's page was asked to open Change Organisation (read as its actions start). */
export function changeOrganisationAsked(teamId: string): boolean {
  return asked === teamId;
}

/** The ask is taken: it opens once. */
export function clearChangeOrganisationAsk(teamId: string): void {
  if (asked === teamId) asked = null;
}

// The sidebar's team menu asks the team's page the same way for its other dialogs (Edit Team, Invite Link, Leave Team,
// Delete Team): the page opens with that dialog open, once.

export type TeamPageAsk = 'edit' | 'link' | 'organisation' | 'leave' | 'delete';

let pageAsk: { teamId: string; kind: TeamPageAsk } | null = null;

/** Asks the team's page to open one of its dialogs when it next opens. */
export function askTeamPage(teamId: string, kind: TeamPageAsk): void {
  if (kind === 'organisation') asked = teamId;
  else pageAsk = { teamId, kind };
}

/** What the team's page was asked to open, if anything (read as its actions start). */
export function teamPageAsked(teamId: string): TeamPageAsk | null {
  if (asked === teamId) return 'organisation';
  return pageAsk?.teamId === teamId ? pageAsk.kind : null;
}

/** The ask is taken: it opens once. */
export function clearTeamPageAsk(teamId: string): void {
  clearChangeOrganisationAsk(teamId);
  if (pageAsk?.teamId === teamId) pageAsk = null;
}

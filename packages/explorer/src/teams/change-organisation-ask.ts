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

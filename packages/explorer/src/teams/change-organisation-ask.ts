// The Inbox's "Change Organisation", on a notice that a team's request was declined (organisations.md "Telling
// people"), opens the team's page with the dialog already open: the Inbox leaves the team's id here, and the team's
// actions take it once, as its page opens.

let asked: string | null = null;

/** Asks the team's page to open Change Organisation when it next opens. */
export function askChangeOrganisation(teamId: string): void {
  asked = teamId;
}

/** True once for the team asked for, which it then clears. */
export function takeChangeOrganisationAsk(teamId: string): boolean {
  if (asked !== teamId) return false;
  asked = null;
  return true;
}

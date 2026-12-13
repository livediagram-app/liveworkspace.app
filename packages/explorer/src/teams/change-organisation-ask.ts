// The Inbox's "Change Organisation", on a notice that a team's request was declined (organisations.md "Telling
// people"), opens the team's page with the dialog already open: the Inbox leaves the team's id here, and the team's
// actions take it once.
//
// The sidebar's team menu asks the team's page the same way for its other dialogs (Edit Team, Invite Link, Leave Team,
// Delete Team): the page opens with that dialog open, once. The page reads an ask as it opens and, while it is open,
// as the ask arrives (subscribeTeamPageAsk), since opening a team's page that is already open doesn't mount it again
// (Work Tracker 1783).

export type TeamPageAsk = 'edit' | 'link' | 'organisation' | 'leave' | 'delete';

let pageAsk: { teamId: string; kind: TeamPageAsk } | null = null;
const listeners = new Set<() => void>();

function set(next: typeof pageAsk): void {
  pageAsk = next;
  for (const listener of [...listeners]) listener();
}

/** Asks the team's page to open Change Organisation, now if it is open, or when it next opens. */
export function askChangeOrganisation(teamId: string): void {
  askTeamPage(teamId, 'organisation');
}

/** Asks the team's page to open one of its dialogs, now if it is open, or when it next opens. */
export function askTeamPage(teamId: string, kind: TeamPageAsk): void {
  set({ teamId, kind });
}

/** What the team's page was asked to open, if anything. */
export function teamPageAsked(teamId: string): TeamPageAsk | null {
  return pageAsk?.teamId === teamId ? pageAsk.kind : null;
}

/** The ask is taken: it opens once. */
export function clearTeamPageAsk(teamId: string): void {
  if (pageAsk?.teamId === teamId) set(null);
}

/** Called whenever an ask is made or taken (useSyncExternalStore's subscribe). */
export function subscribeTeamPageAsk(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

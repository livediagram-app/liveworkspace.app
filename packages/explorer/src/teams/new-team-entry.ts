// New Team outside the Explorer (the pricing page's Pro for Teams card, subscription.md "The pricing page"): the team
// dialog, its Refresh check and the account API's teams client, without the rest of the Explorer. The first-run
// setup's Team step (liveworkspace/docs/specs/003-accounts/onboarding.md) takes the teams client from here too.
export { TeamFormDialog } from './TeamFormDialog';
export { recheckMadeTeam } from './RefreshTeamsButton';
export {
  newTeamInput,
  ORGANISATION_HINT,
  ORGANISATION_MAX,
  ORGANISATION_TAKEN_HINT,
  organisationRunsHint,
  TEAM_NAME_MAX,
  type OrganisationMatch,
} from './rules';
export { useOrganisationNameCheck } from './organisation-name';
export {
  createTeamsHost,
  teamErrorMessage,
  type MyTeams,
  type OrganisationRef,
  type PendingInvitation,
  type TeamResult,
  type TeamsHost,
} from '../data/teams';
export type { TeamRef } from '../types';

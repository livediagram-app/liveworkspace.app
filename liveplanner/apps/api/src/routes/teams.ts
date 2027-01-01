// The caller's teams, a team's library and its people, and making one: @liveworkspace/api-core's routes (routes/teams.ts),
// bound to this app's index and accounts.

import { createTeamRoutes } from '@liveworkspace/api-core/routes/teams';
import { accountCredentials } from '../auth/accounts';
import { teamPeople } from '../person/notify';
import { json, notFound } from '../responses';
import { requireOwner, type RouteContext } from './context';
import { clientFor, folderOf, listFolders, listItems, refusal, summaryOf } from './index-adapters';
import { createTeam } from './team-create';

export const handleTeams = createTeamRoutes({
  collection: 'projects',
  json,
  notFound,
  requireOwner,
  createTeam: (ctx: RouteContext) => createTeam(ctx),
  invites: null,
  saysOwnSpace: true,
  namesNoTeam: () => false,
  notices: null,
  accountsOf: (env) => accountCredentials(env),
  teamPeople: (...args) => teamPeople(...args),
  index: { clientFor, listItems, listFolders, summaryOf, folderOf, refusal },
});

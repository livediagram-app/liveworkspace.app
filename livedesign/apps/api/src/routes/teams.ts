// The caller's teams, a team's library and its people, and making one: @liveworkspace/api-core's routes (routes/teams.ts),
// bound to this app's index and accounts.

import { createTeamRoutes } from '@liveworkspace/api-core/routes/teams';
import { accountCredentials } from '../auth/accounts';
import { teamPeople } from '../accounts/notify';
import { json, notFound } from '../responses';
import { requireOwner, type RouteContext } from './context';
import { clientFor, folderOf, listFolders, listItems, refusal, summaryOf } from './index-adapters';
import { createTeam } from './team-create';
import { listTeamInvites } from './team-invites';

export const handleTeams = createTeamRoutes({
  collection: 'designs',
  json,
  notFound,
  requireOwner,
  createTeam: (ctx: RouteContext) => createTeam(ctx),
  invites: {
    at: (segments) => segments[2] === 'invites',
    answer: (ctx, owner) => listTeamInvites(ctx, owner),
  },
  saysOwnSpace: true,
  namesNoTeam: (segments) => segments[2] === 'invites',
  notices: null,
  accountsOf: (env) => accountCredentials(env),
  teamPeople: (...args) => teamPeople(...args),
  index: { clientFor, listItems, listFolders, summaryOf, folderOf, refusal },
});

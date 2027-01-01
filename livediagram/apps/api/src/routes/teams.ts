// The caller's teams, a team's library and its people, and making one: @liveworkspace/api-core's routes (routes/teams.ts),
// bound to this app's index and accounts.

import { createTeamRoutes } from '@liveworkspace/api-core/routes/teams';
import { accountCredentials } from '../auth/accounts';
import { teamPeople } from '../liveworkspace/team-people';
import { json, notFound } from '../responses';
import { requireOwner, type RouteContext } from './context';
import { clientFor, folderOf, listFolders, listItems, refusal, summaryOf } from './index-adapters';
import { createTeam } from './team-create';
import { listTeamInvites } from './team-invites';
import { handleTeamNotifyRoutes } from './team-notify-routes';

export const handleTeams = createTeamRoutes({
  collection: 'documents',
  json,
  notFound,
  requireOwner,
  createTeam: (ctx: RouteContext) => createTeam(ctx),
  invites: {
    at: (segments) => segments[2] === 'invites',
    answer: (ctx, owner) => listTeamInvites(ctx, owner),
  },
  saysOwnSpace: true,
  namesNoTeam: () => false,
  notices: {
    names: new Set(['access-check', 'notify-action', 'notify-mention']),
    handle: (ctx, teamId, owner) => handleTeamNotifyRoutes(ctx, teamId, owner),
  },
  accountsOf: (env) => accountCredentials(env),
  teamPeople: (...args) => teamPeople(...args),
  index: { clientFor, listItems, listFolders, summaryOf, folderOf, refusal },
});

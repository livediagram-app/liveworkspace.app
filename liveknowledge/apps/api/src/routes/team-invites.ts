// GET /api/teams/invites (docs/specs/013-workspace/teams.md "Invitations"): @liveworkspace/api-kit's list of the
// invitations waiting on liveworkspace.app, asked for as this product.

import { createTeamInvites } from '@liveworkspace/api-kit/team-invites';
import { accountCredentials } from '../auth/accounts';
import { json } from '../responses';
import type { Env } from '../types';

export const listTeamInvites = createTeamInvites<Env>({
  accountCredentials: (env) => accountCredentials(env),
  json,
});

// GET /api/teams/invites (each product's docs/specs/013-workspace/teams.md "Invitations"): the team invitations waiting
// for the caller. They live and are answered on liveworkspace.app (liveworkspace/docs/specs/003-accounts/accounts.md
// "Invitations"); this lists them for the Explorer's Invites view and its sidebar badge, read from
// liveworkspace (pendingInvitationsFor in @liveworkspace/auth-client, remembered per isolate for 30
// seconds, so an Explorer load costs at most one call there).
//
// Quiet on failure: without accounts configured, or with liveworkspace out of reach, the list is empty
// rather than an error, as there was nothing here to show before.

import type { TeamInvite } from '@liveworkspace/api-schema/teams';
import { pendingInvitationsFor } from '@liveworkspace/auth-client';

type AccountCredentials = Parameters<typeof pendingInvitationsFor>[0];

export const createTeamInvites = <Env>(f: {
  /** The product's accounts client, or null where accounts are not configured (`auth/accounts`). */
  accountCredentials: (env: Env) => AccountCredentials | null;
  json: (body: unknown) => Response;
}) =>
  async function listTeamInvites(ctx: { env: Env }, userId: string): Promise<Response> {
    const credentials = f.accountCredentials(ctx.env);
    if (!credentials) return f.json({ invites: [] });
    let invites: TeamInvite[];
    try {
      invites = (await pendingInvitationsFor(credentials, userId)).map((invitation) => ({
        memberId: invitation.id,
        team: {
          id: invitation.teamId,
          name: invitation.teamName,
          organisation: invitation.organisation,
          createdAt: invitation.createdAt,
          updatedAt: invitation.createdAt,
        },
        memberCount: invitation.memberCount,
        invitedAt: invitation.createdAt,
        role: invitation.role,
        invitedByName: invitation.invitedByName,
      }));
    } catch (err) {
      console.warn('[teams] invites_unavailable', String(err));
      invites = [];
    }
    return f.json({ invites });
  };

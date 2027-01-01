import type { TeamMember } from '@liveworkspace/api-schema/teams';
import { dedupeInFlight } from '@liveworkspace/workbench/lib/dedupe';
import { API_BASE, apiFetch, apiHeaders, expectOk } from './core';

export type { TeamMember };

export const apiTeamMembers = dedupeInFlight(
  async (ownerId: string, teamId: string): Promise<TeamMember[]> => {
    const res = await apiFetch(`${API_BASE}/teams/${encodeURIComponent(teamId)}/members`, {
      headers: await apiHeaders(ownerId),
    });
    return (await expectOk<{ members: TeamMember[] }>(res, 'load team members')).members;
  },
  (ownerId, teamId) => `${ownerId} ${teamId}`,
);

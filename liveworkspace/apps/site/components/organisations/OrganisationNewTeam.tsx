'use client';

// Create an Organisation, signed in, on the Organisations page (liveworkspace/docs/specs/010-site/site.md
// "Organisations"): the Explorer's own New Team dialog over this origin's account API, with Add to Organisation
// already on. Made, the token is read again so it names the new team, and the team's page opens in the Explorer.
// Loaded only when Create an Organisation is pressed.

import {
  createTeamsHost,
  newTeamInput,
  recheckMadeTeam,
  TeamFormDialog,
  type TeamRef,
} from '@liveworkspace/explorer/new-team';
import { accountFetch } from '@/lib/explorer/token';
import { renewIdentity } from '@/lib/explorer/new-team';
import { teamPath } from '@/lib/teams';

const teams = createTeamsHost({ fetch: accountFetch });

/** Where a team just made goes: its page in the Explorer. A seam for the tests. */
export const openTeam = { go: (path: string) => window.location.assign(path) };

export default function OrganisationNewTeam({ onClose }: { onClose: () => void }) {
  const made = async (team: TeamRef) => {
    await renewIdentity();
    openTeam.go(teamPath(team.id));
  };
  return (
    <TeamFormDialog
      mode="create"
      addToOrganisationFirst
      onClose={onClose}
      search={teams.searchOrganisations}
      onSubmit={async (input) => {
        // A taken organisation name asks to join it, as New Team does (organisations.md).
        const result = await teams.create(newTeamInput(input, null, input.match));
        if (result.ok) await made(result.value);
        return result;
      }}
      onRefresh={async (name) => {
        const team = await recheckMadeTeam(async (wanted) => {
          const mine = await teams.myTeams();
          const found = mine.teams.find((candidate) => candidate.name === wanted);
          return found ? { id: found.id, name: found.name } : null;
        }, name);
        if (team.ok) await made(team.value);
        return team;
      }}
    />
  );
}

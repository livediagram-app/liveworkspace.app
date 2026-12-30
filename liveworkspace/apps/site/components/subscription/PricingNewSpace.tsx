'use client';

// New Space from the pricing page's Choose a Space (subscription.md "The pricing page"): the Explorer's own New Team dialog, in this page's word for one
// over this origin's account API, in Choose a Space's place. Made, the token is read again so the subscription service
// sees the new space, and Choose a Space comes back with it chosen, ready to subscribe. Loaded only when Create a New
// Space is pressed.

import {
  createTeamsHost,
  newTeamInput,
  recheckMadeTeam,
  TeamFormDialog,
  type TeamRef,
} from '@liveworkspace/explorer/new-team';
import { accountFetch } from '@/lib/explorer/token';
import { renewIdentity } from '@/lib/explorer/new-team';

const teams = createTeamsHost({ fetch: accountFetch });

export default function PricingNewSpace({
  onClose,
  onMade,
}: {
  onClose: () => void;
  onMade: (team: TeamRef) => void | Promise<void>;
}) {
  const made = async (team: TeamRef) => {
    await renewIdentity();
    await onMade(team);
    onClose();
  };
  return (
    <TeamFormDialog
      mode="create"
      word="space"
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

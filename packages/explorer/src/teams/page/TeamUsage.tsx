'use client';

// A team page's Usage tab (liveworkspace/docs/specs/004-index/one-explorer.md "A team's page"). Its own module,
// loaded only with the team card (teams/page/TeamView.tsx), so the usage list, its app logos, the comparison rows and
// the hook that finds the team stay out of the Explorer's first load: the sidebar draws TeamPlan.tsx
// (liveworkspace/docs/specs/010-site/blueprints/site.md "Performance and limits").

import { useSpacesHere } from '@liveworkspace/ui/own-space';
import type { TeamSubscription } from '@liveworkspace/subscription';
import { proOn, useSubscription } from '@liveworkspace/subscription-ui';
import { usageScopeLine } from '@liveworkspace/subscription-ui/usage-list';
import { UsageCard } from '../../explorer/space-tabs/UsageCard';

/** The space (null: the reader's own) as the subscription service has it (tier, seats, limits and usage), for its page's Usage tab: null with
 *  Pro off, until the service answers, or for a team it doesn't list yet. */
export function useTeamSubscription(teamId: string | null) {
  const load = useSubscription();
  if (!proOn() || load.status !== 'ready') return null;
  if (teamId === null) return load.me.personal;
  return load.me.teams.find((t) => t.teamId === teamId) ?? null;
}

/** A team page's Usage tab: its usage against its limits, the card My Work's Usage tab draws too. */
export function TeamUsage({ teamId }: { teamId: string | null }) {
  const ownRole = useSpacesHere().own?.role;
  const team = useTeamSubscription(teamId);
  if (!team) return null;
  const { role = ownRole ?? 'admin', paidBy } = team as Partial<TeamSubscription>;
  const admin = role === 'admin';
  return (
    <UsageCard
      summary={team}
      line={usageScopeLine(team)}
      space={team.tier}
      // Paid by its organisation: nothing to buy here.
      upgrade={paidBy ? null : admin ? 'upgrade' : 'ask'}
    />
  );
}

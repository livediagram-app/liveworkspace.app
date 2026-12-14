'use client';

// A space's tier marks (one-explorer.md "Pro"): the Free Plan pill and the Pro badge after a space's name, and the
// hooks behind them. Kept apart from TeamPlan.tsx so My Work's header, in the Explorer's first load, carries no upgrade
// flow (site.md "Performance and limits").

import { TIER_NAMES } from '@liveworkspace/subscription';
import { ProBadge, proOn, useSubscription } from '@liveworkspace/subscription-ui';

/** The team's tier, for its page's header pill ("Free Plan", "Pro"): null with Pro off or until the service answers. */
export function useTeamTier(teamId: string): string | null {
  const load = useSubscription();
  if (!proOn() || load.status !== 'ready') return null;
  const team = load.me.teams.find((t) => t.teamId === teamId);
  return team ? TIER_NAMES[team.tier] : null;
}

/** Whether a space is on a paid tier, for the Pro badge after its name: My Work (`null`) on the person's own Pro, a
 *  team on Pro for Teams. False with Pro off, until the service answers, or for a team it doesn't list yet. */
function useSpacePro(teamId: string | null): boolean {
  const load = useSubscription();
  if (!proOn() || load.status !== 'ready') return false;
  if (teamId === null) return load.me.personal.tier !== 'free';
  const team = load.me.teams.find((t) => t.teamId === teamId);
  return !!team && team.tier !== 'free';
}

/** Whether a space is on Free (My Work for `null`): false with Pro off or until the service answers. */
export function useSpaceFree(teamId: string | null): boolean {
  const load = useSubscription();
  if (!proOn() || load.status !== 'ready') return false;
  if (teamId === null) return load.me.personal.tier === 'free';
  const team = load.me.teams.find((t) => t.teamId === teamId);
  return !!team && team.tier === 'free';
}

/** A space page's header plan: the "Free Plan" pill on Free, the Pro badge on a paid tier, nothing with Pro off. */
export function SpacePlanBadge({ teamId }: { teamId: string | null }) {
  const free = useSpaceFree(teamId);
  if (!free) return <SpaceProBadge teamId={teamId} size="md" />;
  return (
    <span
      data-space-free-plan=""
      className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600 ring-1 ring-slate-200 dark:bg-slate-700 dark:text-slate-300 dark:ring-slate-600"
    >
      <span className="text-optical-line">Free Plan</span>
    </span>
  );
}

/** The Pro badge after a paid space's name (a team's page header, the sidebar, Home's Spaces); nothing otherwise. */
export function SpaceProBadge({
  teamId,
  size = 'sm',
}: {
  teamId: string | null;
  size?: 'sm' | 'md';
}) {
  return useSpacePro(teamId) ? (
    <ProBadge form="solid" size={size} label="Pro" className="shrink-0" />
  ) : null;
}

'use client';

// The team's plan on its page (liveworkspace/docs/specs/019-subscription/subscription.md "A team's page in the
// Explorer"): the tier, and the one action whoever is looking may take, where the team is run. It loads with the team
// card, and is nothing with Pro off, without a subscription provider, or until the service has answered.

import { useState } from 'react';
import { TIER_NAMES, type OwnerScope } from '@liveworkspace/subscription';
import {
  billingErrorMessage,
  ProBadge,
  proOn,
  seatsCatchingUp,
  useBilling,
  useSubscription,
  useUpgrade,
} from '@liveworkspace/subscription-ui';
import { Button, Spinner, usePageRestore } from '@liveworkspace/ui';
import { useTeams } from './context';
import { useSpaceFree, useTeamTier, SpacePlanBadge, SpaceProBadge } from './plan-badge';

// The light tier marks live in plan-badge.tsx, so a page's header needs no upgrade flow to draw them.
export { useSpaceFree, useTeamTier, SpacePlanBadge, SpaceProBadge };

/** `card` is the People tab's side card (a title over the tier, its line and its action); `row` the panel's band. */
export function TeamPlan({ teamId, look = 'row' }: { teamId: string; look?: 'row' | 'card' }) {
  const load = useSubscription();
  const upgrade = useUpgrade();
  const billing = useBilling();
  const { organisations } = useTeams();
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Back from the portal brings the page as it was left: the button is let go (busy-buttons.md).
  usePageRestore(() => setOpening(false));
  if (!proOn() || load.status !== 'ready') return null;
  const team = load.me.teams.find((t) => t.teamId === teamId);
  if (!team) return null;
  const owner = `t:${teamId}` as OwnerScope;
  const free = team.tier === 'free';
  const admin = team.role === 'admin';
  // Paid by its organisation (subscription.md "Organisations"): no checkout or portal of its own.
  const paidBy = team.paidBy
    ? (organisations.find((o) => o.id === team.paidBy)?.name ?? 'its organisation')
    : null;
  const paidLine = paidBy ? `Pro, paid by ${paidBy}.` : null;
  const portal = () => {
    if (!billing) return;
    setOpening(true);
    setError(null);
    billing.portal(owner).catch((failure: unknown) => {
      setOpening(false);
      setError(billingErrorMessage(failure));
    });
  };
  const action = paidBy ? null : free ? (
    admin ? (
      <Button size="sm" onClick={() => upgrade.openUpgrade({ owner })}>
        Upgrade Team
      </Button>
    ) : (
      <Button variant="secondary" size="sm" onClick={() => upgrade.openAskAdmin({ owner })}>
        Ask an Admin
      </Button>
    )
  ) : admin && billing ? (
    <Button variant="secondary" size="sm" busy={opening} onClick={portal}>
      {opening ? <Spinner /> : null}
      Manage Billing
    </Button>
  ) : null;
  if (look === 'card') {
    return (
      <section
        aria-labelledby="team-plan"
        data-team-plan={team.tier}
        className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800"
      >
        <div className="flex items-center justify-between gap-3">
          <h2
            id="team-plan"
            className="m-0 text-[15px] font-semibold text-slate-900 dark:text-slate-100"
          >
            Plan
          </h2>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
            {free ? null : <ProBadge form="solid" size="sm" />}
            {TIER_NAMES[team.tier]}
            {free ? null : ` · ${team.seats} ${team.seats === 1 ? 'seat' : 'seats'}`}
          </span>
        </div>
        {seatsCatchingUp(team) ? (
          <p className="m-0 text-[13px] leading-normal text-slate-600 dark:text-slate-300">
            {seatsCatchingUp(team)}.
          </p>
        ) : null}
        {free ? (
          <p className="m-0 text-[13px] leading-normal text-slate-600 dark:text-slate-300">
            Pro for Teams raises the team’s limits.
          </p>
        ) : null}
        {paidLine ? (
          <p
            data-team-paid-by=""
            className="m-0 text-[13px] leading-normal text-slate-600 dark:text-slate-300"
          >
            <bdi>{paidLine}</bdi>
          </p>
        ) : null}
        {error ? (
          <p role="alert" className="m-0 text-xs text-red-600 dark:text-red-400">
            {error}
          </p>
        ) : null}
        {action ? <div className="flex [&>*]:w-full">{action}</div> : null}
      </section>
    );
  }
  return (
    <div
      data-team-plan={team.tier}
      className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-slate-200 px-4 py-3 dark:border-slate-700"
    >
      <div className="flex min-w-0 flex-col gap-0.5">
        <p className="flex items-center gap-2 text-sm font-medium text-slate-900 dark:text-slate-100">
          {free ? null : <ProBadge form="solid" size="sm" />}
          <span>
            {TIER_NAMES[team.tier]}
            {free ? ' Plan' : ` · ${team.seats} ${team.seats === 1 ? 'seat' : 'seats'}`}
          </span>
        </p>
        {free ? (
          <p className="text-xs leading-normal text-slate-500 dark:text-slate-400">
            Pro for Teams raises the team’s limits.
          </p>
        ) : null}
        {paidLine ? (
          <p className="text-xs leading-normal text-slate-500 dark:text-slate-400">
            <bdi>{paidLine}</bdi>
          </p>
        ) : null}
        {error ? (
          <p role="alert" className="text-xs text-red-600 dark:text-red-400">
            {error}
          </p>
        ) : null}
      </div>
      {action}
    </div>
  );
}

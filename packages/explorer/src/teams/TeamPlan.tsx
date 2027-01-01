'use client';

// A space's plan on its page (liveworkspace/docs/specs/019-subscription/subscription.md "A team's page in the
// Explorer"): the tier, and the one action whoever is looking may take, where the team is run. It loads with the team
// card, and is nothing with Pro off, without a subscription provider, or until the service has answered.

import { useState } from 'react';
import { TIER_NAMES } from '@liveworkspace/subscription';
import {
  BillingDialog,
  billingErrorMessage,
  mayManageBilling,
  mayOpenBilling,
  payerLine,
  payerNotice,
  PayerNotice,
  ProBadge,
  proOn,
  seatsCatchingUp,
  spacesOf,
  UPGRADE_LABEL,
  useBilling,
  useSubscription,
  useUpgrade,
} from '@liveworkspace/subscription-ui';
import { Button, Spinner, usePageRestore } from '@liveworkspace/ui';
import { useTeams } from './context';
import { useSpaceFree, SpacePlanBadge, SpaceProBadge } from './plan-badge';

// The light tier marks live in plan-badge.tsx, so a page's header needs no upgrade flow to draw them.
export { useSpaceFree, SpacePlanBadge, SpaceProBadge };

const PRO_LINE = 'Pro makes room for more people and raises the space’s limits.';

/** `card` is the People tab's side card (a title over the tier, its line and its action); `row` the panel's band. */
export function TeamPlan({
  teamId,
  look = 'row',
}: {
  /** The space, or null for the person's own My Work. */
  teamId: string | null;
  look?: 'row' | 'card';
}) {
  const load = useSubscription();
  const upgrade = useUpgrade();
  const billing = useBilling();
  const { organisations } = useTeams();
  const [opening, setOpening] = useState(false);
  const [managing, setManaging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Back from the portal brings the page as it was left: the button is let go (busy-buttons.md).
  usePageRestore(() => setOpening(false));
  if (!proOn() || load.status !== 'ready') return null;
  const space = spacesOf(load.me).find((s) => s.teamId === teamId);
  if (!space) return null;
  const { owner, admin, summary: team } = space;
  const free = team.tier === 'free';
  // Paid by its organisation (subscription.md "Organisations"): no checkout or portal of its own.
  const paidBy = space.paidBy
    ? (organisations.find((o) => o.id === space.paidBy)?.name ?? 'its organisation')
    : null;
  const paidLine = paidBy ? `Pro, paid by ${paidBy}.` : null;
  const leave = (how: 'portal' | 'checkout') => {
    if (!billing) return;
    setOpening(true);
    setError(null);
    billing[how](owner).catch((failure: unknown) => {
      setOpening(false);
      setError(billingErrorMessage(failure));
    });
  };
  const action = paidBy ? null : free ? (
    admin ? (
      <Button size="sm" onClick={() => upgrade.openUpgrade({ owner })}>
        {UPGRADE_LABEL}
      </Button>
    ) : (
      <Button variant="secondary" size="sm" onClick={() => upgrade.openAskAdmin({ owner })}>
        Ask an Admin
      </Button>
    )
  ) : mayManageBilling(team, admin) && billing ? (
    <Button variant="secondary" size="sm" busy={opening} onClick={() => leave('portal')}>
      {opening ? <Spinner /> : null}
      Manage Billing
    </Button>
  ) : mayOpenBilling(team, admin) && billing ? (
    <Button
      variant="secondary"
      size="sm"
      onPointerEnter={() => void BillingDialog.preload()}
      onClick={() => setManaging(true)}
    >
      Manage Billing
    </Button>
  ) : null;
  const dialog = managing ? (
    <BillingDialog owner={owner} name={space.name} paid={team} onClose={() => setManaging(false)} />
  ) : null;
  // Whose card pays, and what an admin can do once somebody else's stops (subscription.md "Whose card pays").
  const pays = paidBy ? null : payerLine(team, { admin });
  const notice =
    !paidBy && admin && payerNotice(team, team.graceEnds) ? (
      <PayerNotice
        paid={team}
        graceEnds={team.graceEnds}
        name={space.name}
        busy={opening}
        onAddCard={billing ? () => leave('checkout') : null}
      />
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
            {PRO_LINE}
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
        {pays ? (
          <p
            data-team-payer={team.payer?.who}
            className="m-0 text-[13px] leading-normal text-slate-600 dark:text-slate-300"
          >
            <bdi>{pays}.</bdi>
          </p>
        ) : null}
        {notice}
        {error ? (
          <p role="alert" className="m-0 text-xs text-red-600 dark:text-red-400">
            {error}
          </p>
        ) : null}
        {action ? <div className="flex [&>*]:w-full">{action}</div> : null}
        {dialog}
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
          <p className="text-xs leading-normal text-slate-500 dark:text-slate-400">{PRO_LINE}</p>
        ) : null}
        {paidLine ? (
          <p className="text-xs leading-normal text-slate-500 dark:text-slate-400">
            <bdi>{paidLine}</bdi>
          </p>
        ) : null}
        {pays ? (
          <p
            data-team-payer={team.payer?.who}
            className="text-xs leading-normal text-slate-500 dark:text-slate-400"
          >
            <bdi>{pays}.</bdi>
          </p>
        ) : null}
        {error ? (
          <p role="alert" className="text-xs text-red-600 dark:text-red-400">
            {error}
          </p>
        ) : null}
      </div>
      {action}
      {notice ? <div className="basis-full">{notice}</div> : null}
      {dialog}
    </div>
  );
}

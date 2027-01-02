'use client';

// An organisation's Billing tab (its admins', with Pro on): its subscription, Subscribe or Manage Billing, "Pro for",
// and each covered team's seats and cost with the total (subscription.md "Organisations"). Before it subscribes, the
// table is the teams the subscription will take, and under Chosen teams each team's switch to include it, since the
// Teams tab shows no switch until then (Work Tracker 1754).

import { useState } from 'react';
import { formatPrice, TIER_NAMES, type OrganisationBilling } from '@liveworkspace/subscription';
import {
  BillingDialog,
  billingErrorMessage,
  mayManageBilling,
  mayOpenBilling,
  payerLine,
  PayerNotice,
  TermsConsent,
  useBilling,
} from '@liveworkspace/subscription-ui';
import { Button, Switch, usePageRestore } from '@liveworkspace/ui';
import { Callout } from '@liveworkspace/ui/callout';
import { MUTED, SKELETON } from '../ui/classes';
import { ProFor } from './TeamsTab';
import { OrgList, OrgRow, Tile } from './org-list';

export function BillingTab({
  organisationId,
  billing,
  failed = false,
  onRetry = () => {},
  onCoverage,
}: {
  organisationId: string;
  billing: OrganisationBilling | null;
  /** It could not be read (`billing` is null), and the way to read it again. */
  failed?: boolean;
  onRetry?: () => void;
  onCoverage: (change: { all: boolean } | { team: string; on: boolean }) => Promise<void>;
}) {
  const host = useBilling();
  const [opening, setOpening] = useState(false);
  const [managing, setManaging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Back from the checkout or the portal brings the page as it was left: the button is let go (busy-buttons.md).
  usePageRestore(() => setOpening(false));
  if (!billing && failed)
    return (
      <Callout
        tone="error"
        size="md"
        role="alert"
        action={{ label: 'Try Again', onSelect: onRetry }}
      >
        Couldn’t load its billing.
      </Callout>
    );
  if (!billing)
    return (
      <div className="flex flex-col gap-3" aria-busy>
        <span className={`h-6 w-48 ${SKELETON}`} />
        <span className={`h-32 w-full ${SKELETON}`} />
      </div>
    );
  const subscribed = billing.tier === 'pro';
  const money = (amount: number) => formatPrice(amount, billing.currency);
  const leave = (kind: 'checkout' | 'portal') => {
    if (!host) return;
    setOpening(true);
    setError(null);
    host[kind](`o:${organisationId}`).catch((failure: unknown) => {
      setOpening(false);
      setError(billingErrorMessage(failure));
    });
  };
  // Subscribed: the teams it pays for. Before that: the teams it will, and every team to choose from under Chosen.
  // Chosen teams: every team, each with its switch, before and after subscribing (owner, 2026-12-12: Pro is turned
  // on or off for a team here only, never on the Teams tab).
  const choosing = !billing.allTeams;
  // Choosing teams, every team is listed with its switch, subscribed or not, so a team can be added after subscribing.
  const listed = choosing
    ? billing.teams
    : subscribed
      ? billing.teams.filter((t) => t.covered)
      : billing.teams.filter((t) => t.chosen);
  const pays = payerLine(billing, { admin: true, what: 'this organisation' });
  return (
    <div className="flex flex-col gap-4" data-organisation-billing={billing.tier}>
      <section
        className={`relative isolate overflow-hidden rounded-2xl p-5 ring-1 ${subscribed ? 'bg-gradient-to-br from-brand-600 via-brand-700 to-indigo-800 text-white ring-white/10' : 'bg-gradient-to-br from-brand-50 via-white to-indigo-50 ring-brand-200/70 dark:from-brand-500/15 dark:via-slate-800 dark:to-indigo-500/10 dark:ring-brand-400/25'}`}
      >
        <div
          aria-hidden
          className={`pointer-events-none absolute -right-16 -top-24 -z-10 size-60 rounded-full blur-3xl ${subscribed ? 'bg-fuchsia-400/30' : 'bg-brand-300/30 dark:bg-brand-500/20'}`}
        />
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex min-w-0 flex-col gap-1">
            <h2
              className={`m-0 text-[12px] font-semibold uppercase tracking-wider ${subscribed ? 'text-white/75' : 'text-brand-700 dark:text-brand-300'}`}
            >
              {subscribed ? TIER_NAMES.pro : 'Free Plan'}
            </h2>
            <p className="m-0 flex items-baseline gap-2">
              <span
                className={`text-[32px] font-semibold leading-none tracking-tight tabular-nums ${subscribed ? '' : 'text-slate-900 dark:text-slate-100'}`}
              >
                {money(subscribed ? billing.amount : billing.unitAmount)}
              </span>
              <span className={`text-[13px] ${subscribed ? 'text-white/75' : MUTED}`}>
                {subscribed ? 'a month' : 'a member a month'}
              </span>
            </p>
            <p className={`m-0 text-[13px] ${subscribed ? 'text-white/80' : MUTED}`}>
              {subscribed
                ? `${billing.seats} ${billing.seats === 1 ? 'seat' : 'seats'} at ${money(billing.unitAmount)} a month: ${money(billing.amount)} a month in all.`
                : `One subscription for the teams you choose: ${money(billing.unitAmount)} for each person a month, ${billing.seats} ${billing.seats === 1 ? 'seat' : 'seats'} now.`}
            </p>
            {pays ? (
              <p
                data-organisation-payer={billing.payer?.who}
                className="m-0 text-[13px] text-white/80"
              >
                <bdi>{pays}.</bdi>
              </p>
            ) : null}
            {/* What Subscribe agrees to, before the checkout (subscription.md "The terms before payment"). */}
            {host && !subscribed ? (
              <TermsConsent className={`text-xs ${MUTED}`} admins="organisation" />
            ) : null}
            {error ? (
              <p
                role="alert"
                className={`m-0 text-xs ${subscribed ? 'text-red-200' : 'text-red-600 dark:text-red-400'}`}
              >
                {error}
              </p>
            ) : null}
          </div>
          {host ? (
            subscribed ? (
              mayManageBilling(billing, true) || mayOpenBilling(billing, true) ? (
                <button
                  type="button"
                  disabled={opening}
                  onClick={() =>
                    mayManageBilling(billing, true) ? leave('portal') : setManaging(true)
                  }
                  className="inline-flex h-9 shrink-0 cursor-pointer items-center rounded-lg bg-white px-4 text-[13px] font-semibold text-brand-800 shadow-sm transition duration-micro hover:bg-brand-50 disabled:opacity-60"
                >
                  {opening ? 'Opening…' : 'Manage Billing'}
                </button>
              ) : null
            ) : (
              <Button size="sm" busy={opening} onClick={() => leave('checkout')}>
                Subscribe
              </Button>
            )
          ) : null}
        </div>
      </section>
      {managing ? (
        <BillingDialog
          owner={`o:${organisationId}`}
          name={billing.name}
          paid={billing}
          organisation
          onClose={() => setManaging(false)}
          onCancelled={onRetry}
        />
      ) : null}
      {/* Somebody else's card paid, and is not charged again (subscription.md "Whose card pays"). */}
      <PayerNotice
        paid={billing}
        organisation
        name={billing.name}
        busy={opening}
        onAddCard={host ? () => leave('checkout') : null}
      />
      <ProFor
        allTeams={billing.allTeams}
        onChange={(all) => void onCoverage({ all })}
        later={!subscribed}
      />
      <OrgList
        label={subscribed ? 'Teams on Pro' : 'Teams it will cover'}
        summary={
          <>
            {listed.length} {listed.length === 1 ? 'team' : 'teams'} · {billing.seats}{' '}
            {billing.seats === 1 ? 'seat' : 'seats'}
          </>
        }
        footer={
          <div className="flex items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/70 px-4 py-3 dark:border-slate-700 dark:bg-slate-900/30">
            <span className="text-[13px] font-semibold text-slate-900 dark:text-slate-100">
              Total
              <span className={`ml-2 font-normal tabular-nums ${MUTED}`}>
                {billing.seats} {billing.seats === 1 ? 'seat' : 'seats'}
              </span>
            </span>
            <span className="text-[15px] font-semibold tabular-nums text-slate-900 dark:text-slate-100">
              {money(billing.amount)}
              <span className={`ml-1 text-[12px] font-normal ${MUTED}`}>a month</span>
            </span>
          </div>
        }
      >
        {listed.map((team) => (
          <OrgRow
            key={team.teamId}
            data-organisation-billing-team={team.teamId}
            tile={<Tile name={team.name} colourKey={team.teamId} />}
            title={<bdi>{team.name}</bdi>}
            facts={
              <span className="tabular-nums">
                {team.members} {team.members === 1 ? 'member' : 'members'} · {team.seats}{' '}
                {team.seats === 1 ? 'seat' : 'seats'}
                {team.paysItself ? ' · Pays itself until its period ends' : ''}
              </span>
            }
            status={
              choosing && !team.chosen && !team.covered ? (
                <span className={`text-[13px] ${MUTED}`}>Not included</span>
              ) : (
                <span className="text-[13.5px] font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                  {money(team.seats * billing.unitAmount)}
                </span>
              )
            }
            actions={
              choosing ? (
                <Switch
                  size="sm"
                  label={`Include ${team.name}`}
                  checked={team.chosen}
                  onChange={(on) => void onCoverage({ team: team.teamId, on })}
                />
              ) : null
            }
          />
        ))}
      </OrgList>
      <p className={`m-0 text-[13px] ${MUTED}`}>
        Someone in several Pro teams counts once. A team that pays for itself keeps what it paid
        for, and moves on to the organisation when that ends.
      </p>
    </div>
  );
}

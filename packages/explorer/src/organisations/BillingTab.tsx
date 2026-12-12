'use client';

// An organisation's Billing tab (its admins', with Pro on): its subscription, Subscribe or Manage Billing, "Pro for",
// and each covered team's seats and cost with the total (subscription.md "Organisations"). Before it subscribes, the
// table is the teams the subscription will take, and under Chosen teams each team's switch to include it, since the
// Teams tab shows no switch until then (Work Tracker 1754).

import { useState } from 'react';
import { formatPrice, TIER_NAMES, type OrganisationBilling } from '@liveworkspace/subscription';
import { billingErrorMessage, useBilling } from '@liveworkspace/subscription-ui';
import { Button, Switch } from '@liveworkspace/ui';
import { LIST_CARD, MUTED, SKELETON } from '../ui/classes';
import { ProFor } from './TeamsTab';
import { TD, TH } from './styles';

export function BillingTab({
  organisationId,
  billing,
  onCoverage,
}: {
  organisationId: string;
  billing: OrganisationBilling | null;
  onCoverage: (change: { all: boolean } | { team: string; on: boolean }) => Promise<void>;
}) {
  const host = useBilling();
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!billing)
    return (
      <div className="flex flex-col gap-3" aria-busy>
        <span className={`h-6 w-48 ${SKELETON}`} />
        <span className={`h-32 w-full ${SKELETON}`} />
      </div>
    );
  const subscribed = billing.tier === 'team';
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
  const choosing = !subscribed && !billing.allTeams;
  const listed = subscribed
    ? billing.teams.filter((t) => t.covered)
    : choosing
      ? billing.teams
      : billing.teams.filter((t) => t.chosen);
  return (
    <div className="flex flex-col gap-4" data-organisation-billing={billing.tier}>
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 className="m-0 text-[15px] font-semibold text-slate-900 dark:text-slate-100">
            {subscribed ? TIER_NAMES.team : 'Free Plan'}
          </h2>
          <p className={`m-0 text-[13px] ${MUTED}`}>
            {subscribed
              ? `${billing.seats} ${billing.seats === 1 ? 'seat' : 'seats'} at ${money(billing.unitAmount)} a month: ${money(billing.amount)} a month in all.`
              : `One subscription for the teams you choose: ${money(billing.unitAmount)} a seat a month, ${billing.seats} ${billing.seats === 1 ? 'seat' : 'seats'} now.`}
          </p>
          {error ? (
            <p role="alert" className="m-0 text-xs text-red-600 dark:text-red-400">
              {error}
            </p>
          ) : null}
        </div>
        {host ? (
          <Button
            size="sm"
            busy={opening}
            onClick={() => leave(subscribed ? 'portal' : 'checkout')}
          >
            {subscribed ? 'Manage Billing' : 'Subscribe'}
          </Button>
        ) : null}
      </section>
      <ProFor
        allTeams={billing.allTeams}
        onChange={(all) => void onCoverage({ all })}
        later={!subscribed}
      />
      <div className={`${LIST_CARD} relative overflow-x-auto`}>
        <table className="w-full min-w-[28rem] border-collapse max-sm:min-w-0 text-sm">
          <thead className="border-b border-slate-100 dark:border-slate-700/60">
            <tr>
              <th scope="col" className={TH}>
                Team
              </th>
              <th scope="col" className={TH}>
                Members
              </th>
              <th scope="col" className={TH}>
                Seats
              </th>
              <th scope="col" className={`${TH} text-right`}>
                A month
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60">
            {listed.map((team) => (
              <tr key={team.teamId} data-organisation-billing-team={team.teamId}>
                <td className={`${TD} font-medium text-slate-900 dark:text-slate-100`}>
                  {choosing ? (
                    <span className="mr-2.5 inline-flex align-middle">
                      <Switch
                        size="sm"
                        label={`Include ${team.name}`}
                        checked={team.chosen}
                        onChange={(on) => void onCoverage({ team: team.teamId, on })}
                      />
                    </span>
                  ) : null}
                  <bdi>{team.name}</bdi>
                  {team.paysItself ? (
                    <span className={`ml-2 text-xs ${MUTED}`}>
                      Pays itself until its period ends
                    </span>
                  ) : null}
                </td>
                <td className={`${TD} tabular-nums ${MUTED}`}>{team.members}</td>
                <td className={`${TD} tabular-nums ${MUTED}`}>{team.seats}</td>
                <td className={`${TD} text-right tabular-nums`}>
                  {money(team.seats * billing.unitAmount)}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot className="border-t border-slate-200 dark:border-slate-700">
            <tr>
              <th scope="row" className={`${TD} text-left font-semibold`} colSpan={2}>
                Total
              </th>
              <td className={`${TD} font-semibold tabular-nums`}>{billing.seats}</td>
              <td className={`${TD} text-right font-semibold tabular-nums`}>
                {money(billing.amount)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
      <p className={`m-0 text-[13px] ${MUTED}`}>
        Someone in several Pro teams counts once. A team that pays for itself keeps what it paid
        for, and moves on to the organisation when that ends.
      </p>
    </div>
  );
}

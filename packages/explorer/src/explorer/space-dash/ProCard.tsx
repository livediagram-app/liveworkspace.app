'use client';

// Upgrade to Pro on a Free space's Dashboard (liveworkspace/docs/specs/004-index/one-explorer.md "A space's Dashboard",
// Work Tracker 1757, design A "slim plan card"): a card the widgets' width under the stats, with the outline Pro badge,
// "Free Plan", one line on what Pro adds, three limits as Free's figure beside the paid tier's, and the one action the
// reader may take, with Not Now beside it. It reads the subscription the page already holds (pro-offer.ts); the only
// request of its own is an organisation's billing, for a Free team's admin who also runs its organisation.

import { useEffect, useState, type MouseEvent } from 'react';
import type { OrganisationBilling } from '@liveworkspace/subscription';
import {
  ProBadge,
  proOn,
  useBilling,
  useSubscription,
  useUpgrade,
} from '@liveworkspace/subscription-ui';
import { Button, buttonClassName } from '@liveworkspace/ui';
import { useTeams } from '../../teams/context';
import { readStored, writeStored } from '../../ui/storage';
import { useBrowserValue } from '../../ui/useChanged';
import type { ExplorerView } from '../../views';
import { useExplorer } from '../context';
import { DASH_CARD } from './DashCard';
import {
  DASH_PRO_PLAN,
  DASH_PRO_SNOOZE_DAYS,
  dashProGains,
  dashProKey,
  dashProLine,
  dashProOffer,
  dashProSnoozed,
  dashProTier,
  type DashProOffer,
} from './pro-offer';

export function ProCard({
  team,
  organisationId,
  now,
}: {
  /** The team, or null for My Work. */
  team: string | null;
  /** The team's organisation (its page's read), for an admin who also runs it. */
  organisationId: string | null;
  /** The shared clock; 0 before the page is in the browser, when nothing is drawn. */
  now: number;
}) {
  const load = useSubscription();
  const offer = proOn() ? dashProOffer(load, team) : null;
  const key = dashProKey(team);
  const stored = useBrowserValue(() => readStored(key), null);
  const [dismissed, setDismissed] = useState<string | null>(null);
  const orgBilling = useOrganisationOffer(offer, organisationId);
  if (!offer || !now || dismissed === key || dashProSnoozed(stored, now)) return null;
  // A Free team's admin who runs its organisation: nothing until its billing has answered, so the card never swaps.
  if (orgBilling === 'loading') return null;
  const dismiss = () => {
    writeStored(key, String(Date.now()));
    setDismissed(key);
  };
  return (
    <ProCardBody
      offer={offer}
      organisation={orgBilling === 'none' ? null : orgBilling}
      onDismiss={dismiss}
    />
  );
}

/** For a Free team's admin who runs the team's organisation: the organisation, when it already pays for Pro for Teams
 *  (so the team is one it doesn't cover), `none` otherwise or when the read fails, `loading` while it is out. */
function useOrganisationOffer(
  offer: DashProOffer | null,
  organisationId: string | null,
): OrganisationBilling | 'none' | 'loading' {
  const { organisations } = useTeams();
  const billing = useBilling();
  const runs =
    offer?.kind === 'admin' &&
    organisationId !== null &&
    organisations.some((o) => o.id === organisationId && o.role === 'admin');
  const reader = runs ? billing?.organisations : undefined;
  const [answer, setAnswer] = useState<{
    id: string;
    billing: OrganisationBilling | null;
  } | null>(null);
  useEffect(() => {
    if (!reader || !organisationId) return;
    let live = true;
    reader.organisation(organisationId).then(
      (read) => live && setAnswer({ id: organisationId, billing: read }),
      () => live && setAnswer({ id: organisationId, billing: null }),
    );
    return () => {
      live = false;
    };
  }, [reader, organisationId]);
  if (!reader) return 'none';
  if (answer?.id !== organisationId) return 'loading';
  return answer.billing?.tier === 'team' ? answer.billing : 'none';
}

const GAIN_NOW = 'text-slate-500 dark:text-slate-400';

function ProCardBody({
  offer,
  organisation,
  onDismiss,
}: {
  offer: DashProOffer;
  organisation: OrganisationBilling | null;
  onDismiss: () => void;
}) {
  const upgrade = useUpgrade();
  const { viewHref, navigate } = useExplorer();
  const tier = dashProTier(offer);
  const gains = dashProGains(tier);
  const target = { owner: offer.owner };
  const billingView: ExplorerView | null = organisation
    ? { kind: 'organisation', id: organisation.organisationId, tab: 'billing' }
    : null;
  const line = organisation
    ? `${organisation.name} pays for Pro for Teams. Include this team from its Billing.`
    : dashProLine(offer);
  const action = billingView ? (
    <a
      href={viewHref(billingView)}
      onClick={(e: MouseEvent<HTMLAnchorElement>) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        e.preventDefault();
        navigate(billingView);
      }}
      className={buttonClassName({ size: 'sm', className: 'shrink-0' })}
    >
      Open Billing
    </a>
  ) : offer.kind === 'member' ? (
    <Button
      variant="secondary"
      size="sm"
      className="shrink-0"
      onClick={() => upgrade.openAskAdmin(target)}
    >
      Ask an Admin
    </Button>
  ) : (
    <Button size="sm" className="shrink-0" onClick={() => upgrade.openUpgrade(target)}>
      {offer.kind === 'me' ? 'Upgrade to Pro' : 'Upgrade Team'}
    </Button>
  );
  return (
    <section
      aria-label={offer.kind === 'me' ? 'Upgrade to Pro' : 'Upgrade to Pro for Teams'}
      data-space-dash-pro={organisation ? 'organisation' : offer.kind}
      className={`${DASH_CARD} grid gap-3 @2xl:grid-cols-[minmax(0,1fr)_auto] @2xl:items-center @2xl:gap-x-6 @5xl:grid-cols-[auto_minmax(0,1fr)_auto]`}
    >
      <div className="flex min-w-0 items-start gap-3 @2xl:row-start-1 @2xl:items-center">
        <span className="mt-0.5 flex shrink-0 @2xl:mt-0">
          <ProBadge form="outline" size="sm" decorative />
        </span>
        <div className="flex min-w-0 flex-col gap-0.5">
          <h2 className="m-0 text-[14px] font-semibold leading-5 text-slate-900 dark:text-slate-100">
            {DASH_PRO_PLAN}
          </h2>
          <p className="m-0 text-pretty text-[13px] leading-[18px] text-slate-600 dark:text-slate-300">
            <bdi>{line}</bdi>
          </p>
        </div>
      </div>
      {/* Free's figure beside the paid tier's: a list on a phone, a row of three from 42rem of pane. */}
      <dl
        data-space-dash-pro-gains=""
        className="m-0 flex flex-col divide-y divide-slate-100 rounded-xl bg-slate-50 px-3 @2xl:col-span-2 @2xl:row-start-2 @2xl:flex-row @2xl:divide-y-0 @2xl:bg-transparent @2xl:px-0 @5xl:col-span-1 @5xl:col-start-2 @5xl:row-start-1 @5xl:justify-center dark:divide-slate-700/60 dark:bg-slate-900/40 @2xl:dark:bg-transparent"
      >
        {gains.map((gain) => (
          <div
            key={gain.key}
            data-space-dash-pro-gain={gain.key}
            className="flex min-w-0 items-baseline justify-between gap-3 py-2 @2xl:flex-1 @2xl:flex-col @2xl:items-start @2xl:justify-start @2xl:gap-0.5 @2xl:border-l @2xl:border-slate-200 @2xl:py-0 @2xl:pl-4 @2xl:first:border-l-0 @2xl:first:pl-0 @5xl:flex-none @5xl:first:border-l @5xl:first:pl-4 @2xl:dark:border-slate-700"
          >
            <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">{gain.label}</dt>
            <dd className="m-0 flex items-baseline gap-1.5 whitespace-nowrap text-[13px] tabular-nums">
              <span className={GAIN_NOW}>
                <span className="sr-only">Free: </span>
                {gain.now}
              </span>
              <span aria-hidden className="text-slate-400 dark:text-slate-500">
                →
              </span>
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                <span className="sr-only">, {tier === 'team' ? 'Pro for Teams' : 'Pro'}: </span>
                {gain.then}
              </span>
            </dd>
          </div>
        ))}
      </dl>
      <div className="flex items-center justify-end gap-1.5 @2xl:col-start-2 @2xl:row-start-1 @5xl:col-start-3 @max-2xl:[&>*]:flex-1">
        <Button
          variant="ghost"
          size="sm"
          className="shrink-0"
          aria-label={`Not Now: hide for ${DASH_PRO_SNOOZE_DAYS} days`}
          onClick={onDismiss}
        >
          Not Now
        </Button>
        {action}
      </div>
    </section>
  );
}

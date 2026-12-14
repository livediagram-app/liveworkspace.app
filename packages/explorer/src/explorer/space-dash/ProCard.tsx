'use client';

// Upgrade to Pro on a Free space's Dashboard (liveworkspace/docs/specs/004-index/one-explorer.md "A space's Dashboard",
// Work Tracker 1757, design A "slim plan card"): a card the widgets' width under the stats, with the outline Pro badge,
// "Free Plan", one line on what Pro adds, three limits as Free's figure beside the paid tier's, and the one action the
// reader may take, with Not Now beside it. It reads the subscription the page already holds (pro-offer.ts); the only
// request of its own is an organisation's billing, for a Free team's admin who also runs its organisation.

import { useEffect, useState, type MouseEvent, type ReactNode } from 'react';
import type { OrganisationBilling } from '@liveworkspace/subscription';
import { proOn, useBilling, useSubscription, useUpgrade } from '@liveworkspace/subscription-ui';
import { useTeams } from '../../teams/context';
import type { ExplorerView } from '../../views';
import { useExplorer } from '../context';
import {
  DASH_PRO_PLAN,
  dashProFeatures,
  dashProLine,
  dashProOffer,
  dashProTier,
  type DashProFeature,
  type DashProOffer,
} from './pro-offer';
import { GlobeIcon, SparkleIcon } from '../../ui/icons';
import { HistoryIcon, ImageIcon } from '../../ui/library-icons';

export function ProCard({
  team,
  organisationId,
  now,
  className = '',
  myRole = null,
}: {
  /** The reader's role in the team, from its page's own read (null for My Work or before it). */
  myRole?: 'admin' | 'member' | null;
  /** Where it sits in the widgets' grid. */
  className?: string;
  /** The team, or null for My Work. */
  team: string | null;
  /** The team's organisation (its page's read), for an admin who also runs it. */
  organisationId: string | null;
  /** The shared clock; 0 before the page is in the browser, when nothing is drawn. */
  now: number;
}) {
  const load = useSubscription();
  // `/me` takes a team's role from the sign-in's token, which can be older than the role (a team made or an admin
  // made since): the team's own page read, live, wins when it says admin.
  const read = proOn() ? dashProOffer(load, team) : null;
  const offer =
    read?.kind === 'member' && myRole === 'admin' ? { ...read, kind: 'admin' as const } : read;
  const orgBilling = useOrganisationOffer(offer, organisationId);
  // Always there while the space is on Free (owner, 2026-12-12: no Not Now).
  if (!offer || !now) return null;
  // A team's member who isn't its admin sees no advert (owner, 2026-12-12): only an admin can act on it.
  if (offer.kind === 'member') return null;
  // A Free team's admin who runs its organisation: nothing until its billing has answered, so the card never swaps.
  if (orgBilling === 'loading') return null;
  return (
    <ProCardBody
      offer={offer}
      organisation={orgBilling === 'none' ? null : orgBilling}
      className={className}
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

/** The card's main action: white on its brand ground. */
const ON_BRAND_BUTTON =
  'inline-flex h-9 flex-1 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-white px-4 text-[13px] font-semibold text-brand-800 shadow-sm transition duration-micro hover:bg-brand-50 motion-safe:active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white';

const FEATURE_ICONS: Record<DashProFeature['key'], ReactNode> = {
  history: <HistoryIcon />,
  ai: <SparkleIcon />,
  storage: <ImageIcon />,
  publish: <GlobeIcon />,
};

function ProCardBody({
  offer,
  organisation,
  className,
}: {
  offer: DashProOffer;
  organisation: OrganisationBilling | null;
  className: string;
}) {
  const upgrade = useUpgrade();
  const { viewHref, navigate, onWorkspace } = useExplorer();
  const tier = dashProTier(offer);
  const target = { owner: offer.owner };
  const teamsView: ExplorerView | null = organisation
    ? { kind: 'organisation', id: organisation.organisationId }
    : null;
  const line = organisation
    ? `${organisation.name} pays for Pro for Teams. Include this team from its Teams tab.`
    : dashProLine(offer);
  const action = teamsView ? (
    <a
      href={viewHref(teamsView)}
      onClick={(e: MouseEvent<HTMLAnchorElement>) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        e.preventDefault();
        navigate(teamsView);
      }}
      className={ON_BRAND_BUTTON}
    >
      Open Teams
    </a>
  ) : offer.kind === 'member' ? (
    <button type="button" className={ON_BRAND_BUTTON} onClick={() => upgrade.openAskAdmin(target)}>
      Ask an Admin
    </button>
  ) : (
    <button
      type="button"
      className={ON_BRAND_BUTTON}
      onClick={() => {
        onWorkspace?.('Pro.Upgrade');
        upgrade.openUpgrade(target);
      }}
    >
      {offer.kind === 'me' ? 'Upgrade to Pro' : 'Upgrade Team'}
    </button>
  );
  const features = dashProFeatures(tier);
  return (
    <section
      aria-label={offer.kind === 'me' ? 'Upgrade to Pro' : 'Upgrade to Pro for Teams'}
      data-space-dash-pro={organisation ? 'organisation' : offer.kind}
      className={`relative isolate flex flex-col overflow-hidden rounded-2xl bg-gradient-to-br from-brand-600 via-brand-700 to-indigo-800 p-5 text-white shadow-[0_18px_40px_-18px_color-mix(in_srgb,var(--color-brand-700)_70%,transparent)] ring-1 ring-white/10 ${className}`}
    >
      {/* Light behind it: two soft glows and a faint grid, so it reads as the one card that offers something. */}
      <div
        aria-hidden
        className="pointer-events-none absolute -right-20 -top-24 -z-10 size-64 rounded-full bg-fuchsia-400/30 blur-3xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-28 -left-16 -z-10 size-64 rounded-full bg-sky-400/20 blur-3xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 opacity-[0.08] [background-image:linear-gradient(white_1px,transparent_1px),linear-gradient(90deg,white_1px,transparent_1px)] [background-size:22px_22px] [mask-image:radial-gradient(ellipse_at_top_right,black,transparent_70%)]"
      />
      <div className="flex items-center gap-2">
        <span className="inline-flex h-6 items-center gap-1 rounded-full bg-white/15 px-2.5 text-[11px] font-semibold uppercase tracking-wider ring-1 ring-white/25 backdrop-blur">
          <SparkleIcon />
          <span className="text-optical-centre">{tier === 'team' ? 'Pro for Teams' : 'Pro'}</span>
        </span>
        <span className="ml-auto text-[11.5px] font-medium text-white/70">
          You’re on the {DASH_PRO_PLAN}
        </span>
      </div>
      <h2 className="m-0 mt-4 text-[19px] font-semibold leading-6 tracking-tight">
        {offer.kind === 'me' ? 'Do more with Pro' : 'Take this team further'}
      </h2>
      <p className="m-0 mt-1 text-pretty text-[13px] leading-[18px] text-white/75">
        <bdi>{line}</bdi>
      </p>
      <ul data-space-dash-pro-gains="" className="m-0 mt-4 flex list-none flex-col gap-2.5 p-0">
        {features.map((f) => (
          <li
            key={f.key}
            data-space-dash-pro-gain={f.key}
            className="flex min-w-0 items-center gap-3"
          >
            <span
              aria-hidden
              className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-white/15 ring-1 ring-white/20 [&_svg]:size-4"
            >
              {FEATURE_ICONS[f.key]}
            </span>
            <span className="flex min-w-0 flex-col">
              <span className="truncate text-[13.5px] font-semibold leading-5">{f.title}</span>
              <span className="truncate text-[12px] leading-4 text-white/70">{f.detail}</span>
            </span>
          </li>
        ))}
      </ul>
      <div className="mt-5 flex items-center gap-2 pt-1">{action}</div>
    </section>
  );
}

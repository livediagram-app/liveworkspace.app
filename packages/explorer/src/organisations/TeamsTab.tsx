'use client';

// An organisation's Teams tab (one-explorer.md "An organisation's page"): the directory of its teams, each opened,
// entered or asked to join, and for its admins the row menu and, with Pro on, each team's Pro. While the organisation
// subscribes that is a switch and "Pro for"; before it does (or once its subscription ended) every team reads Free
// (or "Pays itself"), with no switch, and the line under the table points to Billing (Work Tracker 1754).

import { useState } from 'react';
import { Button } from '@liveworkspace/ui';
import { ProBadge } from '@liveworkspace/subscription-ui';
import { dashProFeatures } from '../explorer/space-dash/pro-offer';
import type { OrganisationBilling, OrganisationTeamBilling } from '@liveworkspace/subscription';
import type { OrganisationPage as Page, OrganisationTeam } from '../data/teams';
import { useExplorer } from '../explorer/context';
import { teamFilesView } from '../views';
import { RowMenu } from '../teams/page/PeopleList';
import { FindField } from '../ui/FindField';
import { MUTED } from '../ui/classes';
import { PencilIcon, SparkleIcon, TeamIcon, TrashIcon } from '../ui/icons';
import { SECONDARY_BUTTON } from './styles';
import { namesLine, OrgList, OrgRow, StatusPill, Tile } from './org-list';
import { FreePlanBadge } from '../teams/plan-badge';
import { LazyTeamPicture } from '../teams/lazy-team-logo';

/** A team's Pro Tier, as its row's Pro column shows it: paying for itself, Pro through the organisation's live
 *  subscription, or Free (every team not paying for itself, before the organisation subscribes). */
export type TeamTier = 'pays-itself' | 'pro' | 'free';
export function teamTier(row: OrganisationTeamBilling | undefined, subscribed: boolean): TeamTier {
  if (row?.paysItself && !row.covered) return 'pays-itself';
  return subscribed && row?.covered ? 'pro' : 'free';
}

export function TeamsTab({
  page,
  billing,
  onBilling,
  onAsk,
  onRename,
  onDelete,
}: {
  page: Page;
  billing: OrganisationBilling | null;
  onBilling: () => void;
  onAsk: (team: OrganisationTeam) => Promise<void>;
  onRename: (team: OrganisationTeam) => void;
  onDelete: (team: OrganisationTeam) => void;
}) {
  const { navigate, onWorkspace, viewHref } = useExplorer();
  const [find, setFind] = useState('');
  const admin = page.organisation.myRole === 'admin';
  const needle = find.trim().toLowerCase();
  const shown = page.teams.filter((t) => !needle || t.name.toLowerCase().includes(needle));
  const pro = new Map(billing?.teams.map((t) => [t.teamId, t]) ?? []);
  const coveredCount = billing?.teams.filter((t) => t.covered).length ?? 0;
  // Pro is the organisation's only while its subscription is live: before that the choice is Billing's to make.
  const subscribed = billing?.tier === 'pro';
  // The advert only while a team still reads Free in the Pro column (Work Tracker 1773): never over teams all on Pro.
  const anyFree = page.teams.some((t) => teamTier(pro.get(t.id), subscribed) === 'free');
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <FindField
          label="Find a team"
          value={find}
          onChange={setFind}
          className="w-64 max-sm:w-full"
        />
      </div>
      {page.teams.length === 0 ? (
        <p className={`m-0 text-sm ${MUTED}`}>No teams yet. Make one with New Team.</p>
      ) : (
        <OrgList
          label="Teams"
          data-organisation-teams=""
          summary={
            <>
              {page.teams.length} {page.teams.length === 1 ? 'team' : 'teams'}
              {billing && subscribed ? ` · ${coveredCount} on Pro` : ''}
              {needle ? ` · ${shown.length} shown` : ''}
            </>
          }
        >
          {shown.map((team) => {
            const row = pro.get(team.id);
            const opens = Boolean(team.myRole || admin);
            const open = () => navigate(teamFilesView(team.id));
            return (
              <OrgRow
                key={team.id}
                data-organisation-team={team.id}
                tile={
                  // The team's logo where the person's logo read has it (its own, else its brand kit's), else its
                  // initials (accounts.md "The team's logo").
                  <LazyTeamPicture
                    teamId={team.id}
                    size="list"
                    fallback={<Tile name={team.name} colourKey={team.id} />}
                  />
                }
                title={
                  opens ? (
                    // The name opens it (or enters it, for its organisation's admin): on a phone the row's tap
                    // target, the separate Open or Enter button folded away.
                    <button
                      type="button"
                      onClick={open}
                      className="relative touch-target-y max-w-full cursor-pointer truncate rounded-sm text-left hover:text-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:hover:text-brand-300"
                    >
                      <bdi>{team.name}</bdi>
                    </button>
                  ) : (
                    <bdi>{team.name}</bdi>
                  )
                }
                facts={
                  <>
                    <span className="tabular-nums">
                      {team.memberCount} {team.memberCount === 1 ? 'member' : 'members'}
                    </span>
                    {team.admins.length > 0 ? (
                      <>
                        {' · Run by '}
                        <bdi>{namesLine(team.admins)}</bdi>
                      </>
                    ) : null}
                  </>
                }
                chips={
                  team.myRole ? (
                    <StatusPill tone={team.myRole === 'admin' ? 'admin' : 'neutral'}>
                      {team.myRole === 'admin' ? 'Admin' : 'Member'}
                    </StatusPill>
                  ) : (
                    <span className={`text-xs ${MUTED}`}>Not in it</span>
                  )
                }
                status={
                  // Read only here (owner, 2026-12-12): which teams are Pro is chosen on Billing. Pro is the one Pro
                  // badge used everywhere (owner, 2026-12-12).
                  billing ? (
                    <TierPill
                      tier={teamTier(row, subscribed)}
                      team={team}
                      // A team its own admin may subscribe goes to the pricing page; one the reader can't, or any
                      // while the organisation pays, is turned on in Billing (subscription.md "The Free Plan badge").
                      billing={
                        team.myRole === 'admin' && !subscribed
                          ? null
                          : {
                              href: viewHref({
                                kind: 'organisation',
                                id: page.organisation.id,
                                tab: 'billing',
                              }),
                              open: onBilling,
                            }
                      }
                    />
                  ) : null
                }
                actions={
                  <>
                    <span className={opens ? 'max-sm:hidden' : ''}>
                      <TeamAction team={team} admin={admin} onAsk={onAsk} onOpen={open} />
                    </span>
                    {admin ? (
                      <RowMenu
                        label={`${team.name} options`}
                        rows={[
                          {
                            label: 'Members',
                            icon: <TeamIcon />,
                            run: () => navigate({ kind: 'team', id: team.id, tab: 'people' }),
                          },
                          // A Free team: straight to Billing, where Pro is chosen (owner, 2026-12-12).
                          ...(billing && !row?.covered && !row?.paysItself
                            ? [
                                {
                                  label: 'Upgrade to Pro',
                                  icon: <SparkleIcon />,
                                  run: () => {
                                    onWorkspace?.('Organisation.UpgradeTeam');
                                    onBilling();
                                  },
                                },
                              ]
                            : []),
                          {
                            label: 'Rename Team',
                            icon: <PencilIcon />,
                            run: () => onRename(team),
                          },
                          {
                            label: 'Delete Team',
                            icon: <TrashIcon />,
                            run: () => onDelete(team),
                          },
                        ]}
                      />
                    ) : null}
                  </>
                }
              />
            );
          })}
        </OrgList>
      )}
      {billing && subscribed ? (
        <p className={`m-0 text-[13px] ${MUTED}`} data-organisation-seats="">
          {billing.seats} Pro {billing.seats === 1 ? 'seat' : 'seats'} across {coveredCount}{' '}
          {coveredCount === 1 ? 'team' : 'teams'}. Someone in several Pro teams counts once.{' '}
          <BillingLink onClick={onBilling}>Billing</BillingLink>
        </p>
      ) : billing && anyFree ? (
        <ProAdvert onPlans={onBilling} />
      ) : null}
    </div>
  );
}

/** The Pro column's pill for a team's tier. */
function TierPill({
  tier,
  team,
  billing,
}: {
  tier: TeamTier;
  team: OrganisationTeam;
  billing: { href: string; open: () => void } | null;
}) {
  if (tier === 'pays-itself') return <StatusPill tone="neutral">Pays itself</StatusPill>;
  if (tier === 'pro') return <ProBadge size="md" />;
  return (
    <FreePlanBadge teamId={team.id} name={team.name} canUpgrade look="row" inExplorer={billing} />
  );
}

/** No subscription yet, and a team still Free: what Pro brings, and the way to it (the organisation's Billing tab). */
function ProAdvert({ onPlans }: { onPlans: () => void }) {
  const features = dashProFeatures();
  return (
    <section
      data-organisation-seats="none"
      aria-labelledby="organisation-pro-advert"
      className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-brand-50 via-white to-indigo-50 p-5 ring-1 ring-brand-200/70 dark:from-brand-500/15 dark:via-slate-800 dark:to-indigo-500/10 dark:ring-brand-400/25"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute -right-16 -top-20 size-56 rounded-full bg-brand-300/30 blur-3xl dark:bg-brand-500/20"
      />
      <div className="relative flex flex-wrap items-center gap-5">
        <div className="flex min-w-0 flex-1 basis-72 flex-col gap-1.5">
          <div className="flex items-center gap-2">
            <ProBadge form="solid" size="sm" label="Pro" className="shrink-0" />
            <h3
              id="organisation-pro-advert"
              className="m-0 text-[15px] font-semibold text-slate-900 dark:text-slate-100"
            >
              Give Your Teams Pro
            </h3>
          </div>
          <p className={`m-0 text-[13px] leading-5 ${MUTED}`}>
            One subscription for the organisation covers the teams you choose. Someone in several
            teams counts once.
          </p>
        </div>
        <ul className="relative m-0 grid list-none grid-cols-1 gap-2 p-0 sm:grid-cols-2 basis-full lg:basis-auto lg:flex-[2]">
          {features.map((g) => (
            <li
              key={g.key}
              className="flex min-w-0 flex-col rounded-xl bg-white/80 px-3 py-2 ring-1 ring-slate-200/70 dark:bg-slate-900/40 dark:ring-slate-700"
            >
              <span className="truncate text-[13px] font-semibold text-slate-900 dark:text-slate-100">
                {g.title}
              </span>
              <span className={`truncate text-[11.5px] ${MUTED}`}>{g.detail}</span>
            </li>
          ))}
        </ul>
        <Button size="sm" onClick={onPlans} className="relative shrink-0">
          See Plans
        </Button>
      </div>
    </section>
  );
}

/** The inline link to the organisation's Billing tab. */
function BillingLink({ onClick, children }: { onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="cursor-pointer rounded-sm font-semibold text-brand-700 underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:text-brand-300"
    >
      {children}
    </button>
  );
}

/** A team's one action: Open (yours), Enter (an organisation admin not in it), or Ask to Join (a member). */
function TeamAction({
  team,
  admin,
  onAsk,
  onOpen,
}: {
  team: OrganisationTeam;
  admin: boolean;
  onAsk: (team: OrganisationTeam) => Promise<void>;
  onOpen: () => void;
}) {
  const [busy, setBusy] = useState(false);
  if (team.myRole || admin)
    return (
      <button type="button" className={SECONDARY_BUTTON} onClick={onOpen}>
        {team.myRole ? 'Open' : 'Enter'}
      </button>
    );
  if (team.requested)
    return (
      <button type="button" className={SECONDARY_BUTTON} disabled>
        Requested
      </button>
    );
  return (
    <button
      type="button"
      className={SECONDARY_BUTTON}
      disabled={busy}
      onClick={() => {
        setBusy(true);
        void onAsk(team).finally(() => setBusy(false));
      }}
    >
      Ask to Join
    </button>
  );
}

/** "Pro for" All teams or Chosen teams. Before the organisation subscribes it reads as the choice its subscription
 *  will take: "Pro for, once you subscribe". */
export function ProFor({
  allTeams,
  onChange,
  later = false,
}: {
  allTeams: boolean;
  onChange: (all: boolean) => void;
  later?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-[13px]">
      <span className={MUTED} id="organisation-pro-for">
        {later ? 'Pro for, once you subscribe' : 'Pro for'}
      </span>
      <div
        role="radiogroup"
        aria-labelledby="organisation-pro-for"
        className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-900"
      >
        {[
          { all: true, label: 'All teams' },
          { all: false, label: 'Chosen teams' },
        ].map((choice) => (
          <button
            key={choice.label}
            type="button"
            role="radio"
            aria-checked={allTeams === choice.all}
            onClick={() => allTeams !== choice.all && onChange(choice.all)}
            className={`relative touch-target-y h-8 cursor-pointer rounded-md px-3 font-semibold transition ${
              allTeams === choice.all
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white'
                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            {choice.label}
          </button>
        ))}
      </div>
    </div>
  );
}

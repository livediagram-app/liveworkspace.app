'use client';

// An organisation's page (liveworkspace/docs/specs/004-index/one-explorer.md "An organisation's page", Thomas's
// Option 1): its header (the organisation's badge, name, the reader's role, its teams, people and Pro, and for its
// admins Invite People, New Team and a menu), then its tabs. Teams (the default) is everyone's: a directory of its
// teams, each opened, entered or asked to join; for its admins, each with its Pro switch. People, Billing, Join
// Requests and Audit Log are its admins' (Join Requests also for a team's admins, with the requests for their teams).
// It loads in a chunk of its own, the first time an organisation is opened.

import { lazy, Suspense, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { formatPrice, TIER_NAMES, type OrganisationBilling } from '@liveworkspace/subscription';
import { billingErrorMessage, proOn, useBilling } from '@liveworkspace/subscription-ui';
import { Button, ConfirmDialog } from '@liveworkspace/ui';
import {
  teamErrorMessage,
  type OrganisationPage as Page,
  type OrganisationPerson,
  type OrganisationRequest,
  type OrganisationTeam,
  type TeamMember,
} from '../data/teams';
import { isAbort } from '../data/errors';
import { useExplorer } from '../explorer/context';
import { NotFoundCard } from '../explorer/NotFoundCard';
import { NewTeamDialog } from '../teams/NewTeamDialog';
import { useTeams } from '../teams/context';
import { initialsOf } from '../teams/team-details';
import { deleteCopy } from '../teams/rules';
import { TeamFormDialog } from '../teams/TeamFormDialog';
import { RowMenu } from '../teams/page/PeopleList';
import { FindField } from '../ui/FindField';
import { LIST_CARD, MUTED, SKELETON } from '../ui/classes';
import { OrganisationIcon, PencilIcon, PlusIcon, TeamIcon, TrashIcon } from '../ui/icons';
import { useToast } from '../ui/Toasts';
import { DEFAULT_ORGANISATION_TAB, type OrganisationTab } from '../views';
import {
  AddTeamDialog,
  InvitePeopleDialog,
  MergeDialog,
  RenameOrganisationDialog,
} from './OrganisationDialogs';

const AuditLog = lazy(() =>
  import('../explorer/audit/AuditLog').then((m) => ({ default: m.AuditLog })),
);

export const ORGANISATION_TAB_LABELS: Record<OrganisationTab, string> = {
  teams: 'Teams',
  people: 'People',
  billing: 'Billing',
  requests: 'Join Requests',
  audit: 'Audit Log',
};

const TAB =
  '-mb-px inline-flex h-11 shrink-0 cursor-pointer items-center gap-2 border-b-2 px-3 text-sm max-sm:gap-1.5 max-sm:px-2 font-semibold transition focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-500';
const TAB_ON = 'border-brand-600 text-slate-900 dark:border-brand-400 dark:text-white';
const TAB_OFF =
  'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100';
const SECONDARY_BUTTON =
  'relative touch-target-y inline-flex h-9 cursor-pointer whitespace-nowrap items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-[13px] font-semibold text-slate-800 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700';
const PRIMARY_BUTTON =
  'relative touch-target-y inline-flex h-9 cursor-pointer whitespace-nowrap items-center justify-center gap-1.5 rounded-lg bg-brand-600 px-3.5 text-[13px] font-semibold text-white shadow-sm transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60 max-sm:flex-1 dark:bg-brand-500 dark:hover:bg-brand-600';
const PILL =
  'shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 bg-slate-100 text-slate-600 ring-slate-200 dark:bg-slate-700 dark:text-slate-300 dark:ring-slate-600';
const ADMIN_PILL =
  'shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 bg-brand-50 text-brand-700 ring-brand-200 dark:bg-brand-500/15 dark:text-brand-200 dark:ring-brand-500/40';
const TH = 'px-4 py-2.5 text-left text-xs font-semibold text-slate-500 dark:text-slate-400';
const TD = 'px-4 py-3 align-middle';

type Load =
  { state: 'loading' } | { state: 'found'; page: Page } | { state: 'gone' } | { state: 'unknown' };

/** The organisation's page as accounts has it for the reader, read as it opens and on `reload`. */
function useOrganisation(organisationId: string) {
  const { host } = useTeams();
  const [load, setLoad] = useState<{ id: string; load: Load }>({
    id: organisationId,
    load: { state: 'loading' },
  });
  const [epoch, setEpoch] = useState(0);
  useEffect(() => {
    if (!host?.organisation) return;
    const controller = new AbortController();
    host.organisation(organisationId, controller.signal).then(
      (page) =>
        setLoad({ id: organisationId, load: page ? { state: 'found', page } : { state: 'gone' } }),
      (e: unknown) => {
        if (!isAbort(e)) setLoad({ id: organisationId, load: { state: 'unknown' } });
      },
    );
    return () => controller.abort();
  }, [host, organisationId, epoch]);
  const reload = useCallback(() => setEpoch((n) => n + 1), []);
  const current: Load = !host?.organisation
    ? { state: 'unknown' }
    : load.id === organisationId
      ? load.load
      : { state: 'loading' };
  return [current, reload] as const;
}

/** The organisation's billing, for its admins with Pro on: null until read, or where it can't be. */
function useOrganisationBilling(organisationId: string, admin: boolean) {
  const billing = useBilling();
  const reader = proOn() && admin ? billing?.organisations : undefined;
  const [answer, setAnswer] = useState<{ id: string; billing: OrganisationBilling | null } | null>(
    null,
  );
  const [epoch, setEpoch] = useState(0);
  useEffect(() => {
    if (!reader) return;
    let live = true;
    reader.organisation(organisationId).then(
      (read) => live && setAnswer({ id: organisationId, billing: read }),
      () => live && setAnswer({ id: organisationId, billing: null }),
    );
    return () => {
      live = false;
    };
  }, [reader, organisationId, epoch]);
  const reload = useCallback(() => setEpoch((n) => n + 1), []);
  const current = answer?.id === organisationId ? answer.billing : null;
  return {
    billing: current,
    setBilling: (b: OrganisationBilling) => setAnswer({ id: organisationId, billing: b }),
    reload,
    reader,
  };
}

export function OrganisationPane({
  organisationId,
  tab = DEFAULT_ORGANISATION_TAB,
}: {
  organisationId: string;
  tab?: OrganisationTab;
}) {
  const [load, reload] = useOrganisation(organisationId);
  if (load.state === 'loading') return <OrganisationSkeleton />;
  if (load.state !== 'found') return <OrganisationNotFound />;
  return <OrganisationView page={load.page} tab={tab} reload={reload} />;
}

type Asking =
  | null
  | { kind: 'new-team' }
  | { kind: 'invite' }
  | { kind: 'rename' }
  | { kind: 'add-team' }
  | { kind: 'merge' }
  | { kind: 'rename-team'; team: OrganisationTeam }
  | { kind: 'delete-team'; team: OrganisationTeam };

function OrganisationView({
  page,
  tab,
  reload,
}: {
  page: Page;
  tab: OrganisationTab;
  reload: () => void;
}) {
  const { navigate } = useExplorer();
  const teams = useTeams();
  const toast = useToast();
  const { organisation } = page;
  const admin = organisation.myRole === 'admin';
  const org = useOrganisationBilling(organisation.id, admin);
  const [asking, setAsking] = useState<Asking>(null);
  const pro = proOn() && admin && Boolean(org.reader);
  const tabs: OrganisationTab[] = [
    'teams',
    ...(admin ? (['people'] as const) : []),
    ...(pro ? (['billing'] as const) : []),
    ...(admin || page.requests.length > 0 ? (['requests'] as const) : []),
    ...(admin ? (['audit'] as const) : []),
  ];
  const shown = tabs.includes(tab) ? tab : DEFAULT_ORGANISATION_TAB;
  const go = (next: OrganisationTab) =>
    navigate(
      next === DEFAULT_ORGANISATION_TAB
        ? { kind: 'organisation', id: organisation.id }
        : { kind: 'organisation', id: organisation.id, tab: next },
    );
  // After a change here: the page is read again, and so are the sidebar's teams and the token.
  const changed = () => {
    reload();
    teams.teamsChanged();
  };
  const fail = (error: string) => toast.error(`${organisation.name}: ${teamErrorMessage(error)}`);
  const covered =
    org.billing?.tier === 'team' ? org.billing.teams.filter((t) => t.covered).length : 0;
  const facts = [
    `${page.teams.length} ${page.teams.length === 1 ? 'team' : 'teams'}`,
    `${organisation.people} ${organisation.people === 1 ? 'person' : 'people'}`,
    covered > 0 ? `Pro for ${covered} ${covered === 1 ? 'team' : 'teams'}` : null,
  ].filter((part): part is string => part !== null);

  const deleteTeam = async (team: OrganisationTeam) => {
    setAsking(null);
    // The team's own delete, as from its page: accounts deletes it, and its work goes where the team's does.
    const result = await teams.remove(team.id);
    if (!result.ok) return fail(result.error);
    toast.show(`${team.name} was deleted.`, { tone: 'success' });
    changed();
  };

  return (
    <div className="flex flex-col gap-5" data-organisation-page={organisation.id}>
      <header className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-4 sm:min-w-[18rem] sm:flex-1">
          <span
            aria-hidden
            className="inline-flex size-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-slate-600 to-slate-800 text-xl font-bold text-white shadow-sm max-sm:size-12 max-sm:text-lg dark:from-slate-500 dark:to-slate-700"
          >
            {initialsOf(organisation.name)}
          </span>
          <div className="flex min-w-0 flex-col gap-1">
            <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
              <h1 className="m-0 min-w-0 truncate text-2xl font-semibold tracking-tight text-slate-900 max-sm:text-xl dark:text-slate-100">
                <bdi>{organisation.name}</bdi>
              </h1>
              <span className={admin ? ADMIN_PILL : PILL}>
                <span className="text-optical-line">
                  {admin ? 'Organisation Admin' : 'Organisation Member'}
                </span>
              </span>
            </div>
            <p className={`m-0 truncate text-[13px] ${MUTED}`}>{facts.join(' · ')}</p>
          </div>
        </div>
        {admin ? (
          <div className="flex shrink-0 items-center gap-2 max-sm:flex-wrap">
            <button
              type="button"
              className={`${SECONDARY_BUTTON} max-sm:flex-1`}
              onClick={() => setAsking({ kind: 'invite' })}
            >
              <PlusIcon />
              Invite People
            </button>
            <button
              type="button"
              className={PRIMARY_BUTTON}
              onClick={() => setAsking({ kind: 'new-team' })}
            >
              <PlusIcon />
              New Team
            </button>
            <RowMenu
              label={`${organisation.name} options`}
              rows={[
                {
                  label: 'Rename Organisation',
                  icon: <PencilIcon />,
                  run: () => setAsking({ kind: 'rename' }),
                },
                {
                  label: 'Add a Team',
                  icon: <TeamIcon />,
                  run: () => setAsking({ kind: 'add-team' }),
                },
                {
                  label: 'Merge Into This Organisation',
                  icon: <OrganisationIcon />,
                  run: () => setAsking({ kind: 'merge' }),
                },
              ]}
            />
          </div>
        ) : teams.teams.some((t) => !page.teams.some((own) => own.id === t.id)) ? (
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              className={`${SECONDARY_BUTTON} max-sm:flex-1`}
              onClick={() => setAsking({ kind: 'add-team' })}
            >
              <PlusIcon />
              Add a Team
            </button>
          </div>
        ) : null}
      </header>

      <div
        role="tablist"
        aria-label={organisation.name}
        data-organisation-tabs=""
        className="relative -mx-1 flex gap-1 overflow-x-auto border-b border-slate-200 px-1 pt-1 [scrollbar-width:none] max-sm:gap-0 dark:border-slate-700"
      >
        {tabs.map((t) => {
          const on = t === shown;
          const count =
            t === 'requests' ? page.requests.length : t === 'teams' ? page.teams.length : null;
          return (
            <button
              key={t}
              type="button"
              role="tab"
              id={`organisation-tab-${t}`}
              aria-selected={on}
              aria-controls={`organisation-panel-${t}`}
              tabIndex={on ? 0 : -1}
              data-organisation-tab={t}
              onClick={() => go(t)}
              onKeyDown={(e) => {
                const at = tabs.indexOf(t);
                const next =
                  e.key === 'ArrowRight'
                    ? tabs[(at + 1) % tabs.length]
                    : e.key === 'ArrowLeft'
                      ? tabs[(at - 1 + tabs.length) % tabs.length]
                      : e.key === 'Home'
                        ? tabs[0]
                        : e.key === 'End'
                          ? tabs[tabs.length - 1]
                          : undefined;
                if (!next) return;
                e.preventDefault();
                go(next);
                requestAnimationFrame(() =>
                  document.getElementById(`organisation-tab-${next}`)?.focus(),
                );
              }}
              className={`${TAB} ${on ? TAB_ON : TAB_OFF}`}
            >
              <span className="text-optical-line">{ORGANISATION_TAB_LABELS[t]}</span>
              {count ? (
                <span
                  className={`rounded-full px-1.5 py-px text-[11px] tabular-nums ${
                    on
                      ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300'
                      : 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
                  }`}
                >
                  <span className="text-optical-line">{count.toLocaleString()}</span>
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      <div
        role="tabpanel"
        id={`organisation-panel-${shown}`}
        aria-labelledby={`organisation-tab-${shown}`}
      >
        {shown === 'teams' ? (
          <TeamsTab
            page={page}
            billing={pro ? org.billing : null}
            onBilling={() => go('billing')}
            onCoverage={async (change) => {
              if (!org.reader) return;
              try {
                org.setBilling(await org.reader.organisationCoverage(organisation.id, change));
              } catch (failure) {
                toast.error(billingErrorMessage(failure));
              }
            }}
            onAsk={async (team) => {
              const result = await teams.host?.requestForOrganisation?.(
                organisation.id,
                'join_team',
                team.id,
              );
              if (!result) return;
              if (!result.ok) return fail(result.error);
              toast.show(`Asked to join ${team.name}. Its admins will answer.`, {
                tone: 'success',
              });
              reload();
            }}
            onRename={(team) => setAsking({ kind: 'rename-team', team })}
            onDelete={(team) => setAsking({ kind: 'delete-team', team })}
          />
        ) : shown === 'people' ? (
          <PeopleTab
            page={page}
            onAdmin={async (person, makeAdmin) => {
              const result = await teams.host?.setOrganisationAdmin?.(
                organisation.id,
                person.userId,
                makeAdmin,
              );
              if (!result) return;
              if (!result.ok) return fail(result.error);
              changed();
            }}
          />
        ) : shown === 'billing' ? (
          <BillingTab
            organisationId={organisation.id}
            billing={org.billing}
            onCoverage={async (change) => {
              if (!org.reader) return;
              try {
                org.setBilling(await org.reader.organisationCoverage(organisation.id, change));
              } catch (failure) {
                toast.error(billingErrorMessage(failure));
              }
            }}
          />
        ) : shown === 'requests' ? (
          <RequestsTab
            page={page}
            onAnswer={async (request, accept) => {
              const result = await teams.host?.answerOrganisationRequest?.(
                organisation.id,
                request.id,
                accept,
              );
              if (!result) return;
              if (!result.ok) return fail(result.error);
              toast.show(accept ? 'Accepted.' : 'Refused.', { tone: 'success' });
              changed();
            }}
          />
        ) : (
          <Suspense fallback={null}>
            <AuditLog
              key={`audit-${organisation.id}`}
              teamId={organisation.id}
              teamName={organisation.name}
              members={page.people.map(personAsMember)}
            />
          </Suspense>
        )}
      </div>

      {asking?.kind === 'new-team' ? (
        <NewTeamDialog
          organisation={{ id: organisation.id, name: organisation.name }}
          onClose={() => setAsking(null)}
          onMade={() => {
            org.reload();
            reload();
          }}
        />
      ) : asking?.kind === 'invite' ? (
        <InvitePeopleDialog page={page} onClose={() => setAsking(null)} onSent={reload} />
      ) : asking?.kind === 'rename' ? (
        <RenameOrganisationDialog
          organisation={organisation}
          onClose={() => setAsking(null)}
          onDone={changed}
        />
      ) : asking?.kind === 'add-team' ? (
        <AddTeamDialog
          organisation={organisation}
          page={page}
          onClose={() => setAsking(null)}
          onDone={() => {
            changed();
            org.reload();
          }}
        />
      ) : asking?.kind === 'merge' ? (
        <MergeDialog
          organisation={organisation}
          onClose={() => setAsking(null)}
          onDone={() => {
            changed();
            org.reload();
          }}
        />
      ) : asking?.kind === 'rename-team' ? (
        <TeamFormDialog
          mode="edit"
          initial={{ name: asking.team.name, organisation: null }}
          onClose={() => setAsking(null)}
          onSubmit={async (input) => {
            const result = await teams.update(asking.team.id, { name: input.name });
            if (result.ok) {
              setAsking(null);
              changed();
            }
            return result;
          }}
        />
      ) : asking?.kind === 'delete-team' ? (
        <ConfirmDialog
          open
          title={deleteCopy(asking.team.name).title}
          message={deleteCopy(asking.team.name).message}
          confirmLabel={deleteCopy(asking.team.name).confirm}
          onCancel={() => setAsking(null)}
          onConfirm={() => void deleteTeam(asking.team)}
        />
      ) : null}
    </div>
  );
}

/** Someone in the organisation as the Audit Log's person filter reads a team's member. */
function personAsMember(person: OrganisationPerson): TeamMember {
  return {
    id: person.userId,
    userId: person.userId,
    email: person.email,
    name: person.name,
    role: person.role,
    status: 'joined',
  };
}

// ---------- Teams ----------

function TeamsTab({
  page,
  billing,
  onBilling,
  onCoverage,
  onAsk,
  onRename,
  onDelete,
}: {
  page: Page;
  billing: OrganisationBilling | null;
  onBilling: () => void;
  onCoverage: (change: { all: boolean } | { team: string; on: boolean }) => Promise<void>;
  onAsk: (team: OrganisationTeam) => Promise<void>;
  onRename: (team: OrganisationTeam) => void;
  onDelete: (team: OrganisationTeam) => void;
}) {
  const { navigate } = useExplorer();
  const [find, setFind] = useState('');
  const admin = page.organisation.myRole === 'admin';
  const needle = find.trim().toLowerCase();
  const shown = page.teams.filter((t) => !needle || t.name.toLowerCase().includes(needle));
  const pro = new Map(billing?.teams.map((t) => [t.teamId, t]) ?? []);
  const coveredCount = billing?.teams.filter((t) => t.covered).length ?? 0;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <FindField
          label="Find a team"
          value={find}
          onChange={setFind}
          className="w-64 max-sm:w-full"
        />
        {billing ? (
          <ProFor allTeams={billing.allTeams} onChange={(all) => void onCoverage({ all })} />
        ) : null}
      </div>
      {page.teams.length === 0 ? (
        <p className={`m-0 text-sm ${MUTED}`}>No teams yet. Make one with New Team.</p>
      ) : (
        <div className={`${LIST_CARD} overflow-x-auto`}>
          <table
            className="w-full min-w-[36rem] border-collapse text-sm"
            data-organisation-teams=""
          >
            <thead className="border-b border-slate-100 dark:border-slate-700/60">
              <tr>
                <th scope="col" className={TH}>
                  Team
                </th>
                <th scope="col" className={`${TH} max-sm:hidden`}>
                  Members
                </th>
                <th scope="col" className={`${TH} max-md:hidden`}>
                  Admins
                </th>
                <th scope="col" className={TH}>
                  You
                </th>
                {billing ? (
                  <th scope="col" className={TH}>
                    Pro
                  </th>
                ) : null}
                <th scope="col" className={TH}>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60">
              {shown.map((team) => {
                const row = pro.get(team.id);
                return (
                  <tr key={team.id} data-organisation-team={team.id}>
                    <td className={`${TD} font-medium text-slate-900 dark:text-slate-100`}>
                      <span className="flex min-w-0 items-center gap-2.5">
                        <span
                          aria-hidden
                          className="inline-flex size-7 shrink-0 items-center justify-center rounded-lg bg-indigo-100 text-[11px] font-bold text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-200"
                        >
                          {initialsOf(team.name)}
                        </span>
                        <bdi className="truncate">{team.name}</bdi>
                      </span>
                    </td>
                    <td className={`${TD} tabular-nums ${MUTED} max-sm:hidden`}>
                      {team.memberCount}
                    </td>
                    <td className={`${TD} ${MUTED} max-md:hidden`}>
                      <bdi>{team.admins.join(', ') || 'None'}</bdi>
                    </td>
                    <td className={TD}>
                      <span className={team.myRole === 'admin' ? ADMIN_PILL : PILL}>
                        <span className="text-optical-line">
                          {team.myRole === 'admin'
                            ? 'Admin'
                            : team.myRole === 'member'
                              ? 'Member'
                              : 'Not in it'}
                        </span>
                      </span>
                    </td>
                    {billing ? (
                      <td className={TD}>
                        {row?.paysItself && !row.covered ? (
                          <span className={PILL}>
                            <span className="text-optical-line">Pays itself</span>
                          </span>
                        ) : (
                          <ProSwitch
                            label={`Pro for ${team.name}`}
                            on={Boolean(row?.covered)}
                            onChange={(on) => void onCoverage({ team: team.id, on })}
                          />
                        )}
                      </td>
                    ) : null}
                    <td className={`${TD} text-right`}>
                      <span className="inline-flex items-center gap-1">
                        <TeamAction
                          team={team}
                          admin={admin}
                          onAsk={onAsk}
                          onOpen={() => navigate({ kind: 'team', id: team.id })}
                        />
                        {admin ? (
                          <RowMenu
                            label={`${team.name} options`}
                            rows={[
                              {
                                label: 'Members',
                                icon: <TeamIcon />,
                                run: () => navigate({ kind: 'team', id: team.id, tab: 'people' }),
                              },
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
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {billing && billing.tier === 'team' ? (
        <p className={`m-0 text-[13px] ${MUTED}`} data-organisation-seats="">
          {billing.seats} Pro {billing.seats === 1 ? 'seat' : 'seats'} across {coveredCount}{' '}
          {coveredCount === 1 ? 'team' : 'teams'}. Someone in several Pro teams counts once.{' '}
          <button
            type="button"
            onClick={onBilling}
            className="cursor-pointer font-semibold text-brand-700 underline-offset-2 hover:underline dark:text-brand-300"
          >
            Billing
          </button>
        </p>
      ) : null}
    </div>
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

function ProFor({ allTeams, onChange }: { allTeams: boolean; onChange: (all: boolean) => void }) {
  return (
    <div className="flex items-center gap-2 text-[13px]">
      <span className={MUTED} id="organisation-pro-for">
        Pro for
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

function ProSwitch({
  label,
  on,
  onChange,
}: {
  label: string;
  on: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={`relative touch-target inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition ${
        on ? 'bg-brand-600 dark:bg-brand-500' : 'bg-slate-300 dark:bg-slate-600'
      }`}
    >
      <span
        aria-hidden
        className={`inline-block size-5 rounded-full bg-white shadow transition-transform ${
          on ? 'translate-x-[1.375rem]' : 'translate-x-0.5'
        }`}
      />
    </button>
  );
}

// ---------- People ----------

function PeopleTab({
  page,
  onAdmin,
}: {
  page: Page;
  onAdmin: (person: OrganisationPerson, admin: boolean) => Promise<void>;
}) {
  const [find, setFind] = useState('');
  const needle = find.trim().toLowerCase();
  const admins = page.people.filter((p) => p.role === 'admin').length;
  const shown = page.people.filter(
    (p) =>
      !needle ||
      (p.name ?? '').toLowerCase().includes(needle) ||
      (p.email ?? '').toLowerCase().includes(needle),
  );
  return (
    <div className="flex flex-col gap-4">
      <FindField
        label="Find a person"
        value={find}
        onChange={setFind}
        className="w-64 max-sm:w-full"
      />
      <div className={`${LIST_CARD} overflow-x-auto`}>
        <table className="w-full min-w-[32rem] border-collapse text-sm" data-organisation-people="">
          <thead className="border-b border-slate-100 dark:border-slate-700/60">
            <tr>
              <th scope="col" className={TH}>
                Person
              </th>
              <th scope="col" className={`${TH} max-sm:hidden`}>
                Teams
              </th>
              <th scope="col" className={TH}>
                Role
              </th>
              <th scope="col" className={TH}>
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60">
            {shown.map((person) => {
              const isAdmin = person.role === 'admin';
              return (
                <tr key={person.userId} data-organisation-person={person.userId}>
                  <td className={TD}>
                    <span className="flex min-w-0 flex-col">
                      <bdi className="truncate font-medium text-slate-900 dark:text-slate-100">
                        {person.name || person.email || 'Someone'}
                      </bdi>
                      {person.name && person.email ? (
                        <span className={`truncate text-xs ${MUTED}`}>{person.email}</span>
                      ) : null}
                    </span>
                  </td>
                  <td className={`${TD} ${MUTED} max-sm:hidden`}>
                    <bdi>{person.teams.map((t) => t.name).join(', ') || 'No team'}</bdi>
                  </td>
                  <td className={TD}>
                    <span className={isAdmin ? ADMIN_PILL : PILL}>
                      <span className="text-optical-line">{isAdmin ? 'Admin' : 'Member'}</span>
                    </span>
                  </td>
                  <td className={`${TD} text-right`}>
                    <button
                      type="button"
                      className={SECONDARY_BUTTON}
                      // The organisation keeps an admin: the last can't step down.
                      disabled={isAdmin && admins <= 1}
                      onClick={() => void onAdmin(person, !isAdmin)}
                    >
                      {isAdmin ? 'Remove Admin' : 'Make Admin'}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ---------- Billing ----------

function BillingTab({
  organisationId,
  billing,
  onCoverage,
}: {
  organisationId: string;
  billing: OrganisationBilling | null;
  onCoverage: (change: { all: boolean }) => Promise<void>;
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
  const covered = billing.teams.filter((t) => t.covered);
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
      <ProFor allTeams={billing.allTeams} onChange={(all) => void onCoverage({ all })} />
      <div className={`${LIST_CARD} overflow-x-auto`}>
        <table className="w-full min-w-[28rem] border-collapse text-sm">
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
            {covered.map((team) => (
              <tr key={team.teamId}>
                <td className={`${TD} font-medium text-slate-900 dark:text-slate-100`}>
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

// ---------- Join Requests ----------

function RequestsTab({
  page,
  onAnswer,
}: {
  page: Page;
  onAnswer: (request: OrganisationRequest, accept: boolean) => Promise<void>;
}) {
  const { viewerId } = useExplorer();
  const words = useMemo(
    () => (request: OrganisationRequest) =>
      request.kind === 'add_team'
        ? `${request.name ?? 'Someone'} asks to add ${request.teamName} to the organisation`
        : `${request.name ?? request.email ?? 'Someone'} asks to join ${request.teamName}`,
    [],
  );
  if (page.requests.length === 0)
    return <p className={`m-0 text-sm ${MUTED}`}>No requests waiting.</p>;
  return (
    <ul className={`${LIST_CARD} divide-y divide-slate-100 dark:divide-slate-700/60`}>
      {page.requests.map((request) => {
        const mine = request.userId === viewerId;
        return (
          <li
            key={request.id}
            data-organisation-request={request.id}
            className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm"
          >
            <span className="min-w-0 flex-1 text-slate-800 dark:text-slate-200">
              <bdi>{words(request)}</bdi>
            </span>
            {mine ? (
              <span className={PILL}>
                <span className="text-optical-line">Waiting</span>
              </span>
            ) : (
              <span className="flex gap-2">
                <button
                  type="button"
                  className={SECONDARY_BUTTON}
                  onClick={() => void onAnswer(request, false)}
                >
                  Refuse
                </button>
                <button
                  type="button"
                  className={PRIMARY_BUTTON}
                  onClick={() => void onAnswer(request, true)}
                >
                  Accept
                </button>
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

// ---------- Loading and not found ----------

function OrganisationSkeleton() {
  return (
    <div className="flex flex-col gap-5" aria-busy data-organisation-loading="">
      <div className="flex items-center gap-4">
        <span className={`size-14 shrink-0 rounded-2xl ${SKELETON}`} />
        <span className="flex flex-1 flex-col gap-2">
          <span className={`h-6 w-48 ${SKELETON}`} />
          <span className={`h-3.5 w-64 ${SKELETON}`} />
        </span>
      </div>
      <span className="h-11 border-b border-slate-200 dark:border-slate-700" />
      <span className={`h-40 w-full ${SKELETON}`} />
    </div>
  );
}

function OrganisationNotFound(): ReactNode {
  return (
    <div data-organisation-not-found="">
      <NotFoundCard title="Organisation not found">
        This organisation doesn’t exist, or you’re in none of its teams.
      </NotFoundCard>
    </div>
  );
}

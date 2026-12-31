'use client';

// An organisation's page (liveworkspace/docs/specs/004-index/one-explorer.md "An organisation's page", Thomas's
// Option 1): its header (the organisation's badge, its logo when it has one, name, the reader's role, its teams, people and Pro, and for its
// admins Invite People, New Team and a menu), then its tabs. Teams (the default) is everyone's: a directory of its
// teams, each opened, entered or asked to join; for its admins, each with its Pro switch. People, Billing, Join
// Requests and Audit Log are its admins' (Join Requests also for a team's admins, with the requests for their teams).
// It loads in a chunk of its own, the first time an organisation is opened.

import { lazy, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { coursesTabShown, coursesToDo, useSpaceCourses } from '../explorer/courses/useSpaceCourses';
import type { OrganisationBilling } from '@liveworkspace/subscription';
import {
  billingErrorMessage,
  proOn,
  useBilling,
  useRefreshSubscription,
} from '@liveworkspace/subscription-ui';
import { ConfirmDialog } from '@liveworkspace/ui';
import { Callout } from '@liveworkspace/ui/callout';
import {
  joinRequestErrorMessage,
  teamErrorMessage,
  type OrganisationPage as Page,
  type OrganisationTeam,
} from '../data/teams';
import { isAbort } from '../data/errors';
import { useExplorer } from '../explorer/context';
import { NotFoundCard } from '../explorer/NotFoundCard';
import { registerControlsSlot } from '../explorer/space-tabs/controls-slot';
import { NewTeamDialog } from '../teams/NewTeamDialog';
import { useTeams } from '../teams/context';
import { initialsOf } from '../teams/team-details';
import { SpaceBadge } from '../teams/SpaceBadge';
import { teamLogoStore } from '../teams/team-logos';
import { deleteCopy } from '../teams/rules';
import { TeamFormDialog } from '../teams/TeamFormDialog';
import { RowMenu } from '../teams/page/PeopleList';
import { MUTED, SKELETON } from '../ui/classes';
import {
  GlobeIcon,
  ImageIcon,
  OrganisationIcon,
  PencilIcon,
  PlusIcon,
  ShieldIcon,
  SparkleIcon,
  TeamIcon,
  TrashIcon,
} from '../ui/icons';
import { useToast } from '../ui/Toasts';
import { DEFAULT_ORGANISATION_TAB, type OrganisationTab } from '../views';
import { AuditTab } from './AuditTab';
import { BillingTab } from './BillingTab';
import { JoinRequestsTab } from './JoinRequestsTab';
import {
  AddTeamDialog,
  InvitePeopleDialog,
  RenameOrganisationDialog,
  teamsToBringIn,
} from './OrganisationDialogs';
import { ImportPeopleDialog } from './ImportPeopleDialog';
import { MergeDialog } from './MergeDialog';
import { PeopleTab } from './PeopleTab';
import { RestrictMembersDialog } from './RestrictMembersDialog';
import { AiInTeamsDialog } from './AiInTeamsDialog';
import { CommunityPublishingDialog } from './CommunityPublishingDialog';
import { ADMIN_PILL, PILL, PRIMARY_BUTTON, SECONDARY_BUTTON, TAB, TAB_OFF, TAB_ON } from './styles';
import { TeamsTab } from './TeamsTab';

// Organisation Logo's dialog, loaded only when it opens.
const SpaceLogoDialog = lazy(() =>
  import('../teams/SpaceLogoDialog').then((m) => ({ default: m.SpaceLogoDialog })),
);

// The Courses tab's code, loaded only when it opens (one-explorer.md "A space's Courses tab").
const SpaceCoursesTab = lazy(() =>
  import('../explorer/courses/SpaceCoursesTab').then((m) => ({ default: m.SpaceCoursesTab })),
);

export const ORGANISATION_TAB_LABELS: Record<OrganisationTab, string> = {
  teams: 'Teams',
  courses: 'Courses',
  people: 'People',
  billing: 'Billing',
  requests: 'Join Requests',
  audit: 'Audit Log',
};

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
        // A page already up stays when reading it again fails: it is there, as last read.
        if (!isAbort(e))
          setLoad((was) =>
            was.id === organisationId && was.load.state === 'found'
              ? was
              : { id: organisationId, load: { state: 'unknown' } },
          );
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
  return [current, reload, Boolean(host?.organisation)] as const;
}

/** The organisation's billing, for its admins with Pro on: null until read, or `failed` where it can't be. */
function useOrganisationBilling(organisationId: string, admin: boolean) {
  const billing = useBilling();
  const reader = proOn() && admin ? billing?.organisations : undefined;
  // The last answer for an organisation; null billing: the read failed.
  const [answer, setAnswer] = useState<{ id: string; billing: OrganisationBilling | null } | null>(
    null,
  );
  const [epoch, setEpoch] = useState(0);
  // How many changes to its teams have answered: a read asked before one may not hold it, so it is asked again.
  const changes = useRef(0);
  useEffect(() => {
    if (!reader) return;
    let live = true;
    const before = changes.current;
    reader.organisation(organisationId).then(
      (read) => {
        if (!live) return;
        if (changes.current !== before) setEpoch((n) => n + 1);
        else setAnswer({ id: organisationId, billing: read });
      },
      // Billing already up stays when reading it again fails, as the page does.
      () =>
        live &&
        setAnswer((was) =>
          was?.id === organisationId && was.billing ? was : { id: organisationId, billing: null },
        ),
    );
    return () => {
      live = false;
    };
  }, [reader, organisationId, epoch]);
  const reload = useCallback(() => setEpoch((n) => n + 1), []);
  const retry = useCallback(() => {
    setAnswer(null);
    reload();
  }, [reload]);
  // One change at a time, in the order pressed: each answer is the whole of its billing, so the last to come holds
  // them all, however long each took.
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const cover = (change: Parameters<NonNullable<typeof reader>['organisationCoverage']>[1]) => {
    if (!reader) return Promise.resolve();
    const run = async () => {
      const next = await reader.organisationCoverage(organisationId, change);
      changes.current += 1;
      // Another organisation's page may be up by now.
      setAnswer((was) =>
        was && was.id !== organisationId ? was : { id: organisationId, billing: next },
      );
    };
    const turn = queue.current.then(run, run);
    queue.current = turn.catch(() => {});
    return turn;
  };
  const current = answer?.id === organisationId ? answer : null;
  return {
    billing: current?.billing ?? null,
    failed: current !== null && current.billing === null,
    retry,
    cover,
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
  const [load, reload, canRead] = useOrganisation(organisationId);
  if (load.state === 'loading') return <OrganisationSkeleton />;
  if (load.state === 'unknown' && canRead)
    return (
      <Callout
        tone="error"
        size="md"
        role="alert"
        action={{ label: 'Try Again', onSelect: reload }}
      >
        Couldn’t load this organisation.
      </Callout>
    );
  if (load.state !== 'found') return <OrganisationNotFound />;
  return <OrganisationView page={load.page} tab={tab} reload={reload} />;
}

type Asking =
  | null
  | { kind: 'new-team' }
  | { kind: 'invite' }
  | { kind: 'import' }
  | { kind: 'rename' }
  | { kind: 'logo' }
  | { kind: 'restrict' }
  | { kind: 'ai' }
  | { kind: 'community' }
  | { kind: 'add-team' }
  | { kind: 'merge' }
  | { kind: 'delete-organisation' }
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
  const { navigate, onWorkspace } = useExplorer();
  const teams = useTeams();
  const toast = useToast();
  const refreshSubscription = useRefreshSubscription();
  const { organisation } = page;
  const admin = organisation.myRole === 'admin';
  const org = useOrganisationBilling(organisation.id, admin);
  const [asking, setAsking] = useState<Asking>(null);
  const pro = proOn() && admin && Boolean(org.reader);
  // Organisation Logo: its admins only (organisations.md "The organisation's logo").
  const canSetLogo = admin && Boolean(teams.host?.setOrganisationLogo);
  // Teams on Free (not covered by the subscription, not paying for themselves): the menu offers Upgrade Space to Pro,
  // to the Teams tab's switches once subscribed, else to Billing.
  const subscribed = org.billing?.tier === 'pro';
  const freeTeams = org.billing
    ? page.teams.filter((t) => {
        const row = org.billing!.teams.find((b) => b.teamId === t.id);
        return !row?.covered && !row?.paysItself;
      }).length
    : 0;
  // Courses while its teams' knowledgebases ask a course of The Organisation; a Courses link waits on the read, then
  // lands on Teams if there is none (one-explorer.md "A space's Courses tab").
  const courses = useSpaceCourses({ organisation: organisation.id });
  const noCourses = tab === 'courses' && courses.data !== null && courses.data.courses.length === 0;
  const toDo = coursesToDo(courses.data);
  const tabs: OrganisationTab[] = [
    'teams',
    ...(coursesTabShown(courses.data, tab === 'courses') && !noCourses
      ? (['courses'] as const)
      : []),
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
  // After a change here: the page is read again, its billing too (its teams and seats), and so are the sidebar's teams
  // and the token.
  const changed = () => {
    reload();
    org.reload();
    teams.teamsChanged();
  };
  // Community Publishing: its admins change it, everyone else in it sees how it is. An older accounts has no switch.
  const communityRow =
    organisation.communityOff === undefined
      ? []
      : [
          {
            label: organisation.communityOff
              ? 'Community Publishing · Off'
              : 'Community Publishing',
            icon: <GlobeIcon />,
            run: () => setAsking({ kind: 'community' }),
          },
        ];
  const bringsIn = teamsToBringIn(teams.myTeams, organisation.id, page).length > 0;
  const fail = (error: string) => toast.error(`${organisation.name}: ${teamErrorMessage(error)}`);
  const deleteOrganisation = async () => {
    setAsking(null);
    const result = await teams.host?.deleteOrganisation?.(organisation.id);
    if (!result) return;
    if (!result.ok) return fail(result.error);
    toast.show(`${organisation.name} was deleted.`, { tone: 'success' });
    teams.teamsChanged();
    navigate({ kind: 'all' });
  };
  const covered =
    org.billing?.tier === 'pro' ? org.billing.teams.filter((t) => t.covered).length : 0;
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
          <SpaceBadge
            logo={organisation.logo ?? null}
            initials={initialsOf(organisation.name)}
            tone="organisation"
            onChange={canSetLogo ? () => setAsking({ kind: 'logo' }) : null}
            label={organisation.logo ? 'Change Organisation Logo' : 'Add an Organisation Logo'}
          />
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
                ...(canSetLogo
                  ? [
                      {
                        label: organisation.logo ? 'Change Logo' : 'Organisation Logo',
                        icon: <ImageIcon />,
                        run: () => setAsking({ kind: 'logo' }),
                      },
                    ]
                  : []),
                {
                  label:
                    (organisation.domains?.length ?? 0) > 0
                      ? 'Restrict Members · On'
                      : 'Restrict Members',
                  icon: <ShieldIcon />,
                  run: () => setAsking({ kind: 'restrict' }),
                },
                {
                  label: organisation.noAi ? 'AI in Teams · Off' : 'AI in Teams',
                  icon: <SparkleIcon />,
                  run: () => setAsking({ kind: 'ai' }),
                },
                ...communityRow,
                {
                  label: 'Add a Team',
                  icon: <TeamIcon />,
                  run: () => setAsking({ kind: 'add-team' }),
                },
                ...(pro && freeTeams > 0
                  ? [
                      {
                        label: freeTeams === 1 ? 'Upgrade Space to Pro' : 'Upgrade Spaces to Pro',
                        icon: <SparkleIcon />,
                        run: () => {
                          onWorkspace?.('Organisation.UpgradeTeam');
                          go(subscribed ? 'teams' : 'billing');
                        },
                      },
                    ]
                  : []),
                {
                  label: 'Merge Organisations',
                  icon: <OrganisationIcon />,
                  run: () => setAsking({ kind: 'merge' }),
                },
                // Left with no team (its last moved out or was deleted), it can go.
                ...(page.teams.length === 0
                  ? [
                      {
                        label: 'Delete Organisation',
                        icon: <TrashIcon />,
                        run: () => setAsking({ kind: 'delete-organisation' }),
                      },
                    ]
                  : []),
              ]}
            />
          </div>
        ) : bringsIn || communityRow.length > 0 ? (
          <div className="flex shrink-0 items-center gap-2">
            {bringsIn ? (
              <button
                type="button"
                className={`${SECONDARY_BUTTON} max-sm:flex-1`}
                onClick={() => setAsking({ kind: 'add-team' })}
              >
                <PlusIcon />
                Add a Team
              </button>
            ) : null}
            {communityRow.length > 0 ? (
              <RowMenu label={`${organisation.name} options`} rows={communityRow} />
            ) : null}
          </div>
        ) : null}
      </header>

      {/* The bar: the tabs, and from `lg` the open tab's controls at its right end (the Audit Log's Help and Export
          CSV), in the slot a space's tab bar keeps (space-tabs/controls-slot.ts), the row's line running under both. */}
      <div className="-mx-1 flex min-w-0" data-organisation-tabs-bar="">
        <div
          role="tablist"
          aria-label={organisation.name}
          data-organisation-tabs=""
          className="relative flex min-w-0 flex-1 gap-1 overflow-x-auto border-b border-slate-200 px-1 pt-1 [scrollbar-width:none] max-sm:gap-0 dark:border-slate-700"
        >
          {tabs.map((t) => {
            const on = t === shown;
            const count =
              t === 'requests'
                ? page.requests.length
                : t === 'teams'
                  ? page.teams.length
                  : t === 'courses'
                    ? toDo
                    : null;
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
          ref={registerControlsSlot}
          data-organisation-tabs-controls=""
          className="hidden shrink-0 items-center gap-2 border-b border-slate-200 pb-1 pl-3 pr-1 pt-1 empty:pl-0 lg:flex dark:border-slate-700"
        />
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
            onImport={teams.host?.importPeople ? () => setAsking({ kind: 'import' }) : undefined}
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
            failed={org.failed}
            onRetry={org.retry}
            onCoverage={async (change) => {
              if (!org.reader) return;
              try {
                await org.cover(change);
                // Every Free and Pro mark on the page reads the person's subscription: read it again, so a team just
                // moved shows its new tier without a reload (owner, 2026-12-12).
                void refreshSubscription();
              } catch (failure) {
                toast.error(billingErrorMessage(failure));
              }
            }}
          />
        ) : shown === 'requests' ? (
          <JoinRequestsTab
            page={page}
            onAnswer={async (request, accept) => {
              const result = await teams.host?.answerOrganisationRequest?.(
                organisation.id,
                request.id,
                accept,
              );
              if (!result) return;
              if (!result.ok)
                return toast.error(
                  `${organisation.name}: ${joinRequestErrorMessage(result.error, request.name ?? request.email ?? null)}`,
                );
              toast.show(accept ? 'Approved.' : 'Declined.', { tone: 'success' });
              changed();
            }}
          />
        ) : shown === 'courses' ? (
          <Suspense fallback={null}>
            <SpaceCoursesTab state={courses} organisation />
          </Suspense>
        ) : (
          <AuditTab page={page} />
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
        <InvitePeopleDialog
          page={page}
          onClose={() => setAsking(null)}
          onSent={reload}
          onImport={teams.host?.importPeople ? () => setAsking({ kind: 'import' }) : undefined}
        />
      ) : asking?.kind === 'import' ? (
        <ImportPeopleDialog
          organisation={organisation}
          onClose={() => setAsking(null)}
          onImported={changed}
          onAudit={() => {
            setAsking(null);
            go('audit');
          }}
        />
      ) : asking?.kind === 'rename' ? (
        <RenameOrganisationDialog
          organisation={organisation}
          onClose={() => setAsking(null)}
          onDone={changed}
        />
      ) : asking?.kind === 'logo' && teams.host?.setOrganisationLogo ? (
        <Suspense fallback={null}>
          <SpaceLogoDialog
            kind="organisation"
            name={organisation.name}
            current={organisation.logo ?? null}
            onSave={(logo) => teams.host!.setOrganisationLogo!(organisation.id, logo)}
            onClose={() => setAsking(null)}
            onSaved={(logo) => {
              // Its lists wear it at once; the page reads it again.
              teamLogoStore(teams.host)?.setOrganisation(organisation.id, logo);
              toast.show(logo ? 'Organisation logo saved.' : 'Organisation logo removed.', {
                tone: 'success',
              });
              reload();
            }}
          />
        </Suspense>
      ) : asking?.kind === 'ai' ? (
        <AiInTeamsDialog
          organisation={organisation}
          onClose={() => setAsking(null)}
          onDone={changed}
        />
      ) : asking?.kind === 'community' ? (
        <CommunityPublishingDialog
          organisation={organisation}
          admin={admin}
          onClose={() => setAsking(null)}
          onDone={changed}
        />
      ) : asking?.kind === 'restrict' ? (
        <RestrictMembersDialog
          organisation={organisation}
          onClose={() => setAsking(null)}
          onDone={changed}
        />
      ) : asking?.kind === 'add-team' ? (
        <AddTeamDialog
          organisation={organisation}
          page={page}
          onClose={() => setAsking(null)}
          onDone={changed}
        />
      ) : asking?.kind === 'merge' ? (
        <MergeDialog
          organisation={organisation}
          into={{ teams: page.teams.length, people: organisation.people }}
          onClose={() => setAsking(null)}
          onDone={changed}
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
      ) : asking?.kind === 'delete-organisation' ? (
        <ConfirmDialog
          open
          title="Delete Organisation?"
          message={`${organisation.name} has no teams left. Deleting it takes it out of everyone's sidebar, and closes its requests. Any paid plan it has ends straight away. This can't be undone.`}
          confirmLabel="Delete Organisation"
          onCancel={() => setAsking(null)}
          onConfirm={() => void deleteOrganisation()}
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

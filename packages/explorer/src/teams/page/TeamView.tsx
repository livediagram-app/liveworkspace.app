'use client';

// A team's page in the Explorer (liveworkspace/docs/specs/004-index/one-explorer.md "A team's page"): the header (the
// team's badge, name, plan, who is in it, the members' discs that open People, Copy Link, Invite People and its menu), the
// space's tabs (one-explorer.md "A space's tabs": Dashboard, the default, Files, Assets, its Brand one of Assets' kinds
// (Work Tracker 1720), Trash, then People, Usage with Pro on, and for its admins Audit Log), and the open tab. On a phone the menu also holds Help, which leaves the Files
// tab's one-row toolbar there (Work Tracker 1516). The People tab is drawn here; the Dashboard, Files, Assets, Trash and the
// Audit Log come in from the caller, which owns the lists and loads the log's code only when it is opened. The Dashboard
// reads the team's members from here (DashTeamContext), so its People costs no second request. Inside one of the
// team's folders the page stays, Files lit, with the folder under it, and the badge and name open the team
// (one-explorer.md "A folder keeps its space's head", Work Tracker 1836).

import { lazy, Suspense, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  coursesTabShown,
  coursesToDo,
  useSpaceCourses,
} from '../../explorer/courses/useSpaceCourses';
import {
  useAssetKinds,
  useFilesCount,
  useOpenSpace,
  useSpaceTabNav,
} from '../../explorer/space-tabs/hooks';
import { OpenSpaceMark, SpaceTitle } from '../../explorer/space-tabs/SpaceTitle';
import { SPACE_PANEL_CLASS } from '../../explorer/space-tabs/steady';
import { teamMemberSelector, useRingArrived } from '../../explorer/space-dash/ring-arrived';
import { DashTeamContext } from '../../explorer/space-dash/team-context';
import { SpaceTabs } from '../../explorer/space-tabs/SpaceTabs';
import {
  assetKindOfView,
  assetsViewOf,
  inFolderView,
  spaceTabIdOf,
  type AssetKind,
  type FilesCountNote,
  type SpaceTab,
} from '../../explorer/space-tabs/space';
import { HoverCard, PictureDisc } from '@liveworkspace/ui';
import { avatarFill } from '@liveworkspace/account-menu/initials';
import { initialsOf as personInitials } from '@liveworkspace/model-core/names';
import type { TeamDetails, TeamMember } from '../../data/teams';
import { DEFAULT_TEAM_TAB, teamFilesView, viewLens, withLens } from '../../views';

import { FOCUS_RING, MUTED, ROW_COLUMNS_FRAME } from '../../ui/classes';
import {
  CloudIcon,
  HelpMarkIcon,
  ImageIcon,
  LinkIcon,
  OrganisationIcon,
  PencilIcon,
  PlusIcon,
  TrashIcon,
} from '../../ui/icons';
import { useIsPhone } from '../../explorer/useViewMode';
import { FindField } from '../../ui/FindField';
import { useToast } from '../../ui/Toasts';
import { LogOutIcon } from '../../ui/icons';
import { memberName } from '../rules';
import { initialsOf, teamFacts } from '../team-details';
import { TeamPlan, SpaceProBadge, useTeamTier } from '../TeamPlan';
import { TeamUsage, useTeamSubscription } from './TeamUsage';
import { useTeamActions, type TeamActions } from '../useTeamActions';
import { copyText } from './copy-link';
import { InviteComposer, type InviteComposerHandle } from './InviteComposer';
import { MemberTable, RowMenu, WaitingList } from './PeopleList';
import {
  PEOPLE_FILTER_LABELS,
  PEOPLE_FILTERS,
  peopleCounts,
  shownPeople,
  type PeopleFilter,
} from './people';
import { InviteLinkCard, LeaveTeam, RolesCard } from './TeamSideCards';
import { useDriveHost } from '../../drive/drive-context';
import { TeamBrandTab } from './TeamBrandTab';
import { SpaceBadge } from '../SpaceBadge';
import { useTeams } from '../context';
import { teamErrorMessage } from '../../data/teams';
import { Callout } from '@liveworkspace/ui/callout';
import { useExplorer } from '../../explorer/context';

// The Courses tab's code, loaded only when it opens (one-explorer.md "A space's Courses tab").
const SpaceCoursesTab = lazy(() =>
  import('../../explorer/courses/SpaceCoursesTab').then((m) => ({ default: m.SpaceCoursesTab })),
);
// A team's Google Drive card, loaded only on an admin's People tab where the host offers it (drive.md "The team's
// card").
const TeamDriveCard = lazy(() =>
  import('./TeamDriveCard').then((m) => ({ default: m.TeamDriveCard })),
);

export function TeamView({
  details,
  reload,
  viewerId,
  helpHref,
  tab,
  onGone,
  filesCount,
  content,
  audit,
}: {
  details: TeamDetails;
  reload: () => void;
  viewerId?: string | null;
  helpHref?: string;
  tab: SpaceTab;

  onGone: () => void;
  filesCount: FilesCountNote;
  /** The open tab when it is the caller's: Files, Assets or Trash. */
  content: ReactNode;
  audit: ReactNode;
}) {
  const actions = useTeamActions({ details, reload, viewerId, onGone, takesAsks: true });
  const space = { team: details.team.id };
  const hostKinds = useAssetKinds(space);
  const goSpaceTab = useSpaceTabNav(space);
  const composer = useRef<InviteComposerHandle>(null);
  // A Member who follows an Audit Log link lands on Files, as with no tab named: the log is the admins' alone.
  // Usage only while the service has the team (Pro on, answered): a link to it lands on Files until then.
  const usage = useTeamSubscription(details.team.id) !== null;
  // Brand where the host can read a team's kit (brand-kit.md "Where people edit it"), the Assets folder's last kind
  // (Work Tracker 1720); every member sees it.
  const { host } = useTeams();
  const brand = Boolean(host?.brandKit && host.saveBrandKit);
  const kinds = useMemo<AssetKind[]>(
    () => (brand ? [...hostKinds, 'brand'] : hostKinds),
    [brand, hostKinds],
  );
  const { view, navigate } = useExplorer();
  const brandOpen = assetKindOfView(view) === 'brand';
  // Courses while the team's knowledgebases have a course (one-explorer.md "A space's Courses tab"): one read for the
  // tab, its badge and whether it shows. A Courses link waits on the read, then lands on the Dashboard if there is none.
  const courses = useSpaceCourses({ team: details.team.id });
  const showCourses = coursesTabShown(courses.data, tab === 'courses');
  const noCourses = tab === 'courses' && courses.data !== null && courses.data.courses.length === 0;
  const shown: SpaceTab =
    (tab === 'audit' && !actions.admin) ||
    (tab === 'usage' && !usage) ||
    (brandOpen && !brand) ||
    noCourses
      ? DEFAULT_TEAM_TAB
      : tab;
  const toDo = coursesToDo(courses.data);
  const files = useFilesCount(space, shown, filesCount);
  // The member People opens at (a press on the Dashboard's People): their row scrolled to and ringed.
  const at = view.kind === 'team' && view.tab === 'people' ? (view.at ?? null) : null;
  const dashTeam = useMemo(() => ({ details, admin: actions.admin }), [details, actions.admin]);
  // The team view's own tabs are in its address (the Dashboard, the default, rides none); Assets and Trash are views of
  // their own (goSpaceTab). The Files lens stays with Files alone. Here, in the team view's chunk.
  const teamId = details.team.id;
  const openSpace = useOpenSpace(space);
  const go = (next: SpaceTab) => {
    // In a folder Files is lit, and pressing it opens the team's Files root.
    if (next === shown && !(next === 'files' && inFolderView(view))) return;
    if (next === DEFAULT_TEAM_TAB) navigate({ kind: 'team', id: teamId });
    else if (next === 'files')
      navigate(withLens(teamFilesView(teamId), view.kind === 'team' ? viewLens(view) : ''));
    else if (next === 'people' || next === 'usage' || next === 'audit' || next === 'courses')
      navigate({ kind: 'team', id: teamId, tab: next });
    else if (next === 'assets') {
      // The folder opens at its first kind, Brand where it is the only one.
      const to = assetsViewOf(kinds, teamId);
      if (to) navigate(to);
    } else goSpaceTab(next);
  };
  const invite = () => {
    go('people');
    // After the tab has drawn the field.
    requestAnimationFrame(() => composer.current?.focus());
  };
  return (
    <div className="flex flex-col gap-5" data-team-page={details.team.id}>
      {details.team.via === 'organisation' ? (
        <EnteredBanner details={details} reload={reload} />
      ) : null}
      <TeamHeader
        details={details}
        actions={actions}
        onInvite={invite}
        onPeople={() => {
          go('people');
        }}
        onDrive={() => navigate({ kind: 'team', id: teamId, tab: 'people', at: 'drive' })}
        onOpen={openSpace}
        helpHref={helpHref}
      />
      <SpaceTabs
        space={space}
        label={details.team.name}
        tabs={[
          // Files first, the tab the team opens on (Work Tracker 1895), then its Dashboard.
          'files',
          'dashboard',
          ...(showCourses && !noCourses ? (['courses'] as const) : []),
          ...(kinds.length > 0 ? (['assets'] as const) : []),
          'trash',
          'people',
          ...(usage ? (['usage'] as const) : []),
          ...(actions.admin ? (['audit'] as const) : []),
        ]}
        current={shown}
        counts={{
          files,
          people: details.members.length,
          ...(toDo ? { courses: toDo } : {}),
        }}
        kinds={kinds}
        onTab={go}
      />
      {/* Keyed by the open tab, so the incoming one fades in (steady.ts); the head above never moves. */}
      <div
        key={spaceTabIdOf(shown, view)}
        role="tabpanel"
        aria-labelledby={spaceTabIdOf(shown, view)}
        id={`space-panel-${shown}`}
        className={SPACE_PANEL_CLASS}
      >
        {shown === 'people' ? (
          <PeopleTab
            details={details}
            actions={actions}
            reload={reload}
            helpHref={helpHref}
            composer={composer}
            at={at}
          />
        ) : shown === 'assets' && brandOpen && host ? (
          <TeamBrandTab teamId={details.team.id} teamName={details.team.name} host={host} />
        ) : shown === 'courses' ? (
          <Suspense fallback={null}>
            <SpaceCoursesTab state={courses} organisation={false} />
          </Suspense>
        ) : shown === 'usage' ? (
          <TeamUsage teamId={details.team.id} />
        ) : shown === 'audit' ? (
          audit
        ) : shown === 'dashboard' ? (
          <DashTeamContext.Provider value={dashTeam}>{content}</DashTeamContext.Provider>
        ) : (
          content
        )}
      </div>
      {actions.dialogs}
    </div>
  );
}

// ---------- Entered as the organisation's admin ----------

/** A team its organisation's admin entered without joining (organisations.md "Entering a team you are not in"): they
 *  run it as its admins do, it stays out of their sidebar, and Join Team makes them a member. */
function EnteredBanner({ details, reload }: { details: TeamDetails; reload: () => void }) {
  const { host, teamsChanged, organisations } = useTeams();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const { team } = details;
  const orgName =
    organisations.find((o) => o.id === team.organisationId)?.name ??
    team.organisation ??
    'organisation';
  const join = async () => {
    if (!host?.joinEnteredTeam || !team.organisationId || busy) return;
    setBusy(true);
    const result = await host.joinEnteredTeam(team.organisationId, team.id);
    setBusy(false);
    if (!result.ok) {
      toast.error(`${team.name}: ${teamErrorMessage(result.error)}`);
      return;
    }
    toast.show(`You joined ${team.name}. It’s in your sidebar now.`, { tone: 'success' });
    teamsChanged();
    reload();
  };
  return (
    <div data-entered-team="">
      <Callout
        tone="info"
        role="status"
        action={
          host?.joinEnteredTeam
            ? {
                label: busy ? 'Joining…' : 'Join Team',
                onSelect: () => void join(),
                disabled: busy,
              }
            : undefined
        }
      >
        You’re here as a{' '}
        <b>
          <bdi>{orgName}</bdi> admin
        </b>
        . You can do anything a team admin can, but you aren’t a member, so <bdi>{team.name}</bdi>{' '}
        stays out of your sidebar.
      </Callout>
    </div>
  );
}

// ---------- Header ----------

function TeamHeader({
  details,
  actions,
  onInvite,
  onPeople,
  onDrive,
  onOpen,
  helpHref,
}: {
  details: TeamDetails;
  actions: TeamActions;
  onInvite: () => void;
  /** Opens People at the team's Google Drive card (its admins, where the host offers it). */
  onDrive: () => void;
  /** Opens the People tab: the members' discs lead there, as the tab does. */
  onPeople: () => void;
  /** Opens the team: inside one of its folders, from the badge and the name; null on the team's own page. */
  onOpen: (() => void) | null;
  /** The team's help article: a row of the menu on a phone, where the Library's toolbar leaves Help out. */
  helpHref?: string;
}) {
  const phone = useIsPhone();
  const { team } = details;
  const { homeRef } = actions;
  const tier = useTeamTier(team.id);
  const toast = useToast();
  const link = details.inviteLink ?? null;
  const joined = details.members.filter((m) => m.status === 'joined');
  // Its organisation, or a request waiting for one (organisations.md "Changing a team's organisation").
  const { host: teamsHost } = useTeams();
  const drive = useDriveHost();
  const pending = team.pendingOrganisation ?? null;
  const line = [team.organisation, ...teamFacts(details)].filter(Boolean);
  const copyLink = () => {
    if (!link) {
      actions.askLink();
      return;
    }
    void copyText(link.url).then((copied) =>
      copied
        ? toast.show('Link copied. Anyone signed in who opens it joins as a Member.', {
            tone: 'success',
          })
        : actions.askLink(),
    );
  };
  const menu = [
    ...(actions.admin
      ? [
          { label: 'Edit Team', icon: <PencilIcon />, run: actions.askEdit },
          ...(actions.askLogo
            ? [
                {
                  label: team.logo ? 'Change Logo' : 'Team Logo',
                  icon: <ImageIcon />,
                  run: actions.askLogo,
                },
              ]
            : []),
          { label: 'Invite Link', icon: <LinkIcon />, run: actions.askLink },
          ...(drive?.team
            ? [{ label: 'Google Drive Sync', icon: <CloudIcon />, run: onDrive }]
            : []),
          ...(teamsHost?.changeOrganisation
            ? [
                {
                  label: 'Change Organisation',
                  icon: <OrganisationIcon />,
                  run: actions.askOrganisation,
                },
              ]
            : []),
        ]
      : []),
    ...(phone && helpHref
      ? [
          {
            label: 'Help',
            icon: <HelpMarkIcon />,
            run: () => void window.open(helpHref, '_blank', 'noopener,noreferrer'),
          },
        ]
      : []),
    ...(actions.rule.canLeave && actions.me
      ? [{ label: 'Leave Team', icon: <LogOutIcon />, run: actions.askLeave }]
      : []),
    ...(actions.admin
      ? [{ label: 'Delete Team', icon: <TrashIcon />, run: actions.askDelete }]
      : []),
  ];
  // With no button to fill a phone's width (a member, the team's link off), only the ⋯ menu is left: it stays beside
  // the name rather than alone on a line of its own under it.
  const buttons = Boolean(link || actions.admin);
  return (
    <header
      className={`flex gap-4 ${buttons ? 'flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between' : 'flex-row items-center justify-between'}`}
    >
      {/* The actions drop under the name when the pane is too narrow for both (a tablet with the sidebar open). */}
      <div
        className={`flex min-w-0 items-center gap-4 ${buttons ? 'sm:min-w-[18rem] sm:flex-1' : 'flex-1'}`}
      >
        {/* In a folder the badge opens the team, never the logo's dialog (the ⋯ menu keeps Team Logo). */}
        {onOpen ? (
          <OpenSpaceMark onOpen={onOpen}>
            <SpaceBadge
              logo={team.logo ?? null}
              initials={initialsOf(team.name)}
              tone="team"
              onChange={null}
              label={team.name}
            />
          </OpenSpaceMark>
        ) : (
          <SpaceBadge
            logo={team.logo ?? null}
            initials={initialsOf(team.name)}
            tone="team"
            onChange={actions.askLogo}
            label={team.logo ? 'Change Team Logo' : 'Add a Team Logo'}
          />
        )}
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
            <SpaceTitle name={team.name} onOpen={onOpen} />
            {tier === 'Free' ? (
              <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600 ring-1 ring-slate-200 dark:bg-slate-700 dark:text-slate-300 dark:ring-slate-600">
                <span className="text-optical-line">Free Plan</span>
              </span>
            ) : (
              <SpaceProBadge teamId={team.id} size="md" />
            )}
          </div>
          <p className={`m-0 truncate text-[13px] ${MUTED}`}>
            {pending ? (
              <span
                data-team-pending-organisation=""
                className="mr-1.5 inline-flex max-w-full items-center rounded-full bg-amber-50 px-2 py-0.5 max-sm:mb-1 max-sm:mr-0 max-sm:flex max-sm:w-fit text-[11px] font-semibold text-amber-800 ring-1 ring-amber-200 align-[1px] dark:bg-amber-500/10 dark:text-amber-200 dark:ring-amber-500/30"
              >
                <span className="truncate text-optical-line">
                  Waiting for <bdi>{pending.name}</bdi> to approve
                </span>
              </span>
            ) : null}
            {line.map((part, i) => (
              <span key={i}>
                {i > 0 ? ' · ' : null}
                <bdi>{part}</bdi>
              </span>
            ))}
          </p>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2 max-sm:flex-wrap">
        <AvatarStack people={joined} isSelf={actions.isSelf} onOpen={onPeople} />
        {buttons ? (
          <button
            type="button"
            onClick={copyLink}
            className="relative touch-target-y inline-flex h-9 cursor-pointer whitespace-nowrap items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-[13px] font-semibold text-slate-800 shadow-sm transition hover:bg-slate-50 max-sm:flex-1 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
          >
            <LinkIcon />
            Copy Link
          </button>
        ) : null}
        {actions.admin ? (
          <button
            type="button"
            onClick={onInvite}
            className="relative touch-target-y inline-flex h-9 cursor-pointer whitespace-nowrap items-center justify-center gap-1.5 rounded-lg bg-brand-700 px-3.5 text-[13px] font-semibold text-white shadow-sm transition hover:bg-brand-800 max-sm:flex-1 dark:bg-brand-600 dark:hover:bg-brand-700"
          >
            <PlusIcon />
            Invite People
          </button>
        ) : null}
        {menu.length > 0 ? (
          <span ref={(el) => void (homeRef.current = el?.querySelector('button') ?? null)}>
            <RowMenu label={`${team.name} options`} rows={menu} />
          </span>
        ) : null}
      </div>
    </header>
  );
}

/** The joined members' discs (four, then "+N"): one button that opens the People tab, for every role that sees the
 *  page. Left out on a phone, where the header's buttons fill the width and the People tab sits right under them. */
function AvatarStack({
  people,
  isSelf,
  onOpen,
}: {
  people: readonly TeamMember[];
  isSelf: (m: TeamMember) => boolean;
  onOpen: () => void;
}) {
  if (people.length === 0) return null;
  const shown = people.slice(0, 4);
  const more = people.length - shown.length;
  return (
    <HoverCard
      title="People"
      description="Everyone in the team and who is invited, on the People tab."
      className="mr-1 max-sm:hidden"
    >
      <button
        type="button"
        aria-label="Show people"
        data-team-avatars=""
        onClick={onOpen}
        className={`group/discs flex cursor-pointer items-center rounded-full p-0.5 transition hover:bg-slate-100 dark:hover:bg-slate-800 ${FOCUS_RING}`}
      >
        {shown.map((m) => {
          const name = memberName(m, isSelf(m));
          return (
            <PictureDisc
              key={m.id}
              pictureUrl={m.picture}
              name={name}
              size={30}
              style={{ backgroundColor: avatarFill(name, m.color) }}
              className="-ml-1.5 flex shrink-0 text-[10px] font-semibold text-white ring-2 ring-white transition-[margin] duration-150 first:ml-0 motion-safe:group-hover/discs:-ml-0.5 motion-safe:group-hover/discs:first:ml-0 dark:ring-slate-900"
            >
              {personInitials(name, m.email)}
            </PictureDisc>
          );
        })}
        {more > 0 ? (
          <span className="-ml-1.5 inline-flex size-[30px] items-center justify-center rounded-full bg-slate-200 text-[11px] font-semibold text-slate-700 ring-2 ring-white transition-[margin] duration-150 motion-safe:group-hover/discs:-ml-0.5 dark:bg-slate-700 dark:text-slate-200 dark:ring-slate-900">
            <span className="text-optical-line">+{more}</span>
          </span>
        ) : null}
      </button>
    </HoverCard>
  );
}

// ---------- People ----------

function PeopleTab({
  details,
  actions,
  reload,
  helpHref,
  composer,
  at,
}: {
  details: TeamDetails;
  actions: TeamActions;
  reload: () => void;
  helpHref?: string;
  composer: React.RefObject<InviteComposerHandle | null>;
  at: string | null;
}) {
  useRingArrived(at ? teamMemberSelector(at) : null);

  const [chosen, setFilter] = useState<PeopleFilter>('everyone');
  const [query, setQuery] = useState('');
  const counts = useMemo(() => peopleCounts(details.members), [details.members]);
  // Pending's chip goes with the last invitation, and the list goes back to Everyone with it.
  const filter = chosen === 'pending' && counts.pending === 0 ? 'everyone' : chosen;
  const { joined, waiting } = useMemo(
    () => shownPeople(details.members, filter, query, actions.isSelf),
    // oxlint-disable-next-line react/exhaustive-deps -- isSelf reads the team and the viewer, both in details; it is a new function each render
    [details, filter, query],
  );
  const nothing = joined.length === 0 && waiting.length === 0;
  const drive = useDriveHost();
  return (
    // The pane's whole width (Work Tracker 1997, as the Trash since Work Tracker 1913): the list takes all but the side
    // cards' 18rem, and its rows stand in columns once it is wide (ROW_COLUMNS, in PeopleList).
    <div
      data-team-people=""
      className="grid w-full grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_18rem]"
    >
      <div className="flex min-w-0 flex-col gap-4">
        {actions.admin ? (
          <InviteComposer ref={composer} teamId={details.team.id} onInvited={reload} />
        ) : null}
        <section
          aria-label="People"
          className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-3 py-2.5 dark:border-slate-700/60">
            <div
              role="group"
              aria-label="Show"
              className="flex min-w-0 gap-1 overflow-x-auto [scrollbar-width:none]"
            >
              {PEOPLE_FILTERS.map((f) =>
                f === 'pending' && counts.pending === 0 ? null : (
                  <button
                    key={f}
                    type="button"
                    aria-pressed={filter === f}
                    onClick={() => setFilter(f)}
                    className={`relative touch-target-y inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-medium transition ${
                      filter === f
                        ? 'bg-slate-100 text-slate-900 dark:bg-slate-700 dark:text-white'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-700/60 dark:hover:text-white'
                    }`}
                  >
                    {PEOPLE_FILTER_LABELS[f]}
                    <span className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
                      {counts[f]}
                    </span>
                  </button>
                ),
              )}
            </div>
            <FindField
              label="Find a person"
              value={query}
              onChange={setQuery}
              className="flex-[0_1_14rem] max-sm:flex-1"
            />
          </div>
          {nothing ? (
            <p className={`m-0 px-4 py-8 text-center text-sm ${MUTED}`} data-team-no-people="">
              {query ? `No one matches “${query.trim()}”.` : 'No one here yet.'}
            </p>
          ) : (
            // The list's own size container: its rows turn columns by its width, not the pane's.
            <div className={ROW_COLUMNS_FRAME}>
              {joined.length > 0 ? <MemberTable members={joined} actions={actions} /> : null}
              <WaitingList invites={waiting} actions={actions} />
            </div>
          )}
        </section>
      </div>
      <aside className="flex min-w-0 flex-col gap-4" aria-label="About the team">
        {actions.admin ? (
          <InviteLinkCard link={details.inviteLink ?? null} actions={actions} />
        ) : null}
        {actions.admin && drive?.team ? (
          <Suspense fallback={null}>
            <TeamDriveCard
              teamId={details.team.id}
              teamName={details.team.name}
              host={{ ...drive, team: drive.team }}
            />
          </Suspense>
        ) : null}
        <TeamPlan teamId={details.team.id} look="card" />
        <RolesCard helpHref={helpHref} />
        <LeaveTeam actions={actions} />
      </aside>
    </div>
  );
}

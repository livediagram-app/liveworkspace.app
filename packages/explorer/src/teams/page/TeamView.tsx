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

import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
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
import { DashTeamContext } from '../../explorer/space-dash/team-context';
import { SpaceTabs } from '../../explorer/space-tabs/SpaceTabs';
import { TONES } from '../../explorer/space-tabs/tones';
import { useShareWarning } from './useShareWarning';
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

import { FOCUS_RING, MUTED } from '../../ui/classes';
import {
  CloudIcon,
  HelpMarkIcon,
  ImageIcon,
  LinkIcon,
  MyWorkIcon,
  OrganisationIcon,
  PencilIcon,
  PlusIcon,
  TrashIcon,
} from '../../ui/icons';
import { useIsPhone } from '../../explorer/useViewMode';
import { useToast } from '../../ui/Toasts';
import { LogOutIcon } from '../../ui/icons';
import { memberName } from '../rules';
import { initialsOf, teamFacts } from '../team-details';
import { SpacePlanBadge } from '../TeamPlan';
import { TeamUsage, useTeamSubscription } from './TeamUsage';
import { useTeamActions, type TeamActions } from '../useTeamActions';
import { copyText } from './copy-link';
import type { InviteComposerHandle } from './InviteComposer';
import { RowMenu } from './PeopleList';
import { lazyPanel } from '@liveworkspace/ui/lazy-panel';
import { SkeletonRows } from '../../explorer/EmptyPane';
import { whenIdle } from '../../explorer/when-idle';
import { LazyDriveSyncPill, useDriveHost } from '../../drive/drive-context';
import { OwnBrandTab, TeamBrandTab } from './TeamBrandTab';
import { SpaceBadge } from '../SpaceBadge';
import { useTeams } from '../context';
import { teamErrorMessage } from '../../data/teams';
import { Callout } from '@liveworkspace/ui/callout';
import { useExplorer } from '../../explorer/context';

// The People tab, its boxes and their pictures, loaded when it opens: every other tab draws none of it.
const PeopleTab = lazyPanel('people', () => import('./PeopleTab').then((m) => m.PeopleTab), {
  fallback: SkeletonRows,
  onFail: 'throw',
});

// The Courses tab's code, loaded only when it opens (one-explorer.md "A space's Courses tab").
const SpaceCoursesTab = lazy(() =>
  import('../../explorer/courses/SpaceCoursesTab').then((m) => ({ default: m.SpaceCoursesTab })),
);

// Invite People pressed from another tab: the team whose field takes the keyboard once People has drawn it. Kept
// outside the page, which Files and People draw in different places, so it is made anew on the way.
let inviting: string | null = null;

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
  own = false,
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
  /** The reader's own space (liveworkspace/docs/specs/003-accounts/own-space.md): its files name no space to them, its
   *  tabs keep My Work's addresses, and its plan is read as theirs. */
  own?: boolean;
}) {
  const { beforeAdding, warning } = useShareWarning(details, own);
  const actions = useTeamActions({
    details,
    reload,
    viewerId,
    onGone,
    takesAsks: true,
    beforeAdding,
  });
  // The space as the lists, counts and addresses name it, and as the subscription does.
  const named = own ? null : details.team.id;
  const space = { team: named };
  const hostKinds = useAssetKinds(space);
  const goSpaceTab = useSpaceTabNav(space);
  useEffect(() => whenIdle(() => void PeopleTab.preload()), []);
  const composer = useRef<InviteComposerHandle | null>(null);
  const invitee = details.team.id;
  const holdComposer = useCallback(
    (handle: InviteComposerHandle | null) => {
      composer.current = handle;
      if (!handle || inviting !== invitee) return;
      inviting = null;
      handle.focus();
    },
    [invitee],
  );
  // A Member who follows an Audit Log link lands on Files, as with no tab named: the log is the admins' alone.
  // Usage only while the service has the team (Pro on, answered): a link to it lands on Files until then.
  const usage = useTeamSubscription(named) !== null;
  // Brand where the host can read a team's kit (brand-kit.md "Where people edit it"), the Assets folder's last kind
  // (Work Tracker 1720); every member sees it.
  const { host } = useTeams();
  // A My Work that isn't an ordinary space yet has none of a team's own things: no Brand, no Courses, no Audit Log
  // (one-explorer.md "My Work's People").
  const { myWork } = actions;
  // The reader's own space wears the kit that was always theirs, which their documents read by the same route.
  const brand =
    !myWork &&
    Boolean(own ? host?.ownBrandKit && host.saveOwnBrandKit : host?.brandKit && host.saveBrandKit);
  const kinds = useMemo<AssetKind[]>(
    () => [...hostKinds.filter((k) => k !== 'brand'), ...(brand ? (['brand'] as const) : [])],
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
    (tab === 'audit' && (!actions.admin || myWork !== null)) ||
    (tab === 'usage' && !usage) ||
    (brandOpen && !brand) ||
    noCourses
      ? DEFAULT_TEAM_TAB
      : tab;
  const toDo = coursesToDo(courses.data);
  const files = useFilesCount(space, shown, filesCount);
  // The member People opens at (a press on the Dashboard's People): their row scrolled to and ringed.
  const at =
    view.kind === 'people' || (view.kind === 'team' && view.tab === 'people')
      ? (view.at ?? null)
      : null;
  const dashTeam = useMemo(() => ({ details, admin: actions.admin }), [details, actions.admin]);
  // The team view's own tabs are in its address (the Dashboard, the default, rides none); Assets and Trash are views of
  // their own (goSpaceTab). The Files lens stays with Files alone. Here, in the team view's chunk.
  const teamId = details.team.id;
  const openSpace = useOpenSpace(space);
  const go = (next: SpaceTab) => {
    inviting = null;
    // In a folder Files is lit, and pressing it opens the team's Files root.
    if (next === shown && !(next === 'files' && inFolderView(view))) return;
    if (next === DEFAULT_TEAM_TAB) navigate({ kind: 'team', id: teamId });
    else if (next === 'files') navigate(withLens(teamFilesView(teamId), viewLens(view)));
    else if (next === 'people' || next === 'usage' || next === 'audit' || next === 'courses')
      navigate({ kind: 'team', id: teamId, tab: next });
    else if (next === 'assets') {
      // The folder opens at its first kind, Brand where it is the only one.
      const to = assetsViewOf(kinds, named);
      if (to) navigate(to);
    } else goSpaceTab(next);
  };
  const invite = () => {
    if (composer.current) return composer.current.focus();
    go('people');
    inviting = teamId;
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
        own={own}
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
          'archive',
          'trash',
          'people',
          ...(usage ? (['usage'] as const) : []),
          ...(actions.admin && !myWork ? (['audit'] as const) : []),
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
            composer={holdComposer}
            at={at}
            planOf={named}
            beforeAdding={beforeAdding}
          />
        ) : shown === 'assets' && brandOpen && host && own ? (
          <OwnBrandTab host={host} />
        ) : shown === 'assets' && brandOpen && host ? (
          <TeamBrandTab teamId={details.team.id} teamName={details.team.name} host={host} />
        ) : shown === 'courses' ? (
          <Suspense fallback={null}>
            <SpaceCoursesTab state={courses} organisation={false} />
          </Suspense>
        ) : shown === 'usage' ? (
          <TeamUsage teamId={named} />
        ) : shown === 'audit' ? (
          audit
        ) : shown === 'dashboard' ? (
          <DashTeamContext.Provider value={dashTeam}>{content}</DashTeamContext.Provider>
        ) : (
          content
        )}
      </div>
      {actions.dialogs}
      {warning}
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
  own,
}: {
  details: TeamDetails;
  /** The reader's own space: it wears the disc it always had until it has a logo. */
  own: boolean;
  actions: TeamActions;
  onInvite: () => void;
  /** Opens People at the space's Google Drive card (its admins, where the host offers it). */
  onDrive: () => void;
  /** Opens the People tab: the members' discs lead there, as the tab does. */
  onPeople: () => void;
  /** Opens the team: inside one of its folders, from the badge and the name; null on the team's own page. */
  onOpen: (() => void) | null;
  /** The team's help article: a row of the menu on a phone, where the Library's toolbar leaves Help out. */
  helpHref?: string;
}) {
  const phone = useIsPhone();
  const plain = own ? (
    <span
      aria-hidden
      className={`inline-flex size-14 shrink-0 items-center justify-center rounded-2xl ring-1 max-sm:size-12 [&_svg]:size-7 ${TONES.sky}`}
    >
      <MyWorkIcon />
    </span>
  ) : undefined;
  const { team } = details;
  const { homeRef } = actions;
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
  const driveRow = drive?.team
    ? [{ label: 'Google Drive Sync', icon: <CloudIcon />, run: onDrive }]
    : [];
  const menu = [
    ...(actions.canEdit
      ? [
          { label: `Edit ${actions.word}`, icon: <PencilIcon />, run: actions.askEdit },
          ...(actions.askLogo
            ? [
                {
                  label: team.logo ? 'Change Logo' : `${actions.word} Logo`,
                  icon: <ImageIcon />,
                  run: actions.askLogo,
                },
              ]
            : []),
          { label: 'Invite Link', icon: <LinkIcon />, run: actions.askLink },
          ...driveRow,
          ...(actions.canOrganise && teamsHost?.changeOrganisation
            ? [
                {
                  label: 'Change Organisation',
                  icon: <OrganisationIcon />,
                  run: actions.askOrganisation,
                },
              ]
            : []),
        ]
      : actions.admin
        ? driveRow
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
      ? [
          {
            label: `Leave ${actions.word}`,
            icon: <LogOutIcon />,
            run: actions.askLeave,
          },
        ]
      : []),
    ...(actions.canDelete
      ? [{ label: `Delete ${actions.word}`, icon: <TrashIcon />, run: actions.askDelete }]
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
              plain={plain}
            />
          </OpenSpaceMark>
        ) : (
          <SpaceBadge
            logo={team.logo ?? null}
            initials={initialsOf(team.name)}
            tone="team"
            onChange={actions.askLogo}
            label={team.logo ? `Change ${actions.word} Logo` : `Add a ${actions.word} Logo`}
            plain={plain}
          />
        )}
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
            <SpaceTitle name={team.name} onOpen={onOpen} />
            <SpacePlanBadge teamId={own ? null : team.id} />
            {/* Beside the plan, while the space has a Google Drive sync (drive.md "A space's Sync Enabled pill"). */}
            <LazyDriveSyncPill space={team.id} />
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
      description="Everyone in the space and who is invited, on the People tab."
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

'use client';

// A team's page, at its root (liveworkspace/docs/specs/004-index/one-explorer.md "A team's page"): its header and
// tabs (teams/page/TeamView.tsx), the Dashboard it opens on and its Files, Assets and Trash (each drawn by the caller), the
// People tab where the team is run, and for an admin the Audit Log tab (audit/AuditLog.tsx). A team the person is not in (gone, left,
// never joined) is a not-found card instead, unless they run its organisation and entered it.

import { lazy, Suspense, useEffect, type ReactNode } from 'react';
import { proOn, useBilling } from '@liveworkspace/subscription-ui';
import { LIST_CARD, SKELETON } from '../ui/classes';
import { initialsOf, useTeamDetails } from '../teams/team-details';
import { SpaceShell } from './space-tabs/SpaceShell';
import { useTeams } from '../teams/context';
import { Callout } from '@liveworkspace/ui/callout';
import { ownSpaceName, type OwnSpaceRef } from '@liveworkspace/ui/own-space';
import type { TeamDetails } from '../data/teams';
import { MyWorkIcon } from '../ui/icons';
import { DEFAULT_TEAM_TAB } from '../views';
import { assetKindOfView, type FilesCountNote, type SpaceTab } from './space-tabs/space';
import { useExplorer } from './context';
import { NotFoundCard } from './NotFoundCard';
import { SECTIONS_BAR_ATTR } from './PhoneSections';
import { auditHelpOf } from './audit/help';

// The Audit Log loads when an admin's team view first draws it: its rows, filters and CSV export are for the few who
// run a team, so the Explorer's first load never carries them (liveworkspace/docs/specs/010-site/blueprints/site.md
// "Performance and limits").
const AuditLog = lazy(() => import('./audit/AuditLog').then((m) => ({ default: m.AuditLog })));

// The team's page loads with the team view (its header, tabs, members' rows, menus and the invite and edit dialogs),
// so the Explorer's first load never carries it; the idle preload (./lazy-panes.ts) fetches it after the page draws.
// Its skeleton stands in meanwhile, as it does while the members are read.
const loadTeamCard = () => import('../teams/page/TeamView');
const TeamView = lazy(() => loadTeamCard().then((m) => ({ default: m.TeamView })));
/** Fetches the team card's code. Never rejects. */
export const preloadTeamCard = (): Promise<void> =>
  loadTeamCard().then(
    () => {},
    () => {},
  );

export { teamHeadline } from '../teams/team-details';

export function TeamPage({
  teamId,
  tab = DEFAULT_TEAM_TAB,
  filesCount,
  own = null,
  children,
}: {
  teamId: string;
  tab?: SpaceTab;
  /** The reader's own space, once it is an ordinary one (liveworkspace/docs/specs/003-accounts/own-space.md): this same
   *  page, its files naming no space to them. */
  own?: OwnSpaceRef | null;
  /** What the page knows of the Files tab's count (space.ts FilesCountNote). */
  filesCount?: FilesCountNote;
  /** The open tab when it is the caller's: the Dashboard, Files (the team's list with its toolbar), Assets or Trash. */
  children: ReactNode;
}) {
  const { teams, viewerId, helpHref, navigate, view } = useExplorer();
  const space = { team: own ? null : teamId };
  const member = own !== null || teams.some((t) => t.id === teamId);
  const [load, reload] = useTeamDetails(teamId);
  const { retryMyTeams } = useTeams();
  // The sidebar still lists a team accounts says the person is no longer in (an admin removed them elsewhere): the
  // list is read again, so the team leaves the sidebar now rather than on the next reload.
  const removed = member && load.state === 'gone';
  useEffect(() => {
    if (removed) retryMyTeams();
  }, [removed, retryMyTeams]);
  // An organisation's admin enters any team in it without joining (organisations.md): accounts answers its details
  // with `via: 'organisation'`, and the page is drawn though the team is not in their sidebar.
  const entered = !member && load.state === 'found' && load.details.team.via === 'organisation';
  // Its plan isn't in the person's own subscription read (the team isn't in their token): asked for once, so the
  // page's plan, Trash and usage read it as any team's.
  const enterTeam = useBilling()?.enterTeam;
  useEffect(() => {
    if (entered && proOn()) enterTeam?.(teamId);
  }, [entered, enterTeam, teamId]);
  if (load.state === 'gone' && own) return <TeamPageSkeleton />;
  if (load.state === 'gone' || (!member && !entered && load.state !== 'loading'))
    return <TeamNotFound />;
  // Accounts couldn't be asked: the team's name over its own Dashboard, Files, Assets and Trash, with no People to run.
  if (load.state === 'unknown') {
    const name = own?.name ?? teams.find((t) => t.id === teamId)?.name ?? 'Team';
    // The tabs only its details can fill say so; the rest of it is still there.
    if (own && !OWN_WITHOUT_DETAILS.has(tab))
      return (
        <SpaceShell
          space={space}
          tab={tab}
          filesCount={filesCount}
          title={name}
          icon={<MyWorkIcon />}
          tone="sky"
        >
          <Callout
            tone="error"
            size="md"
            role="alert"
            action={{ label: 'Try Again', onSelect: reload }}
          >
            Couldn’t load who is in <bdi>{name}</bdi>.
          </Callout>
        </SpaceShell>
      );
    return (
      <SpaceShell
        space={space}
        // Its Brand (an Assets kind) is drawn by the team view alone: the Dashboard stands in.
        tab={
          tab === 'files' ||
          tab === 'archive' ||
          tab === 'trash' ||
          (tab === 'assets' && (own !== null || assetKindOfView(view) !== 'brand'))
            ? tab
            : DEFAULT_TEAM_TAB
        }
        filesCount={filesCount}
        title={name}
        icon={own ? <MyWorkIcon /> : initialsOf(name)}
        tone={own ? 'sky' : 'brand'}
      >
        {children}
      </SpaceShell>
    );
  }
  // The reader's own space draws at once, as it always has, on what the page knows of it; who is in it fills in.
  if (load.state === 'loading' && !(own && tab !== 'people')) return <TeamPageSkeleton />;
  const details =
    load.state === 'found'
      ? load.details
      : { team: teamOfOwn(own!), members: [], inviteLink: null };
  const teamHelp = helpHref?.({ kind: 'team', id: teamId });

  return (
    <Suspense fallback={<TeamPageSkeleton />}>
      <TeamView
        details={details}
        reload={reload}
        viewerId={viewerId}
        helpHref={teamHelp}
        tab={tab}
        own={own !== null}
        filesCount={filesCount}
        content={children}
        onGone={() => {
          navigate({ kind: 'all' });
          landOnMyWork();
        }}
        audit={
          // The team's admins alone: drawn only when accounts says the reader runs the team, as the read checks too.
          details.team.myRole === 'admin' ? (
            // A block of the log's first rows' size while its code lands: the pane never empties (Work Tracker 1719).
            <Suspense fallback={<TeamMembersSkeleton />}>
              <AuditLog
                key={`audit-${teamId}`}
                teamId={teamId}
                teamName={details.team.name}
                members={details.members}
                helpHref={auditHelpOf(teamHelp)}
              />
            </Suspense>
          ) : null
        }
      />
    </Suspense>
  );
}

// The own space's tabs that need nothing accounts says of it.
const OWN_WITHOUT_DETAILS: ReadonlySet<SpaceTab> = new Set([
  'files',
  'dashboard',
  'archive',
  'trash',
  'assets',
]);

/** The own space as its token or the list names it, before its details are read. */
const teamOfOwn = ({ id, name, role }: OwnSpaceRef): TeamDetails['team'] => ({
  id,
  name,
  organisation: null,
  myRole: role,
  myMemberId: null,
  madeForPerson: true,
});

/** After leaving or deleting a team its card, and the control that was focused, are gone: the keyboard lands on the
 *  reader's own space's row in the sidebar, where the person now is, or (on a phone, where the sidebar is in its drawer) on the
 *  sections bar, rather than on the page's body. */
export function landOnMyWork(): void {
  const row = document.querySelector<HTMLElement>(
    `[data-explorer] aside [role="treeitem"][data-tree-label="${CSS.escape(ownSpaceName())}"]`,
  );
  row?.focus({ preventScroll: true });
  if (row && document.activeElement === row) return;
  document
    .querySelector<HTMLElement>(`[data-explorer] [${SECTIONS_BAR_ATTR}]`)
    ?.focus({ preventScroll: true });
}

function TeamPageSkeleton() {
  return (
    <div className="flex flex-col gap-5" aria-busy data-team-members-loading="">
      <div className="flex items-center gap-4">
        <span className={`size-14 shrink-0 rounded-2xl ${SKELETON}`} />
        <span className="flex flex-1 flex-col gap-2">
          <span className={`h-6 w-48 ${SKELETON}`} />
          <span className={`h-3.5 w-64 ${SKELETON}`} />
        </span>
      </div>
      <span className={`h-11 border-b border-slate-200 dark:border-slate-700`} />
      <TeamMembersSkeleton />
    </div>
  );
}

function TeamMembersSkeleton() {
  return (
    <div className={LIST_CARD}>
      <ul className="divide-y divide-slate-100 dark:divide-slate-700/60">
        {Array.from({ length: 3 }).map((_, i) => (
          <li key={i} className="flex items-center gap-3 px-4 py-3">
            <span className="h-8 w-8 animate-pulse rounded-full bg-slate-200 dark:bg-slate-700" />
            <span className="h-4 flex-1 animate-pulse rounded bg-slate-200 dark:bg-slate-700" />
            <span className="h-4 w-16 animate-pulse rounded bg-slate-200 dark:bg-slate-700" />
          </li>
        ))}
      </ul>
    </div>
  );
}

export function TeamNotFound() {
  const { words } = useExplorer();
  return (
    <div data-team-not-found="">
      <NotFoundCard title="Team not found">
        {`This team doesn’t exist, or you’re not a member of it. Ask an admin for an invite, or head back to your own ${words.lowerMany}.`}
      </NotFoundCard>
    </div>
  );
}

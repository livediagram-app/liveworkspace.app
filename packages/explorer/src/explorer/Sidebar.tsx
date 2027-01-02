'use client';

// The Explorer's sidebar (liveplanner's ExplorerSidebar): Overview (Home, Inbox, Shared With Me), Spaces (My Work
// and its folders, each team and its folders, Offline and its folders while it holds anything, each space ending in
// its own Library: its Image Gallery, Shape Libraries, Walkthroughs and Trash), and More (Recent and Archived, then the
// host's own rows). Rows carry toned
// tiles and the current row is a raised pill, in the host app's brand colour. The tree reads the folder store, so it
// costs no request of its own. A space opens and folds only when the person does it; inside an open space the current
// view's folders open, and its Library for its pages. A folded space holding the current view is drawn current.
//
// It is one keyboard tree (sidebar/useTreeNavigation): one tab stop, arrows, Home and End, Left and Right to fold and
// open, type-ahead. Folder rows and My Work carry a menu (⋯, right-click, Shift+F10) and rename in place.
//
// Organisations (one-explorer.md "The sidebar", Work Tracker 1540): Spaces keeps My Work and Offline, and each
// organisation the person is in is a section of its own, headed by its name with its Organisation button (its page)
// and, for its admins, New Team; it lists only the person's own teams in it. No space carries a Pro badge here: a
// space's own page says its plan.
import { useSpacesHere } from '@liveworkspace/ui/own-space';
import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import type { Folder } from '@liveworkspace/index-client';
import type { DropPlace } from '../drag/drag';
import {
  ClockIcon,
  FolderSolidIcon,
  HomeIcon,
  InboxIcon,
  LibraryIcon,
  MyWorkIcon,
  PlusIcon,
  ShareIcon,
  TeamIcon,
  ArchiveIcon,
  OrganisationIcon,
} from '../ui/icons';
import { inboxBadge } from './inbox/inbox-count';
import { teamsInboxCount } from '../organisations/inbox-count';
import { InlineRenameInput } from '../ui/InlineRenameInput';
import {
  explorerPath,
  sameView,
  SIDEBAR_LABELS,
  teamFilesView,
  withLens,
  type ExplorerView,
} from '../views';
import { useExplorer } from './context';
import { BrowserIcon, useHostExtras } from './host';
import { ThisBrowserSpaceRow } from './this-browser-space/ThisBrowserSpaceRow';
import { DefaultFolderMarker } from '../defaults/DefaultFolderMarker';
import {
  LOCAL_ROW_KEY,
  MY_WORK,
  isSpaceKey,
  rowsAbove,
  teamKey,
  type Expansion,
} from './sidebar/expansion';
import { HeaderIconButton } from '../ui/HeaderIconButton';
import { useFolderRowMenu, useMyWorkMenu, useTeamRowMenu } from './sidebar/rowMenus';
import { useTreeNavigation } from './sidebar/useTreeNavigation';
import { useExtras } from './extras';
import { useTeams } from '../teams/context';
import { LazyTeamPicture } from '../teams/lazy-team-logo';
import { NewTeamDialog } from './lazy-dialogs';
import { SidebarSignInNudge } from './SidebarSignInNudge';
import { MailIcon } from '../ui/library-icons';
import { spaceKeyOf, spaceTabOfView } from './space-tabs/space';
import { SIDEBAR_RENAME_FIELD, type SidebarRename, SidebarRow } from './SidebarRow';

export { SIDEBAR_RENAME_FIELD, SidebarRow } from './SidebarRow';

/** The rows to open so the current view's own row shows inside its space: every folder down to a folder (rowsAbove).
 *  Never a space: a space opens and folds only when the person does it (one-explorer.md, Work Tracker 1420). Empty for
 *  a view with no row inside a space (a space's tabs are its own row's, one-explorer.md "A space's tabs"). */
export function rowsForView(view: ExplorerView, byId: Parameters<typeof rowsAbove>[1]): string[] {
  const folder = view.kind === 'folder' ? view.id : view.kind === 'team' ? view.folderId : null;
  return folder ? rowsAbove(folder, byId).filter((key) => !isSpaceKey(key)) : [];
}

/** Opens the current view's rows (rowsForView) as it changes, before paint: only ever adds to what is open, and once
 *  per change of the rows it needs, so a row the person folds stays folded until the view (or its place) changes. */
function useOpenCurrentRows(
  view: ExplorerView,
  byId: Parameters<typeof rowsAbove>[1],
  expansion: Pick<Expansion, 'expand'>,
): void {
  const rows = rowsForView(view, byId).join('\n');
  // The view's place, its lens left out: typing in the field is no change of view.
  const place = explorerPath(withLens(view, ''));
  useLayoutEffect(() => {
    if (rows) expansion.expand(...rows.split('\n'));
  }, [rows, place, expansion]);
}

/** The space holding the view (My Work, a team, Offline); null outside one. While that space is folded its row is
 *  drawn as the current one, so the sidebar always shows where you are. */
export function spaceOfView(
  view: ExplorerView,
  byId: Parameters<typeof rowsAbove>[1],
): string | null {
  if (view.kind === 'team') return teamKey(view.id);
  if (view.kind === 'offline') return LOCAL_ROW_KEY;
  const tab = spaceTabOfView(view);
  if (tab) return spaceKeyOf(tab.space);
  if (view.kind === 'folder') return rowsAbove(view.id, byId)[0] ?? null;
  return null;
}

const START_FOLDS: ReadonlySet<string> = new Set();
const startFolds = () => START_FOLDS;

/** The open rows, from the Explorer's expansion store: read as the sidebar first renders, so it paints open where it
 *  was left.
 *  `inFolded(key)`: the current view sits inside that space, and it is folded. */
function useExpanded(view: ExplorerView) {
  const { expansion, folders } = useExplorer();
  const expanded = useSyncExternalStore(expansion.subscribe, expansion.get, startFolds);
  useOpenCurrentRows(view, folders.byId, expansion);
  const space = spaceOfView(view, folders.byId);
  const inFolded = (key: string) => space === key && !expanded.has(key);
  return { expanded, toggle: expansion.toggle, expand: expansion.expand, inFolded };
}

/** A sidebar row's rename field, in place of its name: an account folder's and a local one's. */
function SidebarGroup({
  title,
  first = false,
  children,
  after,
  action,
  dataOrganisation,
}: {
  title: string;
  first?: boolean;
  /** An organisation's section: its id, for tests and tours. */
  dataOrganisation?: string;
  children: ReactNode;
  // At the far right of the heading: a quiet icon button (Spaces' New Team).
  action?: ReactNode;
  // Below the group's rows, outside its tree: a tree holds only treeitems (and their groups), so a link there is
  // read as a broken tree.
  after?: ReactNode;
}) {
  const id = useId();
  const empty = Array.isArray(children) ? children.every((c) => !c) : !children;
  return (
    <section {...(dataOrganisation ? { 'data-sidebar-organisation': dataOrganisation } : {})}>
      <div className={`flex items-center pb-2 pl-2.5 pr-1 ${first ? '' : 'mt-6 pt-1'}`}>
        <h2
          id={id}
          className="h-4 min-w-0 flex-1 truncate text-[11px] font-semibold uppercase leading-4 tracking-[0.1em] text-slate-500 dark:text-slate-400"
        >
          {title}
        </h2>
        {action ? (
          <div className="-my-1.5 flex shrink-0 pointer-coarse:-my-3.5">{action}</div>
        ) : null}
      </div>
      {/* A section with no rows (an organisation run with none of its teams joined) holds no tree: an empty tree is a
          broken one. */}
      {empty ? null : (
        <ul role="tree" aria-labelledby={id}>
          {children}
        </ul>
      )}
      {after}
    </section>
  );
}

function FolderSubtree({
  folder,
  depth,
  expanded,
  toggle,
  rename,
}: {
  folder: Folder;
  depth: number;
  expanded: ReadonlySet<string>;
  toggle: (key: string) => void;
  rename: SidebarRename;
}) {
  const { folders, view, navigate } = useExplorer();
  const kids = folders.childrenOf(folder.id, folder.teamId);
  const target: ExplorerView = folder.teamId
    ? { kind: 'team', id: folder.teamId, folderId: folder.id }
    : { kind: 'folder', id: folder.id };
  const renaming = rename.renamingId === folder.id;
  const menu = useFolderRowMenu(folder, { renaming, onRename: rename.setRenamingId });
  return (
    <SidebarRow
      icon={<FolderSolidIcon open={expanded.has(folder.id)} />}
      label={folder.name}
      onContextMenu={menu.onContextMenu}
      trailing={menu.trailing}
      renaming={
        renaming ? (
          <InlineRenameInput
            initial={folder.name}
            ariaLabel={`Rename ${folder.name}`}
            onCommit={(name) => {
              rename.setRenamingId(null);
              const next = name.trim();
              if (next && next !== folder.name) void folders.rename(folder.id, next);
            }}
            onCancel={() => rename.setRenamingId(null)}
            className={SIDEBAR_RENAME_FIELD}
          />
        ) : null
      }
      selected={sameView(view, target)}
      onActivate={() => navigate(target)}
      depth={depth}
      dropTo={{ teamId: folder.teamId, folderId: folder.id }}
      dragFolder={folder}
      marker={<DefaultFolderMarker folderId={folder.id} />}
      expandable={kids.length > 0}
      expanded={expanded.has(folder.id)}
      onToggleExpand={() => toggle(folder.id)}
    >
      {kids.map((f) => (
        <FolderSubtree
          key={f.id}
          folder={f}
          depth={depth + 1}
          expanded={expanded}
          toggle={toggle}
          rename={rename}
        />
      ))}
    </SidebarRow>
  );
}

const MY_WORK_ROOT: DropPlace = { teamId: null, folderId: null };

/** A team of the person's and its folders, in Spaces or under its organisation. */
function TeamRow({
  team,
  expanded,
  toggle,
  rename,
  lit,
}: {
  team: { id: string; name: string };
  expanded: ReadonlySet<string>;
  toggle: (key: string) => void;
  rename: SidebarRename;
  lit: (key: string) => boolean;
}) {
  const { folders, navigate } = useExplorer();
  const roots = folders.childrenOf(null, team.id);
  const key = teamKey(team.id);
  const menu = useTeamRowMenu(team, { onRename: rename.setRenamingId });
  const selected = lit(key);
  return (
    <SidebarRow
      icon={<TeamIcon />}
      tone="indigo"
      // Its own logo, else its brand kit logo, in place of the team glyph (accounts.md "The team's logo").
      picture={(tile) => (
        <LazyTeamPicture teamId={team.id} size="tile" current={selected} fallback={tile} />
      )}
      label={team.name}
      onContextMenu={menu.onContextMenu}
      trailing={menu.trailing}
      selected={selected}
      onActivate={() => navigate(teamFilesView(team.id))}
      depth={0}
      dropTo={{ teamId: team.id, folderId: null }}
      expandable={roots.length > 0}
      expanded={expanded.has(key)}
      onToggleExpand={() => toggle(key)}
    >
      {roots.map((f) => (
        <FolderSubtree
          key={f.id}
          folder={f}
          depth={1}
          expanded={expanded}
          toggle={toggle}
          rename={rename}
        />
      ))}
    </SidebarRow>
  );
}

export function Sidebar() {
  const { view, navigate, folders, teams, inbox, hasInbox, viewerId, spaceName } = useExplorer();
  const { sidebarLinks } = useHostExtras();
  // With no space of their own (ending-a-space.md) there is no row for one.
  const { own, none } = useSpacesHere();
  const { expanded, toggle, inFolded } = useExpanded(view);
  // The space whose page (on any of its tabs) is open: its row is lit.
  const tabOf = spaceTabOfView(view);
  const tabKey = tabOf ? spaceKeyOf(tabOf.space) : null;
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const rename: SidebarRename = { renamingId, setRenamingId };
  const myWorkMenu = useMyWorkMenu({ onRename: setRenamingId });
  const navRef = useRef<HTMLElement>(null);
  const tree = useTreeNavigation(navRef);
  const { sharedCount, signedIn, signInHref } = useExtras();
  const { myTeams, canRun, organisations, organisationOf } = useTeams();
  // New Team: `true` from Spaces (a new organisation), or the organisation it is made in.
  const [newTeam, setNewTeam] = useState<false | true | { id: string; name: string }>(false);
  // A team whose organisation accounts named shows under it; the rest (before accounts' list is read, or a team
  // listed only in the token) stay in Spaces.
  const known = new Set(organisations.map((o) => o.id));
  const unsorted = teams.filter((t) => !known.has(organisationOf.get(t.id) ?? ''));
  const lit = (key: string) => tabKey === key || inFolded(key);
  const invites = myTeams?.invitations.length ?? 0;
  const is = (v: ExplorerView) => sameView(view, v);
  const myRoots = folders.childrenOf(null, null);
  return (
    <nav
      ref={navRef}
      aria-label="Sections"
      className="text-sm"
      onKeyDown={tree.onKeyDown}
      onFocus={tree.onFocus}
      onBlur={tree.onBlur}
    >
      <SidebarGroup title="Overview" first>
        <SidebarRow
          icon={<HomeIcon />}
          tone="sky"
          label={SIDEBAR_LABELS.home}
          selected={view.kind === 'home'}
          onActivate={() => navigate({ kind: 'home' })}
          depth={0}
        />
        {hasInbox ? (
          <SidebarRow
            icon={<InboxIcon />}
            tone="violet"
            label={SIDEBAR_LABELS.inbox}
            selected={view.kind === 'inbox'}
            onActivate={() => navigate({ kind: 'inbox' })}
            depth={0}
            badge={
              // With team invitations and what waits from organisations, listed above the Inbox's rows.
              (inboxBadge(inbox.data, viewerId) ?? 0) + teamsInboxCount(myTeams) || undefined
            }
          />
        ) : null}
        <SidebarRow
          icon={<ShareIcon />}
          tone="emerald"
          label={SIDEBAR_LABELS.shared}
          selected={view.kind === 'shared'}
          onActivate={() => navigate({ kind: 'shared' })}
          depth={0}
          badge={sharedCount}
          badgeLabel={sharedCount === undefined ? undefined : `${sharedCount} shared with you`}
        />
      </SidebarGroup>
      <SidebarGroup
        title="Spaces"
        // Not while a guest's People is open: it asks for an account itself (one-explorer.md "A guest's People").
        after={
          !signedIn && signInHref && view.kind !== 'people' ? (
            <SidebarSignInNudge href={signInHref} />
          ) : null
        }
        action={
          !signedIn && signInHref ? null : canRun ? (
            <HeaderIconButton label={SIDEBAR_LABELS.newTeam} onClick={() => setNewTeam(true)}>
              <PlusIcon />
            </HeaderIconButton>
          ) : null
        }
      >
        {none ? null : (
          <SidebarRow
            icon={<MyWorkIcon />}
            tone="sky"
            // Its logo, as any space's (accounts.md "The team's logo"), else the mark it always had.
            picture={
              own?.converted
                ? (tile) => (
                    <LazyTeamPicture
                      teamId={own.id}
                      size="tile"
                      current={tabKey === MY_WORK}
                      fallback={tile}
                    />
                  )
                : undefined
            }
            label={spaceName(null)}
            // Lit on every one of its tabs (Files, Assets, Trash), and while folded over a folder inside it.
            selected={tabKey === MY_WORK || inFolded(MY_WORK)}
            onActivate={() => navigate({ kind: 'all' })}
            depth={0}
            dropTo={MY_WORK_ROOT}
            expandable={myRoots.length > 0}
            expanded={expanded.has(MY_WORK)}
            onToggleExpand={() => toggle(MY_WORK)}
            onContextMenu={myWorkMenu.onContextMenu}
            trailing={myWorkMenu.trailing}
          >
            {myRoots.map((f) => (
              <FolderSubtree
                key={f.id}
                folder={f}
                depth={1}
                expanded={expanded}
                toggle={toggle}
                rename={rename}
              />
            ))}
          </SidebarRow>
        )}
        {unsorted.map((t) => (
          <TeamRow
            key={t.id}
            team={t}
            expanded={expanded}
            toggle={toggle}
            rename={rename}
            lit={lit}
          />
        ))}
        {/* While this browser holds anything (one-explorer.md "Offline, a Space"). */}
        <ThisBrowserSpaceRow expanded={expanded} toggle={toggle} rename={rename} />
        {/* Shown while an invitation waits, or while its view is open, so the highlight never vanishes. */}
        {/* With an Inbox, invitations wait there instead (owner, 2026-12-12). */}
        {signedIn && !hasInbox && (invites > 0 || view.kind === 'invites') ? (
          <SidebarRow
            icon={<MailIcon />}
            tone="violet"
            label={SIDEBAR_LABELS.invites}
            selected={view.kind === 'invites'}
            onActivate={() => navigate({ kind: 'invites' })}
            depth={0}
            badge={invites || undefined}
            badgeLabel={`${invites} waiting`}
            badgeTone="brand"
          />
        ) : null}
        {newTeam ? (
          <NewTeamDialog
            organisation={newTeam === true ? null : newTeam}
            onClose={() => setNewTeam(false)}
            onMade={(team) => navigate(teamFilesView(team.id))}
          />
        ) : null}
      </SidebarGroup>
      {organisations.map((org) => {
        const mine = teams.filter((t) => organisationOf.get(t.id) === org.id);
        const here = view.kind === 'organisation' && view.id === org.id;
        // An organisation with none of the person's teams (its last moved out) shows only to its admins, who can
        // delete it from its page; anyone else's sidebar drops it.
        if (mine.length === 0 && org.role !== 'admin') return null;
        return (
          <SidebarGroup
            key={org.id}
            title={org.name}
            dataOrganisation={org.id}
            action={
              <>
                <HeaderIconButton
                  label={`${org.name}: ${SIDEBAR_LABELS.organisation}`}
                  dataId={here ? 'organisation-current' : 'organisation'}
                  onClick={() => navigate({ kind: 'organisation', id: org.id })}
                >
                  <OrganisationIcon />
                </HeaderIconButton>
                {org.role === 'admin' && canRun ? (
                  <HeaderIconButton
                    label={`${org.name}: ${SIDEBAR_LABELS.newTeam}`}
                    dataId="organisation-new-team"
                    onClick={() => setNewTeam({ id: org.id, name: org.name })}
                  >
                    <PlusIcon />
                  </HeaderIconButton>
                ) : null}
              </>
            }
          >
            {mine.map((t) => (
              <TeamRow
                key={t.id}
                team={t}
                expanded={expanded}
                toggle={toggle}
                rename={rename}
                lit={lit}
              />
            ))}
          </SidebarGroup>
        );
      })}
      <SidebarGroup title="More">
        {/* Recent and Archived span every space, so they stay out of any one space. */}
        <SidebarRow
          icon={<ClockIcon />}
          label="Recent"
          selected={is({ kind: 'recent' })}
          onActivate={() => navigate({ kind: 'recent' })}
          depth={0}
        />
        {/* No menu, no rename, no drops: a place of its own, out of every list. */}
        <SidebarRow
          icon={<ArchiveIcon />}
          label={SIDEBAR_LABELS.archived}
          // A space's Archive is its page's tab, and lights the space.
          selected={view.kind === 'archived' && !tabOf}
          onActivate={() => navigate({ kind: 'archived' })}
          depth={0}
        />
        {/* The host's own rows (Offline's hand-off on liveworkspace.app): each leaves for its page. */}
        {sidebarLinks.map((link) => (
          <SidebarRow
            key={link.id}
            icon={link.icon === 'browser' ? <BrowserIcon /> : <LibraryIcon />}
            tone={link.icon === 'browser' ? 'teal' : undefined}
            label={link.label}
            selected={false}
            onActivate={() => window.location.assign(link.href)}
            depth={0}
          />
        ))}
      </SidebarGroup>
    </nav>
  );
}

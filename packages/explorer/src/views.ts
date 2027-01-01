import { withoutTrailingSlashes } from '@liveworkspace/api-schema/url-slashes';
// The Explorer's views and their addresses. The host app owns routing (Next.js in each app): it reads the
// view from its URL with `viewFromLocation`, renders <Explorer view=…>, and the Explorer asks it to go
// elsewhere through `onNavigate`. `explorerPath` gives each view's address for links, so a view can open
// in a new tab. Folder and team ids ride the query string, as liveplanner's do (a static export
// cannot enumerate ids).

// A list's filter lens (explorer-filters.md), the string the field and chips edit, as `?q=`. Absent or empty:
// unfiltered.
type Lensed = { q?: string };

export type ExplorerView =
  // Recent (Home's See More) and what was shared with you lately.
  | { kind: 'home' }
  // My Work's Dashboard (one-explorer.md "A space's Dashboard"): its second tab, after Files (`all`), which it opens on.
  | { kind: 'dashboard' }
  // My Work's Files: your root folders and the items in no folder.
  | ({ kind: 'all' } & Lensed)
  | ({ kind: 'recent' } & Lensed)
  // Shared with me: items reached through a link.
  | ({ kind: 'shared' } & Lensed)
  // A space's Trash, its Trash tab (one-explorer.md "A space's tabs"): My Work's with neither, a team's with `team`,
  // Offline's with `offline`.
  | { kind: 'trash'; team?: string; offline?: true }
  // My Work's Usage tab (one-explorer.md "A space's tabs"): the person's own usage against their limits. A team's is
  // its team view's `tab`.
  | { kind: 'usage' }
  // My Work's People tab (accounts.md "Sharing My Work"): who its owner has added. A team's is its team view's `tab`.
  // `at` names what it opens at, as a team's does.
  | { kind: 'people'; at?: string }
  // What is archived, out of every other list and closed until brought back: in every space the person is in (More's
  // Archived), or in one space, its Archive tab: My Work's (`team` null), a team's, Offline's.
  | { kind: 'archived'; team?: string | null; offline?: true }
  // Open actions and unresolved threads, across every app.
  | { kind: 'inbox' }
  // Search results: every item the person can open, narrowed by the lens (words and filters).
  | { kind: 'search'; q: string }
  | ({ kind: 'folder'; id: string } & Lensed)
  // A team's view: at its root a tab (Files, which every door names, its Dashboard, the address's default, People,
  // Usage or, for admins, its Audit Log),
  // or one of its folders. Its Assets and Trash tabs are the team's Assets kinds and Trash below, but for its Brand,
  // an Assets kind drawn by the team's page (`tab: 'brand'`, Work Tracker 1720). `at` names the member People opens at
  // (a press on the Dashboard's People).
  // `own`: the space is the reader's own (ownSpaceView), on a tab only a team's address names.
  | ({
      kind: 'team';
      id: string;
      folderId?: string;
      tab?: TeamTab;
      at?: string;
      own?: true;
    } & Lensed)
  // The team invitations waiting for the person, each answered where teams are run.
  | { kind: 'invites' }
  // An organisation's page (one-explorer.md "An organisation's page"): its Teams, the default, People, Billing, Join
  // Requests and Audit Log.
  | { kind: 'organisation'; id: string; tab?: OrganisationTab }
  // A space's Assets tab, one kind at a time (one-explorer.md "A space's tabs"): My Work's without `team`, a team's
  // with it. Its images, from the host's media source (only where the host has one); `at` the picture it opens at (a
  // press on the Dashboard's Most Used Images).
  | { kind: 'gallery'; team?: string; at?: string }
  // Its shape libraries and Library items (only where the host has them).
  | { kind: 'shape-libraries'; team?: string }
  // The walkthroughs on its items (only where the host records them).
  | { kind: 'walkthroughs'; team?: string }
  // My Work's Brand: the person's own kit (brand-kit.md "Where people edit it"); a team's is its team view's tab.
  | { kind: 'brand' }
  // What the host app keeps only in this browser (only where the host can read it: the app's own address), narrowed
  // by the lens in this browser, since the index never sees them. At its root, or in one of its own folders.
  | ({ kind: 'offline'; folder?: string } & Lensed);

/** How a view takes the lens: `scoped` (its breadcrumb is the place), `aggregate` (it lists every place), or
 *  null for a view that lists no items of its own (typing there opens Search results). */
/** The tabs a team's view itself shows at its root, in the order they are drawn; the Dashboard is the address's default
 *  and rides no `tab` in it (one-explorer.md "A team's page"), so an older link to it still lands there, while every
 *  door into a team names Files (`teamFilesView`, Work Tracker 1895). Its Assets and Trash tabs are views of their own.
 *  An older link's `tab=library` is the Dashboard, by being no tab named here. `brand` is the team's page's Brand, a kind of
 *  its Assets folder (Work Tracker 1720), written `tab=assets&kind=brand`; an older link's `tab=brand` still lands there. */
export const TEAM_TABS = [
  'files',
  'dashboard',
  'courses',
  'brand',
  'people',
  'usage',
  'audit',
] as const;
export type TeamTab = (typeof TEAM_TABS)[number];
export const DEFAULT_TEAM_TAB = 'dashboard' satisfies TeamTab;

/** An organisation's page's tabs, in the order they are drawn; Teams is the default and rides no `tab`. */
export const ORGANISATION_TABS = [
  'teams',
  'courses',
  'people',
  'billing',
  'requests',
  'audit',
] as const;
export type OrganisationTab = (typeof ORGANISATION_TABS)[number];
export const DEFAULT_ORGANISATION_TAB: OrganisationTab = 'teams';

/** A team's Files tab, its root list, and where the team opens (Work Tracker 1895): its sidebar row, Search's team
 *  results, a breadcrumb, Open Containing Folder and the editor panel go here. */
export const teamFilesView = (id: string): ExplorerView => ({ kind: 'team', id, tab: 'files' });

function teamTabOf(raw: string | null | undefined): TeamTab {
  return TEAM_TABS.includes(raw as TeamTab) ? (raw as TeamTab) : DEFAULT_TEAM_TAB;
}

type LensViewKind = 'scoped' | 'aggregate';

const LENS_VIEWS: Partial<Record<ExplorerView['kind'], LensViewKind>> = {
  all: 'scoped',
  folder: 'scoped',
  team: 'scoped',
  recent: 'aggregate',
  shared: 'aggregate',
  search: 'aggregate',
  // One place, this browser: a Space token does not apply, as on any scoped view.
  offline: 'scoped',
};

export function lensViewOf(kind: ExplorerView['kind']): LensViewKind | null {
  return LENS_VIEWS[kind] ?? null;
}

/** The lens string a view carries ('' for none). */
export function viewLens(view: ExplorerView): string {
  return 'q' in view ? (view.q ?? '') : '';
}

/** The view with this lens (collapsed whitespace; none when empty). A view with no lens is returned as it is. */
export function withLens(view: ExplorerView, q: string): ExplorerView {
  if (lensViewOf(view.kind) === null) return view;
  const lens = q.split(/\s+/).filter(Boolean).join(' ');
  if (view.kind === 'search') return { ...view, q: lens };
  const { q: _old, ...rest } = view as ExplorerView & Lensed;
  return (lens ? { ...rest, q: lens } : rest) as ExplorerView;
}

export type ExplorerViewKind = ExplorerView['kind'];

/** The views that list items (and folders): every view but those drawn by panes of their own. */
export type ItemsView = Exclude<
  ExplorerView,
  {
    kind:
      | 'home'
      | 'inbox'
      | 'invites'
      | 'gallery'
      | 'shape-libraries'
      | 'walkthroughs'
      | 'brand'
      | 'offline'
      | 'usage'
      | 'people'
      | 'dashboard'
      | 'organisation';
  }
>;

export const DEFAULT_BASE_PATH = '/explorer';

const enc = encodeURIComponent;

/** The address of a view under `base` (default `/explorer`), its lens as `q` last. */
export function explorerPath(view: ExplorerView, base = DEFAULT_BASE_PATH): string {
  const b = withoutTrailingSlashes(base);
  const q = viewLens(view);
  const lens = (joiner: string) => (q ? `${joiner}q=${enc(q)}` : '');
  switch (view.kind) {
    case 'search':
      return `${b}/search${lens('?')}`;
    case 'folder':
      return `${b}/folder?id=${enc(view.id)}${lens('&')}`;
    case 'team': {
      if (view.folderId) {
        return `${b}/team?id=${enc(view.id)}&folder=${enc(view.folderId)}${lens('&')}`;
      }
      // Brand is a kind of the Assets folder: its address names the folder and the kind.
      const tab =
        view.tab === 'brand'
          ? '&tab=assets&kind=brand'
          : view.tab && view.tab !== DEFAULT_TEAM_TAB
            ? `&tab=${view.tab}`
            : '';
      const at = view.at && view.tab === 'people' ? `&at=${enc(view.at)}` : '';
      return `${b}/team?id=${enc(view.id)}${tab}${at}${lens('&')}`;
    }
    // livediagram's address for its gallery, kept so its links still land. A team's adds `?team=`.
    case 'gallery':
      return `${b}/images${view.team ? `?team=${enc(view.team)}` : ''}${view.at ? `${view.team ? '&' : '?'}at=${enc(view.at)}` : ''}`;
    case 'shape-libraries':
    case 'walkthroughs':
      return `${b}/${view.kind}${view.team ? `?team=${enc(view.team)}` : ''}`;
    case 'brand':
      return `${b}/brand`;
    case 'people':
      return `${b}/people${view.at ? `?at=${enc(view.at)}` : ''}`;
    case 'organisation': {
      const tab = view.tab && view.tab !== DEFAULT_ORGANISATION_TAB ? `&tab=${view.tab}` : '';
      return `${b}/organisation?id=${enc(view.id)}${tab}`;
    }
    // My Work's Trash keeps the one Trash's old address, so an old link lands on it.
    case 'trash':
      if (view.offline) return `${b}/trash?space=offline`;
      return `${b}/trash${view.team ? `?team=${enc(view.team)}` : ''}`;
    // A space's Archive keeps the one Archived address, which every old link and an editor's card open.
    case 'archived':
      if (view.offline) return `${b}/archived?space=offline`;
      if (view.team === undefined) return `${b}/archived`;
      return `${b}/archived?${view.team === null ? 'space=mine' : `team=${enc(view.team)}`}`;
    case 'offline':
      return view.folder
        ? `${b}/offline?folder=${enc(view.folder)}${lens('&')}`
        : `${b}/offline${lens('?')}`;
    default:
      return `${b}/${view.kind}${lens('?')}`;
  }
}

/** Which view an address shows. Unknown addresses (the retired `/timeline` among them), and folder or team ones
 *  without an id, are Home. */
export function viewFromLocation(
  pathname: string,
  search: URLSearchParams | string = '',
  base = DEFAULT_BASE_PATH,
): ExplorerView {
  const params = typeof search === 'string' ? new URLSearchParams(search) : search;
  const b = withoutTrailingSlashes(base);
  const path = withoutTrailingSlashes(pathname);
  const section = path.startsWith(`${b}/`) ? path.slice(b.length + 1) : '';
  const id = params.get('id');
  const q = params.get('q') ?? '';
  const lensed = (view: ExplorerView) => withLens(view, q);
  // A space's page addressed with its Assets tab and a kind (one-explorer.md "A space's tabs", Work Tracker 1717): a
  // team's `team?id=…&tab=assets&kind=…`, My Work's on its Dashboard or Files. That kind's own page, the folder open at
  // it; no kind, or one not known, is Images. A team's Brand is its team view's (Work Tracker 1720), as the older
  // `tab=brand` below is.
  if (params.get('tab') === 'assets' && params.get('kind') === 'brand' && section === 'team' && id)
    return { kind: 'team', id, tab: 'brand' };
  if (
    params.get('tab') === 'assets' &&
    (section === 'dashboard' || section === 'all' || (section === 'team' && id))
  )
    return spaced(
      ASSET_KIND_OF_PARAM[params.get('kind') ?? ''] ?? 'gallery',
      section === 'team' ? id : null,
    );
  switch (section) {
    case 'all':
    case 'recent':
    case 'shared':
      return lensed({ kind: section });
    case 'trash': {
      if (params.get('space') === 'offline') return { kind: 'trash', offline: true };
      const team = params.get('team');
      return team ? { kind: 'trash', team } : { kind: 'trash' };
    }
    case 'archived': {
      const space = params.get('space');
      if (space === 'offline') return { kind: 'archived', offline: true };
      if (space === 'mine') return { kind: 'archived', team: null };
      const team = params.get('team');
      return team ? { kind: 'archived', team } : { kind: 'archived' };
    }
    case 'inbox':
    case 'home':
    case 'invites':
    case 'usage':
    case 'dashboard':
    case 'brand':
      return { kind: section };
    case 'people': {
      const at = params.get('at');
      return at ? { kind: 'people', at } : { kind: 'people' };
    }
    case 'shape-libraries':
    case 'walkthroughs':
      return spaced(section, params.get('team'));
    case 'offline': {
      const folder = params.get('folder');
      return lensed(folder ? { kind: 'offline', folder } : { kind: 'offline' });
    }
    case 'images': {
      const team = params.get('team');
      const at = params.get('at');
      return { kind: 'gallery', ...(team ? { team } : {}), ...(at ? { at } : {}) };
    }
    case 'search':
      return { kind: 'search', q };
    // The old Unsorted view: My Work's root already lists what is in no folder. The old Favourites view, removed
    // (one-explorer.md "Favourites removed"), lands on My Work too.
    case 'unsorted':
    case 'favourites':
      return lensed({ kind: 'all' });
    // The old Generated view: Search results, made by AI.
    case 'generated':
      return { kind: 'search', q: 'made-by:ai' };
    case 'folder':
      return id ? lensed({ kind: 'folder', id }) : { kind: 'home' };
    case 'organisation': {
      if (!id) return { kind: 'home' };
      const tab = ORGANISATION_TABS.find((t) => t === params.get('tab'));
      return tab && tab !== DEFAULT_ORGANISATION_TAB
        ? { kind: 'organisation', id, tab }
        : { kind: 'organisation', id };
    }
    case 'team': {
      if (!id) return { kind: 'home' };
      const folderId = params.get('folder');
      if (folderId) return lensed({ kind: 'team', id, folderId });
      // A lens is the Files list's: an older link carrying one and no tab (from when Files was the default) is Files.
      const raw = params.get('tab');
      const tab = raw === null && q ? 'files' : teamTabOf(raw);
      if (tab === DEFAULT_TEAM_TAB) return { kind: 'team', id };
      const at = params.get('at');
      if (tab === 'people' && at) return { kind: 'team', id, tab, at };
      return lensed({ kind: 'team', id, tab });
    }
    default:
      return { kind: 'home' };
  }
}

/** A view of the reader's own space, for somebody with none (liveworkspace/docs/specs/003-accounts/ending-a-space.md): its
 *  addresses open the space their new files go to instead, so a bookmark or a link home still opens somewhere of theirs. */
export function withoutOwnSpace(view: ExplorerView, spaceId: string | null): ExplorerView {
  if (spaceId === null) return view;
  switch (view.kind) {
    case 'all':
    case 'dashboard':
    case 'people':
    case 'usage':
    case 'brand':
      return teamFilesView(spaceId);
    case 'gallery':
    case 'shape-libraries':
    case 'walkthroughs':
      return view.team ? view : { ...view, team: spaceId };
    case 'trash':
      return view.team || view.offline ? view : { ...view, team: spaceId };
    case 'archived':
      return view.team || view.offline ? view : { ...view, team: spaceId };
    default:
      return view;
  }
}

/** A view of a space by its id, as the reader's own space where it is that (liveworkspace/docs/specs/003-accounts/
 *  own-space.md): their own space keeps the addresses it always had (`/explorer/all`, `/explorer/people`), and a link
 *  somebody else in it sends opens the same page. Its Courses and Audit Log have none of those, so they keep the id. */
export function ownSpaceView(view: ExplorerView, ownId: string | null): ExplorerView {
  if (ownId === null) return view;
  switch (view.kind) {
    case 'gallery':
    case 'shape-libraries':
    case 'walkthroughs':
    case 'trash': {
      if (view.team !== ownId) return view;
      const { team: _team, ...mine } = view;
      return mine;
    }
    case 'archived':
      return view.team === ownId ? { ...view, team: null } : view;
    case 'team': {
      if (view.id !== ownId) return view;
      if (view.folderId) return withLens({ kind: 'folder', id: view.folderId }, viewLens(view));
      switch (view.tab ?? DEFAULT_TEAM_TAB) {
        case 'files':
          return withLens({ kind: 'all' }, viewLens(view));
        case 'dashboard':
          return { kind: 'dashboard' };
        case 'people':
          return view.at ? { kind: 'people', at: view.at } : { kind: 'people' };
        case 'usage':
          return { kind: 'usage' };
        case 'brand':
          return { kind: 'brand' };
        default:
          return view.own ? view : { ...view, own: true };
      }
    }
    default:
      return view;
  }
}

/** The address an older link should be replaced with, or null when it is already the view's own: a team's
 *  `tab=brand` (before Brand moved into the Assets folder, Work Tracker 1720) is `tab=assets&kind=brand`. A host
 *  replaces it in place (no history entry, no scroll), so the address bar and a copied link name today's place. */
export function retiredAddressOf(
  pathname: string,
  search: URLSearchParams | string = '',
  base = DEFAULT_BASE_PATH,
): string | null {
  const params = typeof search === 'string' ? new URLSearchParams(search) : search;
  if (params.get('tab') !== 'brand') return null;
  if (withoutTrailingSlashes(pathname) !== `${withoutTrailingSlashes(base)}/team`) return null;
  const view = viewFromLocation(pathname, params, base);
  return view.kind === 'team' && view.tab === 'brand' ? explorerPath(view, base) : null;
}

/** The Assets kind a `kind=` names: its tab's word or its page's own name. */
const ASSET_KIND_OF_PARAM: Record<string, 'gallery' | 'shape-libraries' | 'walkthroughs'> = {
  images: 'gallery',
  gallery: 'gallery',
  shapes: 'shape-libraries',
  'shape-libraries': 'shape-libraries',
  walkthroughs: 'walkthroughs',
};

/** A space's Assets kind: My Work's, or a team's with `team`. */
function spaced(
  kind: 'gallery' | 'shape-libraries' | 'walkthroughs',
  team: string | null,
): ExplorerView {
  return team ? { kind, team } : { kind };
}

/** Whether two views show the same place, whatever their lens (the sidebar's highlight). */
export function sameView(a: ExplorerView, b: ExplorerView): boolean {
  return explorerPath(placeOf(a)) === explorerPath(placeOf(b));
}

/** A view without its lens, a team's without its tab, and any `at`: the place it shows. */
function placeOf(view: ExplorerView): ExplorerView {
  const { at: _at, ...bare } = withLens(view, '') as ExplorerView & { at?: string };
  if ((bare.kind !== 'team' && bare.kind !== 'organisation') || !bare.tab) return bare;
  const { tab: _tab, ...rest } = bare;
  return rest;
}

// The sidebar's words, Title Case, as liveplanner's (sidebar-structure.ts).
export const SIDEBAR_LABELS = {
  home: 'Home',
  inbox: 'Inbox',
  shared: 'Shared With Me',
  myWork: 'My Work',
  library: 'Library',
  trash: 'Trash',
  archived: 'Archived',
  newTeam: 'New Team',
  organisation: 'Organisation',
  invites: 'Invites',
  gallery: 'Image Gallery',
  shapeLibraries: 'Shape Libraries',
  walkthroughs: 'Walkthroughs',
  // The Explorer's place for items kept only in this browser: "Browser Storage" renamed to "Offline" by the owner on
  // 2026-11-19.
  thisBrowser: 'Offline',
} as const;

export const VIEW_TITLES: Record<Exclude<ExplorerViewKind, 'folder' | 'team'>, string> = {
  home: SIDEBAR_LABELS.home,
  inbox: SIDEBAR_LABELS.inbox,
  shared: SIDEBAR_LABELS.shared,
  all: SIDEBAR_LABELS.myWork,
  brand: SIDEBAR_LABELS.myWork,
  dashboard: SIDEBAR_LABELS.myWork,
  // A tab of My Work's page, whose heading names the space.
  usage: SIDEBAR_LABELS.myWork,
  people: SIDEBAR_LABELS.myWork,
  trash: SIDEBAR_LABELS.trash,
  archived: SIDEBAR_LABELS.archived,
  recent: 'Recent',
  search: 'Search results',
  invites: SIDEBAR_LABELS.invites,
  gallery: SIDEBAR_LABELS.gallery,
  'shape-libraries': SIDEBAR_LABELS.shapeLibraries,
  walkthroughs: SIDEBAR_LABELS.walkthroughs,
  offline: SIDEBAR_LABELS.thisBrowser,
  // An organisation's page, whose heading names it.
  organisation: SIDEBAR_LABELS.organisation,
};

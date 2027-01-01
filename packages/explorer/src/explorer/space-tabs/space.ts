// A space's tabs (liveworkspace/docs/specs/004-index/one-explorer.md "A space's tabs"): which space a view is in, which
// tab it is, and where each tab goes. Files, Assets and Trash are every space's, every space opening on Files, its first
// tab (Work Tracker 1895), and My Work and each team have a Dashboard after it (one-explorer.md "A space's Dashboard"); a team's page adds People, Usage and Audit Log, and its Brand as a
// kind of its Assets folder (Work Tracker 1720). Each tab is its own address, the Assets kinds and the Trash keeping the
// Library pages' old ones.

import type { TrashSpace } from '../../drag/drag';
import { spaceHostsOf } from '../../library/context';
import type { LibraryHostProps } from '../../library/types';
import { DEFAULT_TEAM_TAB, teamFilesView, type ExplorerView } from '../../views';
import { LOCAL_ROW_KEY, MY_WORK, teamKey } from '../sidebar/expansion';

/** Every tab a space's page can show, in the order they are drawn. */
const SPACE_TABS = [
  'files',
  'dashboard',
  'courses',
  'assets',
  'archive',
  'trash',
  'people',
  'usage',
  'audit',
] as const;
export type SpaceTab = (typeof SPACE_TABS)[number];

export const SPACE_TAB_LABELS: Record<SpaceTab, string> = {
  dashboard: 'Dashboard',
  files: 'Files',
  courses: 'Courses',
  assets: 'Assets',
  archive: 'Archive',
  trash: 'Trash',
  people: 'People',
  usage: 'Usage',
  audit: 'Audit Log',
};

/** The kinds the Assets tab switches between, in its order. Brand is a team's alone, where the host can read its kit
 *  (Work Tracker 1720): the team's page adds it (teams/page/TeamView.tsx), its view the team view's `tab: 'brand'`. */
export type AssetKind = 'gallery' | 'shape-libraries' | 'walkthroughs' | 'brand';

export const ASSET_LABELS: Record<AssetKind, string> = {
  gallery: 'Images',
  'shape-libraries': 'Shapes',
  walkthroughs: 'Walkthroughs',
  brand: 'Brand',
};

const isOffline = (space: TrashSpace): space is { offline: true } => 'offline' in space;

/** Whether a space is My Work (not a team, not Offline). */
export function isMyWork(space: TrashSpace): boolean {
  return !isOffline(space) && !space.team;
}

/** The team a space is, or null for My Work and Offline. */
export function teamOfSpace(space: TrashSpace): string | null {
  return isOffline(space) ? null : space.team;
}

/** The sidebar key of a space's own row: My Work's, a team's or Offline's. */
export function spaceKeyOf(space: TrashSpace): string {
  if (isOffline(space)) return LOCAL_ROW_KEY;
  return space.team ? teamKey(space.team) : MY_WORK;
}

/** A space's Trash as a view. */
export function trashViewOf(space: TrashSpace): ExplorerView {
  if (isOffline(space)) return { kind: 'trash', offline: true };
  return space.team ? { kind: 'trash', team: space.team } : { kind: 'trash' };
}

/** A space's Archive as a view. */
export function archiveViewOf(space: TrashSpace): ExplorerView {
  return isOffline(space)
    ? { kind: 'archived', offline: true }
    : { kind: 'archived', team: space.team };
}

/** A space's Files tab as a view: its root list. */
export function filesViewOf(space: TrashSpace): ExplorerView {
  if (isOffline(space)) return { kind: 'offline' };
  return space.team ? teamFilesView(space.team) : { kind: 'all' };
}

/** The kinds a space's Assets tab offers: where the host keeps each one. Offline keeps none. */
export function assetKindsOf(host: LibraryHostProps, space: TrashSpace): AssetKind[] {
  if (isOffline(space)) return [];
  const hosts = spaceHostsOf(host, space.team);
  return [
    ...(hosts.gallery ? (['gallery'] as const) : []),
    ...(hosts.library || hosts.shapeLibraries ? (['shape-libraries'] as const) : []),
    ...(hosts.walkthroughs ? (['walkthroughs'] as const) : []),
  ];
}

/** An Assets kind of a space, as a view. Brand is a team's page's own (My Work has none: its Images stand in). */
export function assetViewOf(kind: AssetKind, team: string | null): ExplorerView {
  if (kind === 'brand') return team ? { kind: 'team', id: team, tab: 'brand' } : { kind: 'brand' };
  return team ? { kind, team } : { kind };
}

/** The space a view is the tab of, and which tab: a space's Dashboard, its root list (Files), one of its Assets kinds,
 *  its Archive or Trash, or My Work's People or Usage. Null for any other view, a folder's included (a folder's page has no tabs). A team's
 *  Dashboard, Files, People, Usage and Audit Log are its team view's own tabs, and its Brand the Assets tab's. */
export function spaceTabOfView(view: ExplorerView): { space: TrashSpace; tab: SpaceTab } | null {
  switch (view.kind) {
    case 'dashboard':
      return { space: { team: null }, tab: 'dashboard' };
    case 'all':
      return { space: { team: null }, tab: 'files' };
    case 'usage':
      return { space: { team: null }, tab: 'usage' };
    case 'people':
      return { space: { team: null }, tab: 'people' };
    case 'brand':
      return { space: { team: null }, tab: 'assets' };
    case 'team':
      if (view.folderId) return null;
      return {
        space: { team: view.own ? null : view.id },
        tab: view.tab === 'brand' ? 'assets' : (view.tab ?? DEFAULT_TEAM_TAB),
      };

    case 'offline':
      return view.folder ? null : { space: { offline: true }, tab: 'files' };
    case 'gallery':
    case 'shape-libraries':
    case 'walkthroughs':
      return { space: { team: view.team ?? null }, tab: 'assets' };
    case 'trash':
      return {
        space: view.offline ? { offline: true } : { team: view.team ?? null },
        tab: 'trash',
      };
    case 'archived':
      if (view.offline) return { space: { offline: true }, tab: 'archive' };
      return view.team === undefined ? null : { space: { team: view.team }, tab: 'archive' };
    default:
      return null;
  }
}

/** Whether a view is a folder inside a space (My Work's, a team's, Offline's): its page is the space's on Files, with
 *  the space's head and tabs over the folder (one-explorer.md "A folder keeps its space's head"). */
export function inFolderView(view: ExplorerView): boolean {
  if (view.kind === 'folder') return true;
  if (view.kind === 'team') return Boolean(view.folderId);
  return view.kind === 'offline' && Boolean(view.folder);
}

/** Where a space's Assets folder opens (Work Tracker 1717): Images, else the space's first kind. */
export function assetsViewOf(
  kinds: readonly AssetKind[],
  team: string | null,
): ExplorerView | null {
  const kind = kinds[0];
  return kind ? assetViewOf(kind, team) : null;
}

/** The Assets kind a view is, or null for any other view: a team's Brand is its team view at `tab: 'brand'`. */
export function assetKindOfView(view: ExplorerView): AssetKind | null {
  if (view.kind === 'team') return !view.folderId && view.tab === 'brand' ? 'brand' : null;
  if (view.kind === 'brand') return 'brand';
  return view.kind === 'gallery' || view.kind === 'shape-libraries' || view.kind === 'walkthroughs'
    ? view.kind
    : null;
}

/** The id of the tab a space's panel is named by: the open Assets kind's own tab inside the folder, else the tab's. */
export function spaceTabIdOf(tab: SpaceTab, view: ExplorerView): string {
  const kind = tab === 'assets' ? assetKindOfView(view) : null;
  return kind ? `space-tab-assets-${kind}` : `space-tab-${tab}`;
}

// How many a space's Files tab counts, kept for the page's life so the count stays while another tab is open (only
// the Files list reads it), or 'none' for a root past the index's count cap, so no tab reads it again. One map per index
// client, as data/trash-count.ts keeps its counts, so two clients (an account's and another's, or two tests') never
// share a count. Bounded by the spaces a person is in.
const filesCountStores = new WeakMap<object, Map<string, number | 'none'>>();

function filesCountsOf(client: object): Map<string, number | 'none'> {
  let counts = filesCountStores.get(client);
  if (!counts) {
    counts = new Map();
    filesCountStores.set(client, counts);
  }
  return counts;
}

/** What a page knows of its space's Files count (one-explorer.md "A space's tabs", Work Tracker 1991): how many;
 *  'none' when there is none to show (a root past the index's count cap); null while the open Files list reads the
 *  root and will count it; undefined when the page knows nothing, and the tabs read the root once to count it. */
export type FilesCountNote = number | 'none' | null | undefined;

/** The space's Files count: the one just read (or 'none', past the cap), else the last one read on this page by this
 *  client, else null. */
export function filesCountOf(
  client: object,
  space: TrashSpace,
  fresh: FilesCountNote,
): number | 'none' | null {
  const key = spaceKeyOf(space);
  const filesCounts = filesCountsOf(client);
  if (typeof fresh === 'number' || fresh === 'none') {
    filesCounts.set(key, fresh);
    return fresh;
  }
  return filesCounts.get(key) ?? null;
}

/** The Explorer moved an item `by` into (+, restored) or out of (-, deleted) a space's Files: the count kept for its
 *  Files tab moves with it, so a tab drawn before Files is read again never shows the old number. Only an item at the
 *  root counts (the tab counts what the root lists), and only once a count is kept. */
export function moveFilesCount(
  client: object,
  item: { teamId: string | null; folderId: string | null; archivedAt?: number | null },
  by: number,
): () => void {
  const filesCounts = filesCountsOf(client);
  // What was archived and then deleted goes back to its Archive, never Files.
  if (!by || item.folderId !== null || item.archivedAt) return () => {};
  const key = spaceKeyOf({ team: item.teamId });
  const kept = filesCounts.get(key);
  if (typeof kept !== 'number') return () => {};
  filesCounts.set(key, Math.max(0, kept + by));
  return () => {
    const now = filesCounts.get(key);
    if (typeof now === 'number') filesCounts.set(key, Math.max(0, now - by));
  };
}

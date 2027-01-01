'use client';

// Where a space's tabs go (liveworkspace/docs/specs/004-index/one-explorer.md "A space's tabs"): the hooks the space's
// page and the team page read up front, apart from the tab bar (SpaceTabs), which loads from its own chunk.

import { useEffect, useMemo, useRef, useState } from 'react';
import { useArchiveCount } from '../../data/archive-count';
import { useTrashCount } from '../../data/trash-count';
import { viewList } from '../../data/viewLists';
import type { TrashSpace } from '../../drag/drag';
import { useLibraryHost } from '../../library/context';
import type { ExplorerView } from '../../views';
import { useExplorer } from '../context';
import { useTeams } from '../../teams/context';
import { readDashForTabs, useDashSettled } from '../space-dash/dash-cache';
import { useHostExtras } from '../host';
import { useThisBrowserFolders } from '../this-browser-store';
import { useThisBrowserArchivedCount } from '../ThisBrowser';
import {
  archiveViewOf,
  assetKindsOf,
  assetsViewOf,
  filesCountOf,
  filesViewOf,
  inFolderView,
  isMyWork,
  teamOfSpace,
  trashViewOf,
  type AssetKind,
  type FilesCountNote,
  type SpaceTab,
} from './space';

/** The Assets kinds a space offers (none: no Assets tab). */
export function useAssetKinds(space: TrashSpace): AssetKind[] {
  const host = useLibraryHost();
  // My Work's Brand, last, where the host reads the person's own kit (owner, 2026-12-12); a team's adds its own.
  const { host: teams } = useTeams();
  const ownBrand = isMyWork(space) && Boolean(teams?.ownBrandKit && teams.saveOwnBrandKit);
  const key = 'offline' in space ? 'offline' : (space.team ?? '');
  return useMemo(
    () => [...assetKindsOf(host, space), ...(ownBrand ? (['brand'] as const) : [])],
    // oxlint-disable-next-line react/exhaustive-deps -- `key` stands for `space`, a fresh object each render
    [host, key, ownBrand],
  );
}

/** A space's Dashboard as a view, or null for Offline, which has none (one-explorer.md "A space's Dashboard"). Here,
 *  in the space head's chunk, out of the Explorer's first load. */
export function dashboardViewOf(space: TrashSpace): ExplorerView | null {
  if ('offline' in space) return null;
  return space.team ? { kind: 'team', id: space.team } : { kind: 'dashboard' };
}

/** In a folder inside the space, what opens the space (its badge and name: its first tab, Files at its root, Work
 *  Tracker 1895); null on the space's own page, where they are its heading (one-explorer.md "A folder keeps its
 *  space's head"). */
export function useOpenSpace(space: TrashSpace): (() => void) | null {
  const { navigate, view } = useExplorer();
  if (!inFolderView(view)) return null;
  return () => navigate(filesViewOf(space));
}

/** Goes to one of a space's own tabs (its Dashboard, Files, Assets, Archive, Trash, My Work's People and Usage); false for a tab it doesn't
 *  own (a team's others). */
export function useSpaceTabNav(space: TrashSpace): (tab: SpaceTab) => boolean {
  const { navigate } = useExplorer();
  const kinds = useAssetKinds(space);
  return (tab) => {
    const dashboard = tab === 'dashboard' ? dashboardViewOf(space) : null;
    if (dashboard) navigate(dashboard);
    else if (tab === 'files') navigate(filesViewOf(space));
    else if (tab === 'archive') navigate(archiveViewOf(space));
    else if (tab === 'trash') navigate(trashViewOf(space));
    else if (tab === 'assets') {
      const to = assetsViewOf(kinds, teamOfSpace(space));
      if (to) navigate(to);
    } else if ((tab === 'usage' || tab === 'people') && isMyWork(space)) navigate({ kind: tab });
    else return false;
    return true;
  };
}

/** How many items a space's Files root holds, read from the index: 'none' when it can't say. */
async function readRootCount(
  list: NonNullable<ReturnType<typeof viewList>>,
  signal: AbortSignal,
): Promise<number | 'none'> {
  const { items, nextCursor, counts } = await list.load(null, signal);
  // A root longer than one page: the index's count of it whole (Work Tracker 1899), none past its cap.
  if (nextCursor === null) return items.filter(list.belongs).length;
  return counts && !counts.more ? counts.total : 'none';
}

/** The Files tab's count on a space's page (one-explorer.md "A space's tabs", Work Tracker 1991), as the tab draws it:
 *  a number (the badge), null while a read that will count it is out (the badge's room kept, unseen, so the count
 *  lands without moving the tabs), or undefined when there is none to show (no badge and no room: a root past the
 *  index's count cap, a read that failed). `note` is what the page knows (space.ts FilesCountNote): a count the list
 *  just read or one kept for the page, 'none', null while the open Files list reads the root, or nothing, when the
 *  space's root is read once here to count it (another tab, a folder, a filter set on Files), so the tabs read the same
 *  however the page was reached. Coming back to the page counts again, the kept count staying until the answer lands
 *  ("Coming back to the page"); the open Files list reads itself again and says. The Dashboard asks once its own read has settled, so it reads first. Offline counts
 *  its root from this browser's own list, with no read. */
export function useFilesCount(
  space: TrashSpace,
  tab: SpaceTab,
  note: FilesCountNote,
): number | null | undefined {
  const { client, folders, epoch, app, view, returns } = useExplorer();
  const offline = 'offline' in space;
  const team = offline ? undefined : (space.team ?? null);
  const key = `${team ?? ''}:${epoch}`;
  // The Dashboard asks once its own read has settled, so the first thing a space shows reads first.
  const dashSettled = useDashSettled(client, team === undefined ? null : (team ?? ''));
  const ask = note === undefined && (tab !== 'dashboard' || dashSettled) && !offline;

  // Offline's root, as its own list shows it: the live items and the folders there.
  const { thisBrowser } = useHostExtras();
  const localFolders = useThisBrowserFolders(offline && thisBrowser ? app : null);
  const local = useMemo(() => {
    if (!offline || !thisBrowser) return undefined;
    let n = 0;
    for (const i of thisBrowser.items) {
      if (i.trashedAt === null && !i.archivedAt && (i.folderId ?? null) === null) n += 1;
    }
    for (const f of localFolders) if (f.parentId === null) n += 1;
    return n;
  }, [offline, thisBrowser, localFolders]);

  const [read, setRead] = useState<{ key: string; items: number | 'none' | 'failed' } | null>(null);
  useEffect(() => {
    if (!ask) return;
    // A space's Files root always has a list; the guard is for the type.
    const list = viewList(client, filesViewOf({ team: team ?? null }));
    if (!list) return;
    const controller = new AbortController();
    readRootCount(list, controller.signal)
      .then((items) => setRead({ key, items }))
      .catch(() => {
        // A count is a nicety: the tab goes without one, and without its room. Not kept: the next page asks again.
        if (!controller.signal.aborted) setRead({ key, items: 'failed' });
      });
    return () => controller.abort();
    // oxlint-disable-next-line react/exhaustive-deps -- `key` stands for `team` and `epoch`
  }, [ask, client, key]);

  // A return the count has not caught up with: what was synced or moved since, in an app's own tab, isn't in it.
  const listed = tab === 'files' && !inFolderView(view);
  const counted = useRef(returns);
  const rootFolders = useRef(0);
  useEffect(() => {
    rootFolders.current = folders.childrenOf(null, team ?? null).length;
  });
  const [recount, setRecount] = useState<{ key: string; count: number } | null>(null);
  const again = typeof note === 'number' && !listed && !offline;
  useEffect(() => {
    if (listed) counted.current = returns;
    if (!again || counted.current === returns) return;
    const list = viewList(client, filesViewOf({ team: team ?? null }));
    if (!list) return;
    const controller = new AbortController();
    readRootCount(list, controller.signal)
      .then((items) => {
        counted.current = returns;
        if (items === 'none') return;
        const count = items + rootFolders.current;
        filesCountOf(client, { team: team ?? null }, count);
        setRecount({ key, count });
      })
      .catch(() => {
        // The kept count stays; the next return asks again.
      });
    return () => controller.abort();
  }, [again, listed, returns, client, team, key]);
  // Read from the store, which a delete or a restore since has moved too.
  const kept = again && recount?.key === key ? filesCountOf(client, space, undefined) : null;

  if (offline) return local;
  if (typeof kept === 'number') return kept;
  if (typeof note === 'number') return note;
  if (note === 'none') return undefined;
  if (!ask || read?.key !== key) return null;
  if (read.items === 'failed') return undefined;
  if (read.items === 'none') {
    filesCountOf(client, space, 'none');
    return undefined;
  }
  if (folders.loading) return null;
  const count = read.items + folders.childrenOf(null, team ?? null).length;
  filesCountOf(client, space, count);
  return count;
}

/** How many a space's Trash holds, for its Trash tab, which shows only while it holds something (one-explorer.md "A
 *  space's tabs", Work Tracker 1716): Offline's from this browser's list; My Work's and a team's from the reads the page
 *  already makes (data/trash-count.ts), asking for the space's Dashboard answer once for the page when neither has said
 *  (a page opened straight on Files, Assets or Usage). Null while unknown: the tab stays hidden until it is known. */
export function useTrashTabCount(space: TrashSpace, tab: SpaceTab): number | null {
  const { client } = useExplorer();
  const { thisBrowser } = useHostExtras();
  const offline = 'offline' in space;
  const team = offline ? null : (space.team ?? null);
  const count = useTrashCount(client, offline ? null : (team ?? ''));
  // The Dashboard's own read and the Trash's own list say it there; elsewhere the Dashboard's answer is asked for.
  const ask = !offline && count === null && tab !== 'dashboard' && tab !== 'trash';
  useEffect(() => {
    if (ask) readDashForTabs(client, team);
  }, [ask, client, team]);
  if (offline) {
    let n = 0;
    for (const i of thisBrowser?.items ?? []) if (i.trashedAt !== null && !i.archivedAt) n += 1;
    return n;
  }
  return count;
}

/** How many a space's Archive holds, for its Archive tab, which shows only while it holds something: known and asked as
 *  the Trash's is (useTrashTabCount), from the same Dashboard answer, so neither tab ever makes the other's read again.
 *  Null while unknown: the tab stays hidden, as it does with an index that doesn't say. Offline's from this browser's list,
 *  unknown while a host still reads it, so coming back from Bring Back lands where it left. */
export function useArchiveTabCount(space: TrashSpace, tab: SpaceTab): number | null {
  const { client } = useExplorer();
  const local = useThisBrowserArchivedCount();
  const offline = 'offline' in space;
  const team = offline ? undefined : (space.team ?? null);
  const count = useArchiveCount(client, team);
  const ask = team !== undefined && count === null && tab !== 'dashboard' && tab !== 'archive';
  useEffect(() => {
    if (ask) readDashForTabs(client, team);
  }, [ask, client, team]);
  return offline ? local : count;
}

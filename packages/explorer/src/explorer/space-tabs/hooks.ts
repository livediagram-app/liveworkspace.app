'use client';

// Where a space's tabs go (liveworkspace/docs/specs/004-index/one-explorer.md "A space's tabs"): the hooks the space's
// page and the team page read up front, apart from the tab bar (SpaceTabs), which loads from its own chunk.

import { useEffect, useMemo, useState } from 'react';
import {
  filledStamp,
  noteSpaceFilled,
  rootSaysFilled,
  useSpaceFilled,
} from '../../data/space-filled';
import { useTrashCount } from '../../data/trash-count';
import { viewList } from '../../data/viewLists';
import type { TrashSpace } from '../../drag/drag';
import { useLibraryHost } from '../../library/context';
import type { ExplorerView } from '../../views';
import { useExplorer } from '../context';
import { useTeams } from '../../teams/context';
import { readDashForTabs } from '../space-dash/dash-cache';
import { useHostExtras } from '../host';
import {
  assetKindsOf,
  assetsViewOf,
  filesCountOf,
  filesViewOf,
  isMyWork,
  teamOfSpace,
  trashViewOf,
  type AssetKind,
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

/** Goes to one of a space's own tabs (its Dashboard, Files, Assets, Trash, My Work's Usage); false for a tab it doesn't
 *  own (a team's others, its Usage among them). */
export function useSpaceTabNav(space: TrashSpace): (tab: SpaceTab) => boolean {
  const { navigate } = useExplorer();
  const kinds = useAssetKinds(space);
  return (tab) => {
    const dashboard = tab === 'dashboard' ? dashboardViewOf(space) : null;
    if (dashboard) navigate(dashboard);
    else if (tab === 'files') navigate(filesViewOf(space));
    else if (tab === 'trash') navigate(trashViewOf(space));
    else if (tab === 'assets') {
      const to = assetsViewOf(kinds, teamOfSpace(space));
      if (to) navigate(to);
    } else if (tab === 'usage' && isMyWork(space)) navigate({ kind: 'usage' });
    else return false;
    return true;
  };
}

/** The Files tab's count on a space's page (one-explorer.md "A space's tabs"): the one its list just read or last read
 *  on this page (`shown`), else, on another tab (the Dashboard once its own answer has landed, or Trash, Assets or
 *  Usage opened straight from its address), the space's root read once to count it, so the tabs read the same however
 *  the page was reached and the count never leaves an empty room after Files (Work Tracker 1756). Null while unknown,
 *  or for a root too long to read whole (the Files list shows no count then either). Offline counts nothing here. */
export function useFilesCount(
  space: TrashSpace,
  tab: SpaceTab,
  shown: number | null,
): number | null {
  const { client, folders, epoch } = useExplorer();
  const team = 'offline' in space ? undefined : (space.team ?? null);
  const key = `${team ?? ''}:${epoch}`;
  // On Files the list itself counts: no second read. The Dashboard asks once its own answer has landed (whether the
  // space holds files is known then), so the first thing a space shows reads first.
  const filled = useSpaceFilled(client, team === undefined ? null : (team ?? ''));
  const ask =
    shown === null &&
    tab !== 'files' &&
    (tab !== 'dashboard' || filled !== null) &&
    team !== undefined;

  const [read, setRead] = useState<{ key: string; items: number; startedAt: number } | null>(null);
  useEffect(() => {
    if (!ask) return;
    const list = viewList(client, filesViewOf({ team: team ?? null }));
    if (!list) return;
    const controller = new AbortController();
    const startedAt = filledStamp(client);
    list
      .load(null, controller.signal)
      .then(({ items, nextCursor }) => {
        const live = items.filter(list.belongs).length;
        // Any item at the root says the space holds files, whether or not the root was read whole.
        if (live > 0) noteSpaceFilled(client, team ?? '', true, startedAt);
        if (nextCursor === null) setRead({ key, items: live, startedAt });
      })
      .catch(() => {
        // A count is a nicety: the tab goes without one.
      });
    return () => controller.abort();
    // oxlint-disable-next-line react/exhaustive-deps -- `key` stands for `team` and `epoch`
  }, [ask, client, key]);
  // The root read whole, with no item and (once the folders are in) no folder: the space holds no files.
  const rootFolders = folders.loading ? null : folders.childrenOf(null, team ?? null).length;
  const readEmpty =
    read?.key === key && rootFolders !== null && rootSaysFilled(read.items, rootFolders) === false
      ? read.startedAt
      : null;
  useEffect(() => {
    if (readEmpty !== null) noteSpaceFilled(client, team ?? '', false, readEmpty);
  }, [client, team, readEmpty]);
  if (shown !== null) return shown;
  if (!ask || read?.key !== key || folders.loading) return null;
  return filesCountOf(client, space, read.items + folders.childrenOf(null, team ?? null).length);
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

/** Whether a space shows its Dashboard tab (one-explorer.md "A space's tabs", Work Tracker 1756): only while it holds
 *  files. True or false once a read the page makes has said (data/space-filled.ts); null while none has, when the tab
 *  row keeps its place but draws no tabs, so it never shows a Dashboard tab and takes it away. Away from the Dashboard,
 *  a page that has no answer asks for the Dashboard's once for the page's life (the Trash tab asks for the same one).
 *  Offline has no Dashboard: false. */
export function useDashboardTab(space: TrashSpace, tab: SpaceTab): boolean | null {
  const { client } = useExplorer();
  const offline = 'offline' in space;
  const team = offline ? null : (space.team ?? null);
  const filled = useSpaceFilled(client, offline ? null : (team ?? ''));
  // The Dashboard's own read says it there.
  const ask = !offline && filled === null && tab !== 'dashboard';
  useEffect(() => {
    if (ask) readDashForTabs(client, team);
  }, [ask, client, team]);
  return offline ? false : filled;
}

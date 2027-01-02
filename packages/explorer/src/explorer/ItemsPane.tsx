'use client';

// Every view that lists items (My Work, a folder, a team, Recent, Shared With Me,
// Search, the Trash): its header, its folder rows from the folder tree, and its items from one paged list,
// in the chosen layout. As livediagram's: cards by default; Shared With Me is a fixed list and the Trash its
// own grouped page, neither with the layout toggle; New Folder only where folders live. A folder is drawn inside its
// space's page on Files, under the space's head and tabs, with Back and its name under them (one-explorer.md "A folder keeps
// its space's head", Work Tracker 1836).

import { MoreFailed } from './MoreFailed';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Folder } from '@liveworkspace/index-client';
import type { TrashSpace } from '../drag/drag';
import { useShownFiles } from '../files/context';
import { PaneDropCover, useFileDrop } from '../files/FileDrop';
import { createAt } from './NewChoices';
import { folderPath, type FolderStore } from '../data/useFolders';
import { useItemList } from '../data/useItemList';
import { makeListLens, viewList, type ListLens, type SharedMeta } from '../data/viewLists';
import { isLensSet, parseLens, type ParsedLens } from '../lens';
import {
  explorerPath,
  lensViewOf,
  SIDEBAR_LABELS,
  teamFilesView,
  VIEW_TITLES,
  type ItemsView,
  viewLens,
  withLens,
  type ExplorerView,
} from '../views';
import { CardView } from './CardView';
import { useExplorer } from './context';
import { EMPTY_QUIET_LINK, EmptyPane, SkeletonRows } from './EmptyPane';
import { useFolderElsewhere } from './FolderInside';
import { FilteredEmpty, LensBar } from './lazy-lens';
import { LensIssues } from './LensIssues';
import { LensAnnouncer } from './LensAnnouncer';
import { ArchivedIntro, ArchivePane, DetailsView, TrashPane } from './lazy-panes';
import { useLensContext } from './SearchField';
import {
  OfflineUnread,
  ThisBrowserArchivedGroup,
  useThisBrowserArchived,
} from './ArchivedThisBrowser';
import { useHostExtras } from './host';
import { useArchivedAsk } from './useArchivedAsk';
import { ListView } from './ListView';
import { SharedList } from './SharedList';
import { TeamNotFound } from './TeamPane';
import { SpacePage } from './space-tabs/SpacePage';
import { SPACE_TAB_LABELS, type FilesCountNote } from './space-tabs/space';
import { NotFoundCard } from './NotFoundCard';
import { folderFallbackOf, useArrivedFromDelete } from './delete-arrival';
import { PaneHeader, type Crumb } from './PaneHeader';
import { viewTitle } from './view-title';
import { useIsPhone, useViewMode } from './useViewMode';
import { KindChips, KindChipsPlaceholder, kindChipsShown, SortMenu } from './team/LibraryToolbar';
import {
  kindCounts,
  kindCountsOf,
  readLibrarySort,
  sortLibrary,
  writeLibrarySort,
  type LibrarySort,
} from './team/library';
import type { RowOptions } from './rows';
import { Callout } from '@liveworkspace/ui/callout';
import { noteArchiveCount } from '../data/archive-count';
import { noteTrashCount } from '../data/trash-count';
import { useEndFanInOnChange, useFirstLoadFanIn } from '../ui/first-load';
import { useRootPlace } from './root-place';

export function ItemsPane({ view }: { view: ItemsView }) {
  const ctx = useExplorer();
  const { client, overlay, epoch, returns, folders, words, onCreate, viewerId, only, apps } = ctx;
  const [mode, setMode] = useViewMode();
  const phone = useIsPhone();
  // Details draws from its own chunk: a list that opens in it fetches the code while its items load.
  useEffect(() => {
    if (mode === 'details') void DetailsView.preload();
  }, [mode]);
  // What the shared list learns of each item as it loads: one map for the pane's life.
  const [sharedMeta] = useState(() => new Map<string, SharedMeta>());
  // The lens the address carries (the field writes it at most every 250 ms): parsed once per change.
  const lensKind = lensViewOf(view.kind);
  const lensContext = useLensContext();
  const q = viewLens(view);
  const parsed = useMemo(() => parseLens(q, lensContext), [q, lensContext]);
  const lensOn = lensKind !== null && isLensSet(parsed.lens);
  const listLens = useListLens(lensOn ? parsed : null, lensKind, view, folders, viewerId);
  // Keyed on the view's place (its lens is in `listLens.key`), so a host that builds a new view object each
  // render keeps the same list.
  const viewKey = explorerPath(withLens(view, ''));
  const list = useMemo(
    () => viewList(client, view, sharedMeta, listLens, only, apps),
    // oxlint-disable-next-line react/exhaustive-deps -- `view` is read through `viewKey`: a host may build a new view object each render
    [client, viewKey, listLens, sharedMeta, only, apps],
  );
  const state = useItemList({
    key: list?.key ?? 'none',
    load: list?.load ?? NO_LOAD,
    overlay,
    belongs: list?.belongs,
    cap: list?.cap,
    epoch,
    fresh: returns,
    enabled: Boolean(list?.enabled),
  });

  // The view the Explorer opened on fans its tiles in once its list is in (folders and items together, never the
  // loading rows below folders that drew first), once a page
  // session (ui/first-load.ts).
  const root = useRef<HTMLDivElement>(null);
  // The folder rows: a scope's folders under the open folder (or its root). They step aside while a lens is
  // set: the list is then the whole scope, flat.
  const place = placement(view);
  const folderRows: Folder[] = useMemo(() => {
    // `view` is read through `viewKey`.
    if (lensOn) return NO_FOLDERS;
    if (view.kind === 'all') return folders.childrenOf(null, null);
    if (view.kind === 'folder') {
      const f = folders.byId.get(view.id);
      return folders.childrenOf(view.id, f?.teamId ?? null);
    }
    if (view.kind === 'team') return folders.childrenOf(view.folderId ?? null, view.id);
    return NO_FOLDERS;
    // oxlint-disable-next-line react/exhaustive-deps -- `view` is read through `viewKey`, as above
  }, [viewKey, folders, lensOn]);

  const { title, crumbs } = heading(view, ctx);
  // A space's Archive, drawn as its Trash is; left out, the view is every space's at once.
  const shelfTeam = view.kind === 'archived' ? view.team : undefined;
  const layouts = !FIXED_LAYOUT.has(view.kind) && shelfTeam === undefined;
  // The Trash keeps its own page, its deleted items as cards or rows (one-explorer.md "The file card: a dog-ear
  // sheet"): Card or List, Details reading as List there.
  const trashMode =
    view.kind === 'trash' || shelfTeam !== undefined ? (mode === 'card' ? 'card' : 'list') : null;
  // Lists that span places name where each item lives (livediagram's location chip) and, on Recent and Search,
  // whose it is.
  // A lensed scope lists its subfolders' items too, so each names its folder.
  const showFolder = lensOn || ['recent', 'search', 'shared', 'archived'].includes(view.kind);
  const showOwner = view.kind === 'recent' || view.kind === 'search';
  // More's Archived is every space's Archive at once: its cards have Bring Back as theirs do (ArchivePane).
  const bringBack = view.kind === 'archived';
  const options = useMemo<RowOptions>(
    () => ({ showFolder, showOwner, bringBack }),
    [showFolder, showOwner, bringBack],
  );

  // A team the person is not in (gone, left, never joined): its not-found card stands alone, with no filters, layout
  // toggle or Create, since nothing can be made or found there.
  const viewTeam =
    view.kind === 'team'
      ? view.id
      : view.kind === 'trash' || view.kind === 'archived'
        ? (view.team ?? undefined)
        : undefined;
  const teamGone = viewTeam !== undefined && !ctx.teams.some((t) => t.id === viewTeam);
  const createFolder =
    place && FOLDER_VIEWS.has(view.kind) && !teamGone
      ? () => {
          void folders
            .create({ name: 'New Folder', parentId: place.folderId, teamId: place.teamId })
            .then((made) => made && ctx.setRenamingId(made.id));
        }
      : undefined;
  // At the root of their own space's page, New makes it there, wherever new files go by default.
  const ownRoot = useRootPlace(null);
  const newPlace = view.kind === 'all' ? ownRoot : place;
  const createItem = newPlace && !teamGone ? createAt(onCreate, newPlace) : undefined;
  // Files go where New does, and are dropped only on a pane that lists that place (Recent and Search list others').
  const uploadTo = teamGone ? null : newPlace;
  const dropPlace = FOLDER_VIEWS.has(view.kind) ? uploadTo : null;
  const fileDrop = useFileDrop(dropPlace);

  // More's Archived also lists what is archived Offline (its own group below); only both empty is empty, and only once
  // Offline's has been read.
  const { thisBrowser } = useHostExtras();
  const localUnknown = Boolean(thisBrowser?.reading || thisBrowser?.retry);
  const localArchived = useThisBrowserArchived();
  const archivedView = view.kind === 'archived' && shelfTeam === undefined;
  useArchivedAsk(archivedView, state.items, localArchived, state.loading);
  const empty =
    !state.loading &&
    state.items.length === 0 &&
    folderRows.length === 0 &&
    !(archivedView && (localArchived.length > 0 || localUnknown));

  // The folder on screen, told to the host once its list is in (FolderShown).
  const { onFolderShown } = ctx;
  const shownId =
    view.kind === 'folder' ? view.id : view.kind === 'team' ? (view.folderId ?? null) : null;
  // Narrowed to some apps, a folder of other apps' files says so rather than "empty" (Work Tracker 2056).
  const elsewhere = useFolderElsewhere(shownId, empty && !lensOn && !state.error);
  const shownName = shownId ? (folders.byId.get(shownId)?.name ?? null) : null;
  const shownCount = lensOn ? null : state.items.length;
  useEffect(() => {
    if (!onFolderShown || !shownId || state.loading) return;
    onFolderShown({ folderId: shownId, name: shownName, itemCount: shownCount });
  }, [onFolderShown, shownId, shownName, shownCount, state.loading]);
  // A team's Library tab (its root): Sort (Last Changed or Name) orders the cards; All counts the whole root and each
  // kind chip what pressing it lists (the team's items of that kind at every depth), kept while a chip narrows it.
  const teamRoot = view.kind === 'team' && !view.folderId;
  const [librarySort, setLibrarySort] = useState<LibrarySort>(readLibrarySort);
  const libraryItems = useMemo(
    () => (teamRoot && librarySort === 'name' ? sortLibrary(state.items, 'name') : state.items),
    [teamRoot, librarySort, state.items],
  );
  useShownFiles(libraryItems);
  // A space's root (a team's, My Work's) counts for its Files tab.
  const spaceRoot = teamRoot || view.kind === 'all';
  const read = spaceRoot && !lensOn && !state.loading && !state.error;
  const whole = read && !state.hasMore;
  // The root's counts: the index's, of the whole root however many pages it runs to (read beside its first page, less
  // what was taken out since; Work Tracker 1899), else the loaded list's once it is whole (an index that sends none).
  const indexCounts = read ? state.counts : null;
  const fresh = useMemo(
    () =>
      indexCounts
        ? {
            kinds: kindCountsOf(indexCounts.apps, indexCounts.appsMore),
            total: indexCounts.total,
            more: indexCounts.more,
          }
        : whole
          ? { kinds: kindCounts(state.items), total: state.items.length, more: false }
          : null,
    [indexCounts, whole, state.items],
  );
  // The counts of the last counted read of this place, kept while a later read loads.
  const [counted, setCounted] = useState<{
    key: string;
    sig: string;
    kinds: ReturnType<typeof kindCounts>;
    total: number;
    more: boolean;
    folders: number;
  } | null>(null);
  const sig = fresh ? countsSig(fresh, folderRows.length) : '';
  if (fresh && (counted?.key !== viewKey || counted.sig !== sig)) {
    setCounted({ key: viewKey, sig, ...fresh, folders: folderRows.length });
  }
  const libraryCounts = counted?.key === viewKey ? counted : null;
  // A space's Trash loaded whole, unfiltered, tells its Trash tab how many it holds (data/trash-count.ts): an emptied
  // Trash, or its last item restored, hides the tab.
  const trashTeam = view.kind === 'trash' ? (view.team ?? '') : null;
  const listWhole =
    !lensOn &&
    !only &&
    !apps &&
    !state.loading &&
    !state.error &&
    !state.hasMore &&
    !state.moreFailed;
  // Its Archive tells its Archive tab the same (data/archive-count.ts).
  const trashShown = state.items.length;
  useEffect(() => {
    if (!listWhole) return;
    if (trashTeam !== null) noteTrashCount(client, trashTeam, trashShown);
    else if (shelfTeam !== undefined) noteArchiveCount(client, shelfTeam, trashShown);
  }, [client, listWhole, trashTeam, shelfTeam, trashShown]);
  // The Library tab counts what its root lists: the items and the folders beside them (Work Tracker 1504), so a
  // library of folders alone never reads 0. The kind chips count items only, as they filter items.
  // Past the index's cap the tab shows none, and keeps no room for one. While the root reads it counts soon (the tab
  // keeps its room); a read that can't count it (a filter set, a failed read) leaves it to the tabs' own read of the
  // root (useFilesCount), so the badge never goes missing (Work Tracker 1991).
  const libraryTabCount: FilesCountNote = libraryCounts
    ? libraryCounts.more
      ? 'none'
      : libraryCounts.total + libraryCounts.folders
    : spaceRoot && !lensOn && state.loading
      ? null
      : undefined;
  useFirstLoadFanIn(root, !state.loading);
  // The same view's list drawn another way (a layout, a team library's sort, a filter or Which apps) never fans in.
  useEndFanInOnChange(`${mode}|${librarySort}|${list?.key ?? ''}`);
  const sharedProps = {
    folders: folderRows,
    items: libraryItems,
    options,
    // A failed page shows Try again below instead of loading on scroll.
    hasMore: state.hasMore && !state.moreFailed,
    loadingMore: state.loadingMore,
    onLoadMore: state.loadMore,
  };

  // Inside a folder: New makes a subfolder too, and the empty folder, which asks for one, offers it beside New. A team's
  // empty Files tab offers New Folder beside New too (Work Tracker 1659), so a team's folders are made from its own page.
  const inFolder = view.kind === 'folder' || (view.kind === 'team' && Boolean(view.folderId));
  const folderLabel = inFolder ? 'New Subfolder' : 'New Folder';
  // A folder gone or out of reach (My Work's or a team's: the index answers 404 for both).
  const folderMissing = inFolder && state.error && state.missing;
  // Landed here by an editor's delete (delete-arrival.ts): a folder gone meanwhile gives way to its space's Files root,
  // in place of the address, the Undo still offered.
  const fromDelete = useArrivedFromDelete(view);
  const { navigate } = ctx;
  useEffect(() => {
    const to = folderMissing && fromDelete ? folderFallbackOf(view) : null;
    if (to) navigate(to, { replace: true });
    // oxlint-disable-next-line react/exhaustive-deps -- `view` is read through `viewKey`, as above
  }, [folderMissing, fromDelete, viewKey, navigate]);
  const body = teamGone ? (
    <TeamNotFound />
  ) : folderMissing ? (
    // A folder deleted or moved out of reach (a stale link, another tab): no retry brings it back.
    <NotFoundCard title="Folder not found">
      {`This folder was deleted, or it is somewhere you can’t reach. Head back to your own ${words.lowerMany}.`}
    </NotFoundCard>
  ) : state.error ? (
    <Callout tone="error" size="md" action={{ label: 'Try Again', onSelect: state.retry }}>
      Couldn’t load this list.
    </Callout>
  ) : state.loading && folderRows.length === 0 ? (
    <SkeletonRows />
  ) : archivedView && state.items.length === 0 && !empty ? null : view.kind === 'trash' ? (
    <TrashPane
      team={view.team ?? null}
      mode={trashMode ?? 'list'}
      items={state.items}
      hasMore={state.hasMore}
      moreFailed={state.moreFailed}
      loadingMore={state.loadingMore}
      onLoadMore={state.loadMore}
    />
  ) : shelfTeam !== undefined ? (
    <ArchivePane
      team={shelfTeam}
      mode={trashMode ?? 'list'}
      items={state.items}
      hasMore={state.hasMore}
      moreFailed={state.moreFailed}
      loadingMore={state.loadingMore}
      onLoadMore={state.loadMore}
    />
  ) : empty && lensOn ? (
    <FilteredEmpty
      issues={parsed.issues}
      words={words}
      onClear={() => ctx.navigate(withLens(view, ''), { replace: true })}
    />
  ) : empty ? (
    <EmptyPane
      view={view}
      words={words}
      onCreate={createItem}
      // The header's Create's own rows (Work Tracker 1784): New Folder wherever the header offers it.
      onCreateFolder={createFolder}
      folderLabel={folderLabel}
      uploadTo={uploadTo}
      title={elsewhere?.title}
      description={elsewhere?.description}
    >
      {elsewhere ? (
        <button type="button" onClick={() => ctx.setApps(null)} className={EMPTY_QUIET_LINK}>
          Show All Apps
        </button>
      ) : null}
    </EmptyPane>
  ) : view.kind === 'shared' ? (
    <SharedList {...sharedProps} />
  ) : !layouts ? (
    <ListView {...sharedProps} />
  ) : mode === 'card' ? (
    <CardView {...sharedProps} resetKey={list?.key ?? ''} />
  ) : mode === 'details' ? (
    <DetailsView {...sharedProps} />
  ) : (
    <ListView {...sharedProps} />
  );

  if (teamRoot && view.kind === 'team') {
    // The team's own header and tabs stand over the Library: its toolbar is the kind chips, Sort, the layout and New;
    // on a phone one row (the scope chip, Sort as an icon, New), the kind chips under it (Work Tracker 1516).
    const teamMode = mode === 'list' ? 'card' : mode;
    // The kind chips' row only while it has chips (two kinds or more), or while the first read that counts them loads:
    // a root of folders alone, or of one kind, keeps no empty row over its list (Work Tracker 1898).
    const kinds = libraryCounts?.kinds ?? null;
    const kindRow = kindChipsShown(kinds) ? (
      <KindChips
        counts={kinds}
        total={libraryCounts?.total ?? null}
        more={libraryCounts?.more ?? false}
        lens={q}
        parsed={parsed}
        lensContext={lensContext}
        onLens={(next) => ctx.navigate(withLens(view, next), { replace: true })}
      />
    ) : kinds === null && state.loading && !teamGone ? (
      <KindChipsPlaceholder />
    ) : undefined;
    const teamBody =
      mode === 'list' &&
      body &&
      !teamGone &&
      layouts &&
      !empty &&
      !state.error &&
      !state.loading ? (
        <CardView {...sharedProps} resetKey={list?.key ?? ''} />
      ) : (
        body
      );
    return (
      <div ref={root} data-explorer-view={view.kind} {...fileDrop.handlers}>
        <SpacePage space={{ team: view.id }} tab="files" filesCount={libraryTabCount}>
          <PaneHeader
            leading={kindRow}
            onCreateItem={createItem}
            onCreateFolder={createFolder}
            folderLabel={folderLabel}
            uploadTo={uploadTo}
            createLabel="New"
            viewMode={teamMode}
            onSetViewMode={setMode}
            viewModes={TEAM_VIEW_MODES}
            phoneRow
            actions={
              teamMode === 'card' ? (
                <SortMenu
                  compact={phone}
                  sort={librarySort}
                  onSort={(next) => {
                    setLibrarySort(next);
                    writeLibrarySort(next);
                  }}
                />
              ) : null
            }
          />
          {/* The kind chips stand for Opens in; the other filters show once one is set (from the Filter field). */}
          {lensKind !== null && lensOn ? (
            <div className="mb-3">
              <LensBar parsed={parsed} />
              {empty ? null : <LensIssues issues={parsed.issues} words={ctx.kind} />}
            </div>
          ) : null}
          {lensKind !== null ? (
            <LensAnnouncer
              lens={q}
              loading={state.loading}
              shown={state.items.length}
              more={state.hasMore}
              words={words}
            />
          ) : null}
          <div className="relative">
            {teamBody}
            <PaneDropCover over={fileDrop.over} place={dropPlace} />
          </div>
          {state.moreFailed && !state.error ? (
            <MoreFailed onRetry={state.retryMore} loading={state.loadingMore} />
          ) : null}
        </SpacePage>
      </div>
    );
  }

  // My Work's root and a space's Trash are tabs of the space's page (one-explorer.md "A space's tabs"): the page's
  // header names the space, so the pane's own title and back bar step aside. Offline's Trash is drawn elsewhere. A
  // folder is drawn on its space's Files tab, keeping its own title and Back (one-explorer.md "A
  // folder keeps its space's head"); the same page element as the space's Files, so the head never redraws.
  const folderSpace = folderSpaceOf(view, folders);
  const spaceTab: { space: TrashSpace; tab: 'files' | 'archive' | 'trash' } | null =
    view.kind === 'all'
      ? { space: { team: null }, tab: 'files' }
      : view.kind === 'trash' && !view.offline && !teamGone
        ? { space: { team: view.team ?? null }, tab: 'trash' }
        : shelfTeam !== undefined && !teamGone
          ? { space: { team: shelfTeam }, tab: 'archive' }
          : folderSpace
            ? { space: folderSpace, tab: 'files' }
            : null;
  const ownTitle = !spaceTab || folderSpace !== null;
  const pane = (
    <>
      <PaneHeader
        title={ownTitle ? title : undefined}
        crumbs={ownTitle ? crumbs : []}
        onCreateItem={createItem}
        onCreateFolder={createFolder}
        folderLabel={folderLabel}
        uploadTo={uploadTo}
        viewMode={teamGone ? undefined : (trashMode ?? (layouts ? mode : undefined))}
        onSetViewMode={!teamGone && (layouts || trashMode) ? setMode : undefined}
        viewModes={trashMode ? TRASH_VIEW_MODES : undefined}
        // No filters over nothing: a place with no files (and no filter set) shows none; while it loads they keep
        // their place, so the row never jumps.
        chips={
          lensKind !== null && !teamGone && !(empty && !lensOn && !state.error) ? (
            <LensBar parsed={parsed} />
          ) : undefined
        }
        below={
          lensKind !== null && !teamGone && !empty ? (
            <LensIssues issues={parsed.issues} words={ctx.kind} />
          ) : null
        }
      />
      {lensKind !== null && !teamGone ? (
        <LensAnnouncer
          lens={q}
          loading={state.loading}
          shown={state.items.length}
          more={state.hasMore}
          words={words}
        />
      ) : null}
      {archivedView &&
      !state.loading &&
      !state.error &&
      state.items.length + localArchived.length > 0 ? (
        <ArchivedIntro
          words={words}
          count={state.items.length + localArchived.length}
          more={state.hasMore}
        />
      ) : null}
      <div className="relative">
        {body}
        <PaneDropCover over={fileDrop.over} place={dropPlace} />
      </div>
      {/* Kept in this browser, so it shows even when the account's list can't load (offline). */}
      {archivedView && !state.loading ? (
        <>
          <ThisBrowserArchivedGroup first={!state.error && state.items.length === 0} />
          <OfflineUnread className="mt-6" />
        </>
      ) : null}
      {state.moreFailed && !state.error ? (
        <MoreFailed onRetry={state.retryMore} loading={state.loadingMore} />
      ) : null}
    </>
  );
  return (
    <div ref={root} data-explorer-view={view.kind} {...fileDrop.handlers}>
      {spaceTab ? (
        <SpacePage
          space={spaceTab.space}
          tab={spaceTab.tab}
          filesCount={view.kind === 'all' ? libraryTabCount : undefined}
        >
          {pane}
        </SpacePage>
      ) : (
        pane
      )}
    </div>
  );
}

const NO_FOLDERS: Folder[] = [];

/** What a root's counts say, as one string: a new read that counts the same keeps what is drawn. */
function countsSig(
  c: { kinds: ReturnType<typeof kindCounts>; total: number; more: boolean },
  folders: number,
): string {
  return `${c.total}|${c.more ? 1 : 0}|${folders}|${c.kinds.map((k) => `${k.kind}:${k.count ?? ''}`).join(',')}`;
}

/** The space a folder view is in (a team's, or My Work's), or null for any other view. */
function folderSpaceOf(view: ExplorerView, folders: FolderStore): TrashSpace | null {
  if (view.kind === 'team') return view.folderId ? { team: view.id } : null;
  if (view.kind === 'folder') return { team: folders.byId.get(view.id)?.teamId ?? null };
  return null;
}
const TEAM_VIEW_MODES = ['card', 'details'] as const;
const TRASH_VIEW_MODES = ['card', 'list'] as const;

/**
 * The lens as the list takes it, stable while the filters it sends are the same: the index's filters (Edited's
 * cutoff worked out when the lens changed), a key, the check a changed row must still pass, and for a folder, its
 * subtree (a lens inside a folder reaches its subfolders).
 */
function useListLens(
  parsed: ParsedLens | null,
  lensKind: 'scoped' | 'aggregate' | null,
  view: ExplorerView,
  folders: FolderStore,
  viewerId: string | null,
): ListLens | null {
  const folderId =
    view.kind === 'folder' ? view.id : view.kind === 'team' ? (view.folderId ?? null) : null;
  return useMemo(() => {
    if (!parsed || lensKind === null) return null;
    const subtree = folderId ? subtreeOf(folders, folderId) : undefined;
    // oxlint-disable-next-line react/purity -- the lens takes the clock as it is built, when its inputs change; a ticking clock would rebuild it on every tick
    return makeListLens(parsed.lens, lensKind, viewerId, Date.now(), subtree);
  }, [parsed, lensKind, folderId, folders, viewerId]);
}

/** A folder and every folder under it, from the folder tree already loaded. */
function subtreeOf(folders: FolderStore, root: string): ReadonlySet<string> {
  const out = new Set<string>([root]);
  const stack = [root];
  while (stack.length > 0) {
    const id = stack.pop()!;
    const teamId = folders.byId.get(id)?.teamId ?? null;
    for (const child of folders.childrenOf(id, teamId)) {
      if (out.has(child.id)) continue;
      out.add(child.id);
      stack.push(child.id);
    }
  }
  return out;
}
// Where New Folder applies: the places folders live.
const FOLDER_VIEWS: ReadonlySet<ExplorerView['kind']> = new Set(['all', 'folder', 'team']);
// Shared With Me and the Trash keep one layout (livediagram's fixed lists).
const FIXED_LAYOUT: ReadonlySet<ExplorerView['kind']> = new Set(['shared', 'trash']);
const NO_LOAD = async () => ({ items: [], nextCursor: null });

/** Where New files an item from this view, or null where New does not apply. */
export function placement(
  view: ExplorerView,
): { folderId: string | null; teamId: string | null } | null {
  switch (view.kind) {
    case 'all':
    case 'home':
    case 'recent':
    case 'search':
      return { folderId: null, teamId: null };
    case 'folder':
      return { folderId: view.id, teamId: null };
    case 'team':
      return { folderId: view.folderId ?? null, teamId: view.id };
    default:
      return null;
  }
}

function heading(
  view: ExplorerView,
  ctx: ReturnType<typeof useExplorer>,
): { title: string; crumbs: Crumb[] } {
  const { folders, teamName, spaceName, navigate } = ctx;
  const crumbsFor = (folderId: string | null, root: Crumb): Crumb[] => [
    root,
    ...folderPath(folders.byId, folderId).map<Crumb>((f) => ({
      name: f.name,
      onClick: () =>
        navigate(
          f.teamId ? { kind: 'team', id: f.teamId, folderId: f.id } : { kind: 'folder', id: f.id },
        ),
    })),
  ];
  const title = viewTitle(view, folders, teamName);
  switch (view.kind) {
    case 'folder': {
      const f = folders.byId.get(view.id);
      // The path starts at the space's Files tab, the space itself named by its head above (one-explorer.md "A folder
      // keeps its space's head").
      if (f?.teamId) {
        const crumbs = crumbsFor(view.id, {
          name: SPACE_TAB_LABELS.files,
          onClick: () => navigate(teamFilesView(f.teamId!)),
        });
        return { title, crumbs };
      }
      return {
        title,
        crumbs: crumbsFor(view.id, {
          name: SPACE_TAB_LABELS.files,
          onClick: () => navigate({ kind: 'all' }),
        }),
      };
    }
    case 'team': {
      if (!view.folderId) return { title, crumbs: [] };
      return {
        title,
        crumbs: crumbsFor(view.folderId, {
          name: SPACE_TAB_LABELS.files,
          onClick: () => navigate(teamFilesView(view.id)),
        }),
      };
    }
    case 'trash':
      // A space's Trash, under its space as the space's other Library pages are ("My Work" over "Trash").
      return {
        title,
        crumbs: [
          view.team
            ? {
                name: teamName(view.team) ?? 'Team',
                onClick: () => navigate(teamFilesView(view.team!)),
              }
            : { name: spaceName(null), onClick: () => navigate({ kind: 'all' }) },
          { name: SIDEBAR_LABELS.trash },
        ],
      };
    case 'recent':
      // Reached from Home (Recent's See More), and leads back to it.
      return {
        title,
        crumbs: [
          { name: VIEW_TITLES.home, onClick: () => navigate({ kind: 'home' }) },
          { name: VIEW_TITLES.recent },
        ],
      };
    default:
      return { title, crumbs: [] };
  }
}

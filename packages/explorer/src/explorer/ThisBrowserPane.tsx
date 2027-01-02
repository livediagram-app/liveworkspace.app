'use client';

// Offline's own view (`/explorer/offline`), from its own chunk (lazy-panes.ts): only that view draws it, so it and its
// folder cards are out of the Explorer's first load. What else shows Offline's items (Home, the Trash, the panel)
// stays in ThisBrowser.tsx.

import { useEffect, useMemo, useRef } from 'react';
import type { App, Item } from '@liveworkspace/index-client';
import {
  readThisBrowserConversion,
  BROWSER_STORAGE_COPY,
  localChildren,
  localPath,
} from '../this-browser';
import { CARD_GRID, LIST_CARD, MUTED } from '../ui/classes';
import { rowKeys, useFocusAfterRemoval } from '../ui/useFocusAfterRemoval';
import { EMPTY_QUIET_LINK, EmptyPane, SkeletonRows } from './EmptyPane';
import { useExplorer } from './context';
import { PaneHeader, type Crumb } from './PaneHeader';
import { parseLens } from '../lens';
import { viewLens, withLens } from '../views';
import { LocalFolderCard } from './this-browser-space/LocalFolderCard';
import { useCreateLocalFolder } from './this-browser-space/space';
import { FilteredEmpty, LensBar } from './lazy-lens';
import { LensIssues } from './LensIssues';
import { LensAnnouncer } from './LensAnnouncer';
import { useLensContext } from './SearchField';
import { itemsByFolder, narrowLocalFolders, narrowThisBrowser } from './this-browser-lens';
import { ChangedAgo } from './ThisBrowserItemMenu';
import { NO_ITEMS, useThisBrowserFolders } from './this-browser-store';
import { SPACE_TAB_LABELS } from './space-tabs/space';
import { OfflineUnread, useThisBrowserArchived } from './ArchivedThisBrowser';
import { useArchivedAsk } from './useArchivedAsk';
import { LocalRow, useThisBrowserItems, type ThisBrowserHost } from './ThisBrowser';

const NO_ARCHIVED: readonly Item[] = [];

/** `/explorer/offline`: Offline's Space (one-explorer.md "Offline, a Space"), at its root or one of its
 *  folders (`?folder=`): the back bar to the level above, New Folder, the folders here as cards by name, then the live
 *  items here as rows, newest change first, both narrowed by the lens. `folder` is the address's `?folder=`. */
export function ThisBrowserPane({
  folder,
  inSpacePage = false,
}: {
  folder: string | null;
  /** Drawn inside Offline's page, which names the space over its tabs: its root has no title of its own, and a folder
   *  has its name and Back under them (one-explorer.md "A folder keeps its space's head"). */
  inSpacePage?: boolean;
}) {
  const { words, kind, view, app, navigate, setRenamingId } = useExplorer();
  const { host, live } = useThisBrowserItems();
  const folders = useThisBrowserFolders(host ? app : null);
  useHandOver(host);
  // An editor's archived card asks Change Folder here for an item this browser alone holds (`?move=<id>`).
  useArchivedAsk(true, NO_ARCHIVED, useThisBrowserArchived(), !host, false);
  const create = useCreateLocalFolder();
  // An unknown folder (deleted, or another browser's link) shows the root.
  const path = useMemo(() => localPath(folders, folder), [folders, folder]);
  const open = path.length > 0 ? path[path.length - 1]! : null;
  const here = open?.id ?? null;
  // The lens the address carries, matched here: the index never sees these items.
  const lensContext = useLensContext();
  const q = viewLens(view);
  const parsed = useMemo(() => parseLens(q, lensContext), [q, lensContext]);
  const atLevel = useMemo(() => live.filter((i) => (i.folderId ?? null) === here), [live, here]);
  const items = useMemo(
    // oxlint-disable-next-line react/purity -- the lens takes the clock as it narrows, when its inputs change; a ticking clock would narrow again on every tick
    () => narrowThisBrowser(atLevel, parsed.lens, app, Date.now()),
    [atLevel, parsed, app],
  );
  const kids = useMemo(() => localChildren(folders, here), [folders, here]);
  const shownFolders = useMemo(() => narrowLocalFolders(kids, parsed.lens), [kids, parsed]);
  // A row moved, archived, synced or deleted hands focus to the one that took its place, as My Work's do.
  const root = useRef<HTMLDivElement>(null);
  useFocusAfterRemoval(
    root,
    useMemo(() => rowKeys(shownFolders, items), [shownFolders, items]),
  );
  // Each folder's live items (newest first), for its card: one pass over the list.
  const inside = useMemo(() => itemsByFolder(live), [live]);
  const holdsHere = atLevel.length > 0 || kids.length > 0;
  // Something is kept here, but the lens leaves nothing: only a set lens can.
  const filteredEmpty =
    Boolean(host) && holdsHere && items.length === 0 && shownFolders.length === 0;
  const spaceEmpty = !host || (live.length === 0 && folders.length === 0);
  // New in Offline (one-explorer.md "New in Offline"): the app's kind kept Offline here, where the host can make it.
  const makeHere = host?.create;
  const createItem = makeHere
    ? (_app?: App, variant?: string) => makeHere(here, variant)
    : undefined;
  // Folders are the app's own: none made where the host can't write the list (liveworkspace.app lists the pointers
  // flat, one-explorer.md "Offline on liveworkspace.app").
  const createFolder = host && !host.elsewhere ? () => create(here, setRenamingId) : undefined;
  const folderLabel = open ? 'New Subfolder' : 'New Folder';
  const crumbs: Crumb[] = [
    {
      name: inSpacePage ? SPACE_TAB_LABELS.files : BROWSER_STORAGE_COPY.label,
      onClick: () => navigate({ kind: 'offline' }),
    },
    ...path.map((f) => ({
      name: f.name,
      onClick: () => navigate({ kind: 'offline', folder: f.id }),
    })),
  ];
  return (
    <div ref={root} data-explorer-view="offline">
      <PaneHeader
        // At its root the space's page names Offline over its tabs (one-explorer.md "A space's tabs").
        // A folder not there (deleted, another browser's link) shows the root under Offline's name.
        title={open?.name ?? (inSpacePage && !folder ? undefined : BROWSER_STORAGE_COPY.label)}
        crumbs={inSpacePage && !open ? [] : crumbs}
        onCreateItem={createItem}
        onCreateFolder={createFolder}
        folderLabel={folderLabel}
        chips={host && holdsHere ? <LensBar parsed={parsed} /> : undefined}
        below={
          host && holdsHere && !filteredEmpty ? (
            <LensIssues issues={parsed.issues} words={kind} />
          ) : null
        }
      />
      {/* Offline's root says what it is, unless its empty state says it. */}
      {open || spaceEmpty ? null : (
        <p className={`mb-5 max-w-prose text-sm ${MUTED}`}>
          {words.many} kept only in this browser. They aren’t in your account and don’t sync to
          other devices.
        </p>
      )}
      <LensAnnouncer lens={q} loading={false} shown={items.length} more={false} words={words} />
      {filteredEmpty ? (
        <FilteredEmpty
          issues={parsed.issues}
          words={words}
          onClear={() => navigate(withLens(view, ''), { replace: true })}
        />
      ) : host?.retry ? (
        <OfflineUnread />
      ) : host?.reading ? (
        <SkeletonRows />
      ) : spaceEmpty && !open ? (
        <SpaceEmpty onCreate={createItem} onCreateFolder={createFolder} />
      ) : !holdsHere && open ? (
        <EmptyFolder
          folderId={open.id}
          onCreate={createItem}
          onCreateFolder={createFolder}
          folderLabel={folderLabel}
        />
      ) : (
        <div className="flex flex-col gap-6">
          {shownFolders.length > 0 ? (
            <div className={CARD_GRID} data-local-folders="">
              {shownFolders.map((f) => (
                <LocalFolderCard
                  key={f.id}
                  folder={f}
                  subfolders={localChildren(folders, f.id).length}
                  items={inside.get(f.id) ?? NO_ITEMS}
                />
              ))}
            </div>
          ) : null}
          {items.length > 0 ? (
            <ul
              className={`${LIST_CARD} [&>li:first-child]:rounded-t-[11px] divide-y divide-slate-100 dark:divide-slate-700/60`}
            >
              {items.map((item) => (
                <LocalRow
                  key={item.id}
                  item={item}
                  sync
                  detail={<ChangedAgo at={item.updatedAt} />}
                />
              ))}
            </ul>
          ) : null}
        </div>
      )}
    </div>
  );
}

/** Offline with nothing left in it (its last item synced, deleted or archived while the view was open): the shared
 *  empty state, with New (the app's kind kept Offline, where the host can make it, and New Folder) and the way back as
 *  a quiet link. */
function SpaceEmpty({
  onCreate,
  onCreateFolder,
}: {
  onCreate?: (app?: App, variant?: string) => void;
  onCreateFolder?: () => void;
}) {
  const { navigate, words, spaceName } = useExplorer();
  return (
    <div data-this-browser-empty="">
      <EmptyPane
        view={{ kind: 'offline' }}
        words={words}
        onCreate={onCreate}
        onCreateFolder={onCreateFolder}
      >
        <button
          type="button"
          className={EMPTY_QUIET_LINK}
          onClick={() => navigate({ kind: 'all' })}
        >
          {`Go to ${spaceName(null)}`}
        </button>
      </EmptyPane>
    </div>
  );
}

/** A local folder holding nothing: the shared empty state every space's empty folder draws (one-explorer.md "Every
 *  empty folder, in every space, is the one empty state"), with New and Delete Folder as a quiet link under it (it is
 *  on the folder's ⋯ too). */
function EmptyFolder({
  folderId,
  onCreate,
  onCreateFolder,
  folderLabel,
}: {
  folderId: string;
  onCreate?: (app?: App, variant?: string) => void;
  onCreateFolder?: () => void;
  folderLabel: string;
}) {
  const { openDialog, words } = useExplorer();
  return (
    <div data-local-folder-empty="">
      <EmptyPane
        view={{ kind: 'folder', id: folderId }}
        words={words}
        // Without the host's New here, a kind comes in by Move to Folder (one-explorer.md "Moving items").
        description={
          onCreate
            ? undefined
            : `Add a subfolder, or move a ${words.lowerOne} here with Move to Folder.`
        }
        onCreate={onCreate}
        onCreateFolder={onCreateFolder}
        folderLabel={folderLabel}
      >
        <button
          type="button"
          className={EMPTY_QUIET_LINK}
          onClick={() => openDialog({ kind: 'delete-local-folder', folderId })}
        >
          Delete Folder
        </button>
      </EmptyPane>
    </div>
  );
}

/** A Take Offline or Sync asked of this view by its address (`?convert=…&item=…`, an older `/offline` link redirected
 *  here) goes on to the app's editor, which runs it and asks first. Once, and never back here on Back. */
function useHandOver(host: ThisBrowserHost | null) {
  const to = host?.handOverHref;
  useEffect(() => {
    if (!to) return;
    const asked = readThisBrowserConversion(window.location.search);
    if (asked) window.location.replace(to(asked.conversion, asked.id));
  }, [to]);
}

'use client';

// One item or folder as a list row or a card (liveplanner's ProjectRow, FolderRow, ProjectCard and
// FolderCard). Rows are memoised on their item: the overlay hands a new object only to the item that
// changed, and the context's callbacks are stable, so a rename or a star re-renders one row, not the list.

import { ownSpaceName, spacesHere } from '@liveworkspace/ui/own-space';
import { memo, useCallback, useMemo, type ReactNode } from 'react';
import {
  type Folder,
  type FolderPreview,
  type ItemApp,
  FILE_KIND,
} from '@liveworkspace/index-client';
import type { ShownItem } from '../data/overlay';
import { CountBadge, Tooltip } from '@liveworkspace/ui';
import { InlineRenameInput } from '../ui/InlineRenameInput';
import { EllipsisTriggerButton, useRowMenu } from '../ui/RowMenu';
import { RENAME_INPUT } from '../ui/classes';
import { DROP_ROW, useDropTarget, useFolderDrag, useItemDrag } from '../drag/drag';
import { ItemIcon } from '../ui/icons';
import { siteOf } from '../words';
import { FolderChip } from './badges';
import { Faces } from './faces';
import { ChangedDot, FileLineText, MarkBare, RelativeTimeText, useFileFacts } from './FileMarks';
import { useExplorer } from './context';
import { FolderAppBadges, FolderGlyph, useFolderInside } from './FolderInside';
import { FolderMenu } from './folder-menus';
import { ItemMenu } from './menus';
import { useExtras } from './extras';
import { usePersonName } from '../data/usePeople';
import { DefaultFolderMarker } from '../defaults/DefaultFolderMarker';
import { folderCountLabel } from '../words';
import { SPACE_TAB_LABELS } from './space-tabs/space';
import { ItemMark } from '../files/FileSign';

// Every list row is this tall, so a long list can be windowed by arithmetic.
export const ROW_HEIGHT = 48;

// Name, then the line a file card says under its name (one-explorer.md "The file card: a dog-ear sheet"), then the menu.
const ROW_GRID = 'grid grid-cols-[1fr_140px_40px] sm:grid-cols-[1fr_220px_40px]';
// With the Owner column (Recent and Search, as livediagram's list).
const ROW_GRID_OWNER = 'grid grid-cols-[1fr_140px_40px] sm:grid-cols-[1fr_110px_220px_40px]';
export const rowGrid = (showOwner: boolean) => (showOwner ? ROW_GRID_OWNER : ROW_GRID);

const ROW = 'group items-center gap-2 px-4 transition hover:bg-slate-50 dark:hover:bg-slate-700';

export type RowOptions = {
  // The location chip (Recent, Search: lists that span places).
  showFolder: boolean;
  // The Owner column, and the owner line on a card (Recent, Search): You, the team, or Shared with you.
  showOwner?: boolean;
  // "Only you can see it" on a card, where the list is one space's Archive (ArchivePane).
  showAlone?: boolean;
  // Bring Back on the card of one the person may bring back: a space's Archive, and Archived.
  bringBack?: boolean;
};

// `tail`: the end of the label a narrow chip never cuts ("· Archive": the space's name gives way to it).
type ItemPlace = { label: string; tail?: string; open: () => void };

const ARCHIVE_TAIL = ` · ${SPACE_TAB_LABELS.archive}`;

/** Who a row's Owner cell names: the team for a team item, "Shared with you" for one reached through a link or
 * owned by someone else, otherwise "You". The index keeps no names, so a sharer is not named. */
export function ownerLabel(
  item: Pick<ShownItem, 'teamId' | 'ownerId' | 'sharedVia'>,
  viewerId: string | null,
  teamName: (id: string | null) => string | null,
  // The owner's display name, from accounts, when someone else owns it.
  ownerName?: string | null,
): string {
  if (item.teamId) return teamName(item.teamId) ?? 'Team';
  if (item.sharedVia) return ownerName || 'Shared with you';
  // Made by someone else in the reader's own space.
  if (viewerId && item.ownerId !== viewerId)
    return ownerName || (spacesHere().own?.converted ? ownSpaceName() : 'Shared with you');
  return 'You';
}

/** The Owner cell's words for a row, the owner's name asked for once the row is on screen. */
export function useOwnerLabel(item: ShownItem, enabled: boolean): string {
  const { viewerId, teamName } = useExplorer();
  const { people } = useExtras();
  const someoneElse =
    enabled && !item.teamId && (item.sharedVia || (viewerId && item.ownerId !== viewerId));
  const name = usePersonName(people, someoneElse ? item.ownerId : null);
  return ownerLabel(item, viewerId, teamName, name);
}

export function useItemBits(item: ShownItem) {
  const { folders, navigate, actions, setRenamingId, itemHref, teamName, spaceName } =
    useExplorer();
  const folder = item.folderId ? folders.byId.get(item.folderId) : undefined;
  // Where the item lives, for the location chip (livediagram's rowLocation): its folder, its team's library for a
  // team item in no folder, My Work for one of yours in none; nothing for an item reached through a link, which
  // lives in someone else's library.
  // An archived one lives in its space's Archive (one-explorer.md "Archived"), named by the space.
  const archived = Boolean(item.archivedAt);
  const placeLabel = item.sharedVia
    ? null
    : archived
      ? `${item.teamId ? (teamName(item.teamId) ?? 'Team') : spaceName(null)}${ARCHIVE_TAIL}`
      : folder
        ? folder.name
        : item.folderId
          ? null
          : item.teamId
            ? teamName(item.teamId)
            : spaceName(null);
  const placeTeam = item.teamId;
  const placeFolderId = folder?.id ?? null;
  const open = useCallback(() => {
    if (archived) navigate({ kind: 'archived', team: placeTeam });
    else if (placeFolderId)
      navigate(
        placeTeam
          ? { kind: 'team', id: placeTeam, folderId: placeFolderId }
          : { kind: 'folder', id: placeFolderId },
      );
    else navigate(placeTeam ? { kind: 'team', id: placeTeam, tab: 'files' } : { kind: 'all' });
  }, [navigate, placeFolderId, placeTeam, archived]);
  const place: ItemPlace | null = useMemo(
    () =>
      placeLabel ? { label: placeLabel, ...(archived ? { tail: ARCHIVE_TAIL } : {}), open } : null,
    [placeLabel, archived, open],
  );
  const commitRename = useCallback(
    (title: string) => {
      setRenamingId(null);
      void actions.rename(item, title);
    },
    [actions, item, setRenamingId],
  );
  const cancelRename = useCallback(() => setRenamingId(null), [setRenamingId]);
  return { folder, place, commitRename, cancelRename, href: itemHref(item) };
}

export const ItemRow = memo(function ItemRow({
  item,
  renaming,
  options,
}: {
  item: ShownItem;
  renaming: boolean;
  options: RowOptions;
}) {
  const { Link, renderItemMark } = useExplorer();
  const { leaving } = useExtras();
  const bits = useItemBits(item);
  const menu = useRowMenu({ disabled: renaming });
  const drag = useItemDrag(item, renaming);
  const title = item.title || 'Untitled';
  const showOwner = options.showOwner === true;
  const owner = useOwnerLabel(item, showOwner);
  // The file card's marks and line, in a row (one-explorer.md "The file card: a dog-ear sheet").
  const { marks, line } = useFileFacts(item);
  return (
    <li
      data-item-row={item.id}
      className={`${rowGrid(showOwner)} ${ROW} ${leaving.has(item.id) ? 'lw-row-out' : ''}`}
      style={{ height: ROW_HEIGHT }}
      onContextMenu={menu.onContextMenu}
      {...drag}
    >
      <span className="flex min-w-0 items-center gap-2">
        <RowThumb item={item} />
        <ItemMark item={item} />
        {renderItemMark?.(item, 'title')}
        {line?.changed ? <ChangedDot className="size-[7px]" /> : null}
        {renaming ? (
          <InlineRenameInput
            initial={item.title}
            file={item.kind === FILE_KIND}
            ariaLabel={`Rename ${title}`}
            onCommit={bits.commitRename}
            onCancel={bits.cancelRename}
            className={RENAME_INPUT}
          />
        ) : (
          <Link
            href={bits.href}
            className={`truncate text-sm text-slate-900 transition hover:text-brand-700 dark:text-slate-100 dark:hover:text-brand-300 ${line?.changed ? 'font-bold' : 'font-semibold'}`}
          >
            {title}
          </Link>
        )}
        {marks.length ? (
          <span data-file-marks="" className="flex shrink-0 items-center gap-2">
            {marks.map((mark) => (
              <MarkBare key={mark.key} mark={mark} />
            ))}
          </span>
        ) : null}
        {options.showFolder && bits.place ? (
          <span className="hidden shrink-0 sm:inline-flex">
            <FolderChip {...bits.place} />
          </span>
        ) : null}
      </span>
      {showOwner ? (
        <span className="hidden truncate text-xs text-slate-500 sm:block dark:text-slate-400">
          {owner}
        </span>
      ) : null}
      {/* The line a card says under its name, with the faces of who is here; the host's time mark at its end. */}
      <span className="flex min-w-0 items-center justify-between gap-1.5">
        <span className="flex min-w-0 items-center gap-2">
          {line?.live ? (
            <Faces names={line.faces} size={20} ring="ring-white dark:ring-slate-800" />
          ) : null}
          {line ? <FileLineText line={line} className="text-[13px]" /> : null}
        </span>
        {renderItemMark?.(item, 'time')}
      </span>
      {renaming ? (
        <span />
      ) : (
        <EllipsisTriggerButton {...menu.triggerProps} label={`Menu for ${title}`} />
      )}
      {menu.open ? (
        <ItemMenu item={item} anchor={menu.triggerRef.current} onClose={menu.close} />
      ) : null}
    </li>
  );
});

export function useFolderBits(folder: Folder) {
  const { navigate, folders, setRenamingId } = useExplorer();
  const open = useCallback(
    () =>
      navigate(
        folder.teamId
          ? { kind: 'team', id: folder.teamId, folderId: folder.id }
          : { kind: 'folder', id: folder.id },
      ),
    [folder.id, folder.teamId, navigate],
  );
  const commitRename = useCallback(
    (name: string) => {
      setRenamingId(null);
      const next = name.trim();
      if (next && next !== folder.name) void folders.rename(folder.id, next);
    },
    [folder.id, folder.name, folders, setRenamingId],
  );
  const cancelRename = useCallback(() => setRenamingId(null), [setRenamingId]);
  // Its subfolders, from the folders already loaded; its items come from the batched previews.
  const childCount = folders.childrenOf(folder.id, folder.teamId).length;
  return { open, commitRename, cancelRename, childCount };
}

/**
 * A folder's count pill: its subfolders and items together, as liveplanner's rows and cards counted them, read out
 * (and shown on hover) as "2 folders · 5 files". Until the previews answer it counts the subfolders alone. Narrowed to
 * one app the previews count that app's items alone, so it says the app's kind ("1 plan", Work Tracker 1681).
 */
export function FolderCount({
  subfolders,
  items,
  className,
}: {
  subfolders: number;
  items: number | undefined;
  className?: string;
}) {
  const { words } = useExplorer();
  const count = subfolders + (items ?? 0);
  if (count === 0) return null;
  const label = folderCountLabel(subfolders, items, words);
  return (
    <Tooltip label={label}>
      <span data-folder-count className={`inline-flex shrink-0 ${className ?? ''}`}>
        <span aria-hidden className="inline-flex">
          <CountBadge count={count} />
        </span>
        <span className="sr-only">{label}</span>
      </span>
    </Tooltip>
  );
}

export const FolderRow = memo(function FolderRow({
  folder,
  renaming,
  itemCount,
  preview,
  showOwner = false,
}: {
  folder: Folder;
  renaming: boolean;
  // The list has an Owner column (a folder's cell stays empty).
  showOwner?: boolean;
  // How many items it holds, once the previews have said.
  itemCount?: number;
  // What is inside, for its glyph and app badges (one-explorer.md "What a folder holds, at a glance").
  preview?: FolderPreview;
}) {
  const bits = useFolderBits(folder);
  const inside = useFolderInside(folder, preview);
  const menu = useRowMenu({ disabled: renaming });
  const drop = useDropTarget({ teamId: folder.teamId, folderId: folder.id });
  const drag = useFolderDrag(folder, renaming);
  const label = (
    <>
      <span className="flex shrink-0">
        <FolderGlyph inside={inside} size={18} tint={inside.apps} />
      </span>
      {renaming ? (
        <InlineRenameInput
          initial={folder.name}
          ariaLabel={`Rename ${folder.name}`}
          onCommit={bits.commitRename}
          onCancel={bits.cancelRename}
          className={RENAME_INPUT}
        />
      ) : (
        <span className="truncate text-sm font-medium text-slate-900 group-hover:text-brand-700 dark:text-slate-100 dark:group-hover:text-brand-300">
          {folder.name}
        </span>
      )}
      <DefaultFolderMarker folderId={folder.id} />
      <FolderCount subfolders={bits.childCount} items={itemCount} className="ml-1" />
      <FolderAppBadges inside={inside} size="row" className="ml-1 shrink-0" />
    </>
  );
  return (
    <li
      data-folder-row={folder.id}
      data-drop-over={drop.over || undefined}
      className={`${rowGrid(showOwner)} ${ROW} ${drop.over ? DROP_ROW : ''}`}
      style={{ height: ROW_HEIGHT }}
      onContextMenu={menu.onContextMenu}
      {...drop.handlers}
      {...drag}
    >
      {renaming ? (
        <div className="flex w-full min-w-0 items-center gap-2">{label}</div>
      ) : (
        <button
          type="button"
          onClick={bits.open}
          onDoubleClick={bits.open}
          className="flex w-full min-w-0 items-center gap-2 text-left"
        >
          {label}
        </button>
      )}
      {showOwner ? <span className="hidden sm:block" /> : null}
      <RelativeTimeText at={folder.updatedAt} />
      {renaming ? (
        <span />
      ) : (
        <EllipsisTriggerButton {...menu.triggerProps} label={`Menu for ${folder.name}`} />
      )}
      {menu.open ? (
        <FolderMenu folder={folder} anchor={menu.triggerRef.current} onClose={menu.close} />
      ) : null}
    </li>
  );
});

// A row's snapshot as a small dog-ear sheet (the file card's, one-explorer.md "The file card: a dog-ear sheet"), its
// corner folded in its app's colour; the kind's icon where the host draws none for this item (another app's, say).
const THUMB_SHEET =
  '[&>[data-thumb-sheet]]:border [&>[data-thumb-sheet]]:border-slate-200 [&>[data-thumb-sheet]]:bg-slate-50 dark:[&>[data-thumb-sheet]]:border-slate-700 dark:[&>[data-thumb-sheet]]:bg-slate-900/40';

/** A small dog-ear sheet holding a picture: a List row's, and every small one on Home (its rows and its dialogs'
 *  choices). `className` sizes it; `fold` is how far its corner turns (9 px, a row's). */
export function DogEarThumb({
  app,
  className = 'h-7 w-9',
  fold,
  children,
}: {
  app: ItemApp;
  className?: string;
  fold?: number;
  children: ReactNode;
}) {
  return (
    <span
      data-row-thumb=""
      className={`lw-dogear-thumb shrink-0 ${THUMB_SHEET} ${className}`}
      style={{
        ['--fold-b' as string]: siteOf(app).accent,
        ...(fold ? { ['--fold' as string]: `${fold}px` } : null),
      }}
    >
      <span data-thumb-sheet="">{children}</span>
    </span>
  );
}

export function RowThumb({ item }: { item: ShownItem }) {
  const { renderThumbnail } = useExplorer();
  const thumb = renderThumbnail?.(item, 'row');
  return thumb ? (
    <DogEarThumb
      app={item.app}
      className={`h-7 w-9 ${item.trashedAt ? 'opacity-60 grayscale' : ''}`}
    >
      {thumb}
    </DogEarThumb>
  ) : (
    <span className="flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded text-slate-400">
      <ItemIcon />
    </span>
  );
}

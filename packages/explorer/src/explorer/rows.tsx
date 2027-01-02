'use client';

// What an item's or a folder's row and card share: where it lives, who owns it, its rename, and the small dog-ear
// picture a row leads with (Shared With Me's, Home's).

import { ownSpaceName, spacesHere } from '@liveworkspace/ui/own-space';
import { useCallback, useMemo, type ReactNode } from 'react';
import type { Folder, ItemApp } from '@liveworkspace/index-client';
import type { ShownItem } from '../data/overlay';
import { ItemIcon } from '../ui/icons';
import { siteOf } from '../words';
import { useExplorer } from './context';
import { useExtras } from './extras';
import { usePersonName } from '../data/usePeople';
import { SPACE_TAB_LABELS } from './space-tabs/space';

// Every row (Details, Shared With Me) is this tall, so a long list can be windowed by arithmetic.
export const ROW_HEIGHT = 48;

export type RowOptions = {
  // The location chip (Recent, Search: lists that span places).
  showFolder: boolean;
  // The owner line on a card (Recent, Search): You, the team, or Shared with you.
  showOwner?: boolean;
  // "Only you can see it" on a card, where the list is one space's Archive (ArchivePane).
  showAlone?: boolean;
  // Bring Back on the card of one the person may bring back: a space's Archive, and Archived.
  bringBack?: boolean;
};

// `tail`: the end of the label a narrow chip never cuts ("· Archive": the space's name gives way to it).
type ItemPlace = { label: string; tail?: string; open: () => void };

const ARCHIVE_TAIL = ` · ${SPACE_TAB_LABELS.archive}`;

/** Who a card's owner line, or Shared With Me's Owner cell, names: the team for a team item, "Shared with you" for one reached through a link or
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

/** The owner's words for an item, the owner's name asked for once the row is on screen. */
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

// A row's snapshot as a small dog-ear sheet (the file card's, one-explorer.md "The file card: a dog-ear sheet"), its
// corner folded in its app's colour; the kind's icon where the host draws none for this item (another app's, say).
const THUMB_SHEET =
  '[&>[data-thumb-sheet]]:border [&>[data-thumb-sheet]]:border-slate-200 [&>[data-thumb-sheet]]:bg-slate-50 dark:[&>[data-thumb-sheet]]:border-slate-700 dark:[&>[data-thumb-sheet]]:bg-slate-900/40';

/** A small dog-ear sheet holding a picture: a Shared With Me row's, and every small one on Home (its rows and its dialogs'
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

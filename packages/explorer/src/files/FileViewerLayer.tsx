'use client';

// A file open over the page (one-explorer.md "Opening a file"): the viewer, the files either side of it in the list it
// was opened from, and what the person may do with it, each through the Explorer's own actions and dialogs. Loaded with
// the first file opened.

import { LazyFileViewer, type ViewerFile } from '@liveworkspace/file-viewer';
import { fileOf } from '@liveworkspace/files';
import type { Item, ShareAccess } from '@liveworkspace/index-client';
import { isSharedSpace, useSpacesHere } from '@liveworkspace/ui/own-space';
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { usePersonName } from '../data/usePeople';
import type { ShownItem } from '../data/overlay';
import { useExplorer } from '../explorer/context';
import { useExtras } from '../explorer/extras';
import { canManage } from '../explorer/menus';
import { ExplorerHelp } from '../help-articles';
import { useLatest } from '../ui/useLatest';
import { filesClientOf } from './client-of';
import { useFiles } from './context';
import type { FilesHost } from './host';
import { fileHref } from './href';
import { RenameFileDialog } from './RenameFileDialog';
import { useCopyFileLink } from './useCopyFileLink';

/** How long a file is looked at before it counts as opened: one passed over on the way to another never does. */
export const OPENED_AFTER_MS = 800;

const isFile = (item: Item) => fileOf(item) !== null && item.trashedAt === null;
const shareOf = (item: Item): ShareAccess | null =>
  item.sharedVia ? { code: item.sharedVia } : null;

export function FileViewerLayer({
  host,
  openId,
  known,
  onMove,
  onClose,
}: {
  host: FilesHost;
  openId: string;
  /** The file itself, where whoever opened it had it. */
  known: Item | null;
  onMove: (item: Item) => void;
  onClose: () => void;
}) {
  const {
    client,
    overlay,
    actions,
    openDialog,
    renderThumbnail,
    viewerId,
    folders,
    spaceName,
    toast,
  } = useExplorer();
  const { people } = useExtras();
  const { shown } = useFiles();
  const spaces = useSpacesHere();
  const copyLink = useCopyFileLink();
  const listed = useSyncExternalStore(shown.subscribe, shown.version, shown.version);
  const patched = useSyncExternalStore(overlay.subscribe, overlay.version, overlay.version);

  // The list it was opened from, kept as it was while the person walks it: a file they rename or move never sends the next one
  // somewhere else. A list that lands later (an address opened directly) is taken up once it holds the file.
  const [walked, setWalked] = useState<readonly Item[]>([]);
  const inWalk = walked.some((i) => i.id === openId);
  const holding = useMemo(
    () => (inWalk ? null : shown.holding(openId)),
    // oxlint-disable-next-line react/exhaustive-deps -- `listed` re-reads the lists, which change in place
    [inWalk, shown, openId, listed],
  );
  if (holding) setWalked(holding);
  const [read, setRead] = useState<Item | null>(null);
  const alone = known ?? (read?.id === openId ? read : null);
  const list = useMemo<ShownItem[]>(() => {
    const from = inWalk ? walked : (holding ?? (alone ? [alone] : []));
    return from.map((i) => overlay.apply(i)).filter((i) => !i.gone && i.trashedAt === null);
    // oxlint-disable-next-line react/exhaustive-deps -- `patched` re-runs the overlay, which changes in place
  }, [inWalk, walked, holding, alone, overlay, patched]);
  const item = list.find((i) => i.id === openId) ?? null;

  // Opened by its address from somewhere that holds no list, a search result say: read by itself.
  const unread = !inWalk && !holding && !alone;
  const close = useLatest(onClose);
  useEffect(() => {
    if (!unread) return;
    let live = true;
    void client
      .getItem(openId)
      .then((answer) => (isFile(answer.item) ? answer.item : null))
      .catch(() => null)
      .then((found) => {
        if (!live) return;
        if (found) return setRead(found);
        toast.error('That file could not be opened. It may have been deleted.');
        close.current();
      });
    return () => {
      live = false;
    };
  }, [unread, client, openId, toast, close]);

  const share = item ? shareOf(item) : null;
  const shareCode = share?.code ?? null;
  const here = item !== null;
  useEffect(() => {
    if (!here) return;
    const timer = setTimeout(() => {
      client.recordOpen(openId, shareCode ? { code: shareCode } : null).then(
        () => overlay.patch(openId, { lastOpenedAt: Date.now() }).settle(),
        () => {},
      );
    }, OPENED_AFTER_MS);
    return () => clearTimeout(timer);
  }, [client, overlay, openId, shareCode, here]);

  const madeBy = item?.ownerId ?? null;
  const owner = madeBy === viewerId ? null : madeBy;
  const ownerName = usePersonName(people, owner);
  const unnamed = useMemo<ViewerFile[]>(
    () =>
      list.map((i) => ({
        id: i.id,
        name: i.title,
        file: fileOf(i)!,
        access: i.access === 'edit' ? 'edit' : 'view',
        addedBy: i.ownerId === viewerId ? 'You' : null,
        addedAt: i.createdAt,
        folder: i.sharedVia
          ? null
          : (i.folderId && folders.byId.get(i.folderId)?.name) || spaceName(i.teamId),
        openTo: i.sharedVia
          ? null
          : openTo(i, isSharedSpace(spaces, i.teamId), spaceName(i.teamId)),
        thumb: renderThumbnail?.(i, 'row'),
        share: shareOf(i),
      })),
    [list, viewerId, folders, spaceName, spaces, renderThumbnail],
  );
  // Somebody else's file says whose it is once their name is in: the open one, the only one that says so.
  const files = useMemo(
    () =>
      ownerName
        ? unnamed.map((f) => (f.id === openId ? { ...f, addedBy: f.addedBy ?? ownerName } : f))
        : unnamed,
    [unnamed, ownerName, openId],
  );

  const [renaming, setRenaming] = useState<Item | null>(null);
  if (!item) return null;
  const manages = canManage(item);
  return (
    <>
      <LazyFileViewer
        files={files}
        openId={openId}
        client={filesClientOf(host)}
        help={<ExplorerHelp article="uploadedFiles" />}
        backCloses={!host.address}
        onMove={(id) => {
          const next = list.find((i) => i.id === id);
          if (next) onMove(next);
        }}
        onClose={onClose}
        actions={{
          onCopyLink: () => void copyLink(item),
          onOpenInNewTab: () => window.open(fileHref(item), '_blank', 'noopener'),
          ...(item.access === 'edit' ? { onRename: () => setRenaming(item) } : {}),
          ...(manages
            ? {
                onShare: () => openDialog({ kind: 'share', item }),
                onMove: () => openDialog({ kind: 'move-item', item }),
                onDelete: () => {
                  const at = list.indexOf(item);
                  const next = list[at + 1] ?? list[at - 1];
                  if (next) onMove(next);
                  else onClose();
                  void actions.trash(item);
                },
              }
            : {}),
        }}
      />
      {renaming ? (
        <RenameFileDialog
          name={renaming.title}
          onRename={(name) => void actions.rename(renaming, name)}
          onClose={() => setRenaming(null)}
        />
      ) : null}
    </>
  );
}

/** Who can open it, in a line: its space's people, and whoever has its link. */
export function openTo(item: Pick<ShownItem, 'hasLinks'>, shared: boolean, space: string): string {
  const who = shared ? `Everyone in ${space}` : 'Only you';
  return item.hasLinks ? `${who}, and anyone with its link` : who;
}

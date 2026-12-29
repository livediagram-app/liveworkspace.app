'use client';

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Item } from '@liveworkspace/index-client';
import { useExplorer } from '../explorer/context';
import { VisibilityBadge } from '../explorer/badges';
import { ItemMenu, canManage } from '../explorer/menus';
import { LocalItemPreview, ThisBrowserItemMenu, ThisBrowserPill } from '../explorer/ThisBrowser';
import type { ThisBrowserItem } from '../this-browser';
import { InlineRenameInput } from '../ui/InlineRenameInput';
import { EllipsisTriggerButton, useRowMenu } from '../ui/RowMenu';
import { ItemIcon, PencilIcon } from '../ui/icons';
import { relativeSince, useClock } from '../time';
import { useLatest } from '../ui/useLatest';
import { endMoveCurrent, useMoveCurrentRequest } from './move-current-request';
import { Tooltip } from '@liveworkspace/ui';

// ---- The current item's card ----------------------------------------------------------------------------

// The open item as the index has it: its picture, visibility badge and the Explorer's item menu, renamed through
// the index (the editor's title follows, onItemRenamed). Its name is the index's, or the editor's own title once that
// changes after the read (a collaborator's or agent's rename through the live room), under the overlay's while a
// rename from the panel is in flight (one-explorer.md "Its name follows the newest rename").
export function CurrentItem({
  item: read,
  title,
  renameRequest = 0,
  onRenameRequestHandled,
}: {
  item: Item;
  title?: string | null;
} & RenameRequestProps) {
  const { overlay, renderThumbnail, actions, openItem, renamingId, setRenamingId, openDialog } =
    useExplorer();
  const newer = useTitleSince(read, title);
  const item = overlay.apply(newer && newer !== read.title ? { ...read, title: newer } : read);
  // The editor's Team stop (move-current-request): Change Folder on the item, for someone its menu offers it to.
  const moveRequest = useMoveCurrentRequest();
  const moveNow = useLatest({ item, manage: canManage(item) && !item.archivedAt });
  useEffect(() => {
    if (!moveRequest) return;
    const now = moveNow.current;
    if (now.manage) openDialog({ kind: 'move-item', item: now.item });
    endMoveCurrent();
  }, [moveRequest, moveNow, openDialog]);
  // Its pencil, or Rename on its menu (which names it for renaming, as every row's does).
  const [pencil, setPencil] = useState(false);
  const editing = pencil || renamingId === item.id;
  const setEditing = (on: boolean) => {
    setPencil(on);
    if (!on && renamingId === item.id) setRenamingId(null);
  };
  const canRename = item.access === 'edit';
  useRenameRequest(renameRequest, canRename, () => setPencil(true), onRenameRequestHandled);
  const menu = useRowMenu({ disabled: editing });
  return (
    <CurrentCard
      title={item.title}
      updatedAt={item.updatedAt}
      canRename={canRename}
      editing={editing}
      setEditing={setEditing}
      onRename={(title) => void actions.rename(item, title)}
      onOpen={() => openItem(item)}
      thumbnail={renderThumbnail ? renderThumbnail(item, 'card') : <ItemIcon size={18} />}
      badge={<VisibilityBadge item={item} />}
      menu={menu}
    >
      {menu.open ? (
        <ItemMenu item={item} anchor={menu.triggerRef.current} onClose={menu.close} />
      ) : null}
    </CurrentCard>
  );
}

// The open item when it lives only in this browser (the index never holds it): drawn from Offline's list, with
// the app's picture of a local item, the Offline pill and Offline's own menu (Open, Sync, Delete). Renaming
// it is the editor's own rename (`onRenameCurrent`), which writes this browser's store; nothing goes to the index.
export function LocalCurrentItem({
  item,
  title,
  onRename,
  renameRequest = 0,
  onRenameRequestHandled,
}: {
  item: ThisBrowserItem;
  // The editor's own title, ahead of the list, which hears it only once the store has saved it.
  title?: string | null;
  onRename?: (title: string) => void;
} & RenameRequestProps) {
  const [editing, setEditing] = useState(false);
  useRenameRequest(
    renameRequest,
    Boolean(onRename),
    () => setEditing(true),
    onRenameRequestHandled,
  );
  const menu = useRowMenu({ disabled: editing });
  return (
    <CurrentCard
      local
      title={title || item.title}
      updatedAt={item.updatedAt}
      canRename={Boolean(onRename)}
      editing={editing}
      setEditing={setEditing}
      onRename={(title) => onRename?.(title)}
      thumbnail={<LocalItemPreview item={item} iconSize={18} className="h-full w-full shrink-0" />}
      badge={<ThisBrowserPill />}
      menu={menu}
    >
      {menu.open ? (
        <ThisBrowserItemMenu
          item={item}
          anchor={menu.triggerRef.current}
          onClose={menu.close}
          onRename={onRename ? () => setEditing(true) : undefined}
        />
      ) : null}
    </CurrentCard>
  );
}

/**
 * The editor's title when it changed after `read` was read, else null. The editor's own title can be older than the
 * index's (an app keeps a name of its own that a rename on the Explorer page or in another app never reaches, Work
 * Tracker 1461), so only a change made since the read is newer than it.
 */
function useTitleSince(read: Item, title: string | null | undefined): string | null {
  const [seen, setSeen] = useState({ read, title: title ?? null });
  if (seen.read !== read) {
    setSeen({ read, title: title ?? null });
    return null;
  }
  return title && title !== seen.title ? title : null;
}

type RenameRequestProps = {
  // The editor's Rename <Kind> command (one-explorer.md "Rename from the search"): above 0, the name field opens once.
  renameRequest?: number;
  onRenameRequestHandled?: () => void;
};

// Takes the editor's rename request as the card mounts or the request arrives: the name field opens (its input takes
// the focus with the name selected) for someone who may rename, and the editor hears it was taken either way.
function useRenameRequest(
  request: number,
  canRename: boolean,
  startEditing: () => void,
  onHandled: (() => void) | undefined,
) {
  const latest = useLatest({ canRename, startEditing, onHandled });
  useEffect(() => {
    if (!request) return;
    const now = latest.current;
    if (now.canRename) now.startEditing();
    now.onHandled?.();
  }, [request, latest]);
}

/**
 * The open item as Offline holds it, for the Current card: its row in Offline's list, or, while the editor
 * says it is local and the list has not heard of it yet (a fresh /new item), one drawn from the editor's title and
 * the time the panel first saw it. Null for no id, and for an item neither holds that the editor does not call local.
 */
export function useLocalCurrent(
  id: string | null,
  live: readonly ThisBrowserItem[],
  offline: boolean,
  title: string | null,
): ThisBrowserItem | null {
  const listed = id ? (live.find((i) => i.id === id) ?? null) : null;
  const [seenAt] = useState(() => Date.now());
  const pending = Boolean(id && offline && !listed);
  const stand = useMemo<ThisBrowserItem | null>(
    () =>
      pending && id
        ? {
            id,
            title: title ?? '',
            createdAt: seenAt,
            updatedAt: seenAt,
            lastOpenedAt: null,
            trashedAt: null,
          }
        : null,
    [pending, id, title, seenAt],
  );
  return listed ?? stand;
}

// The card both draw, in the panel's This <Kind> (one-explorer.md "The editors' panel: a mini dashboard"): the picture
// in its 16:9 frame, the name (click to rename, for someone who may), where it lives and when it changed, and the ⋯
// menu at the right. The dashboard card around it says "This <Kind>".
function CurrentCard({
  local = false,
  title,
  updatedAt,
  canRename,
  editing,
  setEditing,
  onRename,
  onOpen,
  thumbnail,
  badge,
  menu,
  children,
}: {
  local?: boolean;
  title: string;
  updatedAt: number;
  canRename: boolean;
  editing: boolean;
  setEditing: (on: boolean) => void;
  onRename: (title: string) => void;
  onOpen?: () => void;
  thumbnail: ReactNode;
  badge: ReactNode;
  menu: ReturnType<typeof useRowMenu>;
  children?: ReactNode;
}) {
  const { kind } = useExplorer();
  const now = useClock();
  const name = title || `Untitled ${kind.lowerOne}`;
  const commit = (next: string) => {
    const trimmed = next.trim();
    if (trimmed && trimmed !== title) onRename(trimmed);
    setEditing(false);
  };
  return (
    <section
      aria-label={`Current ${kind.lowerOne}`}
      data-current-item={local ? 'this-browser' : 'index'}
      onContextMenu={menu.onContextMenu}
      className="flex min-w-0 items-center gap-4"
    >
      <span
        data-current-picture=""
        className="flex aspect-[16/9] h-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50 text-slate-300 dark:border-slate-700 dark:bg-slate-900 [&>*]:!h-full [&>*]:!w-full"
      >
        {thumbnail}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        {editing ? (
          <InlineRenameInput
            initial={title}
            ariaLabel={`Rename ${name}`}
            onCommit={commit}
            onCancel={() => setEditing(false)}
            className="w-full rounded border border-brand-300 bg-white px-1.5 py-0.5 text-base font-semibold text-slate-900 dark:border-brand-400 dark:bg-slate-800 dark:text-slate-50"
          />
        ) : canRename ? (
          // Fitted to the name: hovering underlines it and shows the pencil, never a block of fill.
          <Tooltip label={name}>
            <button
              type="button"
              aria-label={`Rename ${name}`}
              onClick={() => setEditing(true)}
              className="group/name flex max-w-full cursor-pointer items-center gap-1.5 self-start rounded text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"
            >
              <span className="min-w-0 truncate text-base font-semibold leading-6 text-slate-900 decoration-slate-400 decoration-dotted underline-offset-4 group-hover/name:underline dark:text-slate-50 dark:decoration-slate-500">
                {name}
              </span>
              <span
                aria-hidden
                className="shrink-0 text-slate-400 opacity-0 transition group-hover/name:opacity-100 group-focus-visible/name:opacity-100 dark:text-slate-400"
              >
                <PencilIcon size={12} />
              </span>
            </button>
          </Tooltip>
        ) : (
          <button
            type="button"
            onClick={onOpen}
            aria-current="true"
            className="min-w-0 self-start truncate rounded text-left text-base font-semibold leading-6 text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:text-slate-50"
          >
            {name}
          </button>
        )}
        <span className="flex min-w-0 items-center gap-1.5">
          <span className="flex shrink-0">{badge}</span>
          <span className="truncate text-xs text-slate-500 dark:text-slate-400">
            Updated {relativeSince(updatedAt, now)}
          </span>
        </span>
      </span>
      {!editing ? (
        <EllipsisTriggerButton
          {...menu.triggerProps}
          size="md"
          className="shrink-0"
          label={`${kind.one} menu`}
        />
      ) : null}
      {children}
    </section>
  );
}

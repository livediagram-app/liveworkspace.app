'use client';

// Offline's menu for one item, loaded when it first opens or once the page is idle (lazy-row-menus.ts), so the
// Explorer's first load carries none of it (site.md "Performance and limits").

import type { ThisBrowserItem } from '../this-browser';
import {
  ArchiveIcon,
  FolderOpenIcon,
  FolderOutlineIcon,
  OpenIcon,
  PencilIcon,
  SyncIcon,
  TrashIcon,
} from '../ui/icons';
import { viewOfLocalItem } from '../item-view';
import { useOpenContainingFolder } from './containing-folder';
import { MenuActionRow, MenuGroupSeparator, MenuHeader, PortalMenu } from '../ui/Menu';
import { useExplorer } from './context';
import { useHostExtras } from './host';
import { useSyncLocal } from './this-browser-space/space';
import { useLocalKind, useLocalUnavailable } from './local-item';
import {
  localVerbs,
  openThisBrowserItem,
  ThisBrowserPill,
  useArchiveLocal,
  useMoveLocal,
} from './ThisBrowserItemMenu';

/** Offline's menu for one live item, from its card's on Home ⋯ or a right-click: Open; Sync (signed in: in
 *  place with `sync`, or the page's hand-over to the editor with `syncHref`), as Offline's rows offer it; and
 *  Delete, asked first, where the host deletes in place (`remove`). */
export function ThisBrowserItemMenu({
  item,
  anchor,
  onClose,
  onRename,
}: {
  item: ThisBrowserItem;
  anchor: HTMLElement | null;
  onClose: () => void;
  /** The open item's card: Rename opens its name field (one-explorer.md "This item"). */
  onRename?: () => void;
}) {
  const { thisBrowser: host } = useHostExtras();
  const { openDialog } = useExplorer();
  const kind = useLocalKind(item);
  const away = useLocalUnavailable(item);
  const archive = useArchiveLocal();
  const move = useMoveLocal();
  const syncLocal = useSyncLocal();
  // Open Containing Folder: Offline, at its local folder, unless that is on show.
  const openFolder = useOpenContainingFolder(item.id, viewOfLocalItem(item));
  const title = item.title || 'Untitled';
  const run = (fn: () => void) => () => {
    onClose();
    fn();
  };
  if (!host) return null;
  const verbs = localVerbs(host, away);
  const sync = !away && syncLocal ? () => syncLocal(item) : null;
  return (
    <PortalMenu anchor={anchor} onClose={onClose} label={`Actions for ${title}`}>
      <MenuHeader title={title} aside={<ThisBrowserPill inLink />} />
      <MenuActionRow
        label={away ? `Open (${away})` : 'Open'}
        icon={<OpenIcon />}
        disabled={Boolean(away)}
        onClick={run(() => openThisBrowserItem(host, item))}
      />
      {openFolder ? (
        <MenuActionRow
          label="Open Containing Folder"
          icon={<FolderOpenIcon />}
          onClick={run(openFolder)}
        />
      ) : null}
      {onRename && !away ? (
        <MenuActionRow label="Rename" icon={<PencilIcon />} onClick={run(onRename)} />
      ) : null}
      {sync ? (
        <MenuActionRow label={`Sync ${kind.one}`} icon={<SyncIcon />} onClick={run(sync)} />
      ) : null}
      {verbs.move ? (
        <MenuActionRow
          label="Move to Folder"
          icon={<FolderOutlineIcon />}
          onClick={run(() => move(item))}
        />
      ) : null}
      {verbs.archive ? (
        <MenuActionRow
          label="Move to Archived"
          icon={<ArchiveIcon />}
          onClick={run(() => archive(item))}
        />
      ) : null}
      {verbs.remove ? (
        <>
          <MenuGroupSeparator />
          <MenuActionRow
            label={`Delete ${kind.one}`}
            icon={<TrashIcon />}
            onClick={run(() => openDialog({ kind: 'delete-local', item }))}
          />
        </>
      ) : null}
    </PortalMenu>
  );
}

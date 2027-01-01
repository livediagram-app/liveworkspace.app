'use client';

// A folder's ⋯ menu and My Work's own, as an item's (menus.tsx): the sidebar's rows load them as they first open or once the
// page is idle (lazy-row-menus.ts), so the Explorer's first load carries neither (site.md "Performance and limits"). A
// list that draws folders has them in its own code.

import { useEffect } from 'react';
import type { Folder } from '@liveworkspace/index-client';
import { MenuActionRow, MenuGroupSeparator, MenuHeader, PortalMenu } from '../ui/Menu';
import {
  DefaultPinIcon,
  FolderOutlineIcon,
  NewFolderIcon,
  OpenIcon,
  PencilIcon,
  TrashIcon,
} from '../ui/icons';
import { useExplorer } from './context';
import { preloadMenuDialogs } from './lazy-dialogs';
import { MY_WORK, rowsAbove } from './sidebar/expansion';

export function FolderMenu({
  folder,
  anchor,
  onClose,
  onRename,
}: {
  folder: Folder;
  anchor: HTMLElement | null;
  onClose: () => void;
  // Where Rename (and a new subfolder's name) is typed: in the sidebar's row when opened there; else wherever the
  // folder is listed.
  onRename?: (folderId: string) => void;
}) {
  const { folders, setRenamingId, openDialog, navigate, expansion } = useExplorer();
  const rename = onRename ?? setRenamingId;
  // Move Folder and Use as Default load as the menu opens (lazy-dialogs.ts).
  useEffect(() => preloadMenuDialogs('folder'), []);
  const run = (fn: () => void) => () => {
    onClose();
    fn();
  };
  const open = () =>
    navigate(
      folder.teamId
        ? { kind: 'team', id: folder.teamId, folderId: folder.id }
        : { kind: 'folder', id: folder.id },
    );
  return (
    <PortalMenu anchor={anchor} onClose={onClose} label={`Actions for ${folder.name}`}>
      <MenuHeader title={folder.name} />
      <MenuActionRow label="Open" icon={<OpenIcon />} onClick={run(open)} />
      <MenuActionRow label="Rename" icon={<PencilIcon />} onClick={run(() => rename(folder.id))} />
      <MenuActionRow
        label="New Subfolder"
        icon={<NewFolderIcon />}
        onClick={run(() => {
          // The sidebar opens down to the parent, so the new row is in sight.
          expansion.expand(...rowsAbove(folder.id, folders.byId));
          void folders
            .create({ name: 'New Folder', parentId: folder.id, teamId: folder.teamId })
            .then((made) => made && rename(made.id));
        })}
      />
      <MenuActionRow
        label="Move Folder"
        icon={<FolderOutlineIcon />}
        onClick={run(() => openDialog({ kind: 'move-folder', folderId: folder.id }))}
      />
      <MenuActionRow
        label="Use as Default for…"
        icon={<DefaultPinIcon />}
        onClick={run(() => openDialog({ kind: 'use-as-default', folderId: folder.id }))}
      />
      <MenuGroupSeparator />
      <MenuActionRow
        label="Delete Folder"
        icon={<TrashIcon />}
        onClick={run(() => openDialog({ kind: 'delete-folder', folderId: folder.id }))}
      />
    </PortalMenu>
  );
}

/** My Work's own menu, the same from the sidebar's row and the editor's panel: Open, New Folder at its root (opened
 *  renaming), and Use as Default for… (the root of My Work as where those creates land). */
export function MyWorkMenu({
  anchor,
  onClose,
  onOpen,
  onRename,
}: {
  anchor: HTMLElement | null;
  onClose: () => void;
  // Where Open goes: the Explorer's My Work by default (the panel shows its own My Work instead).
  onOpen?: () => void;
  // Where the new folder's name is typed: wherever the folder is listed by default (the sidebar types it in its row).
  onRename?: (folderId: string) => void;
}) {
  const { folders, navigate, expansion, openDialog, setRenamingId, spaceName } = useExplorer();
  const rename = onRename ?? setRenamingId;
  // Use as Default loads as the menu opens (lazy-dialogs.ts).
  useEffect(() => preloadMenuDialogs('folder'), []);
  const run = (fn: () => void) => () => {
    onClose();
    fn();
  };
  return (
    <PortalMenu anchor={anchor} onClose={onClose} label={`Actions for ${spaceName(null)}`}>
      <MenuHeader title={spaceName(null)} />
      <MenuActionRow
        label="Open"
        icon={<OpenIcon />}
        onClick={run(onOpen ?? (() => navigate({ kind: 'all' })))}
      />
      <MenuActionRow
        label="New Folder"
        icon={<NewFolderIcon />}
        onClick={run(() => {
          expansion.expand(MY_WORK);
          void folders
            .create({ name: 'New Folder', parentId: null, teamId: null })
            .then((made) => made && rename(made.id));
        })}
      />
      <MenuActionRow
        label="Use as Default for…"
        icon={<DefaultPinIcon />}
        onClick={run(() => openDialog({ kind: 'use-as-default', folderId: null }))}
      />
    </PortalMenu>
  );
}

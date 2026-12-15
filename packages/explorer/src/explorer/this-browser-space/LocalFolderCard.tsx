'use client';

// A folder card in Offline's view (one-explorer.md "Offline, a Space"): drawn as My Work's folder cards are (the
// prism folder, FolderPrism.tsx: the same folder, papers, pocket, count and ⋯), opening the folder, renaming in place,
// and taking an offline item dropped on it. Its papers are its three newest items, each the app's picture of a local
// item (LocalPreview), and it is lit by the host app's colour while it holds any.

import { memo, useMemo } from 'react';
import type { ThisBrowserFolder, ThisBrowserItem } from '../../this-browser';
import { useDropTarget } from '../../drag/drag';
import { RENAME_INPUT } from '../../ui/classes';
import { InlineRenameInput } from '../../ui/InlineRenameInput';
import { EllipsisTriggerButton, useRowMenu } from '../../ui/RowMenu';
import { useExplorer } from '../context';
import {
  PRISM_MENU_BUTTON,
  PrismFolder,
  paperStyles,
  pocketCount,
  prismTint,
} from '../FolderPrism';
import { LocalPreview } from '../LocalPreview';
import { LocalFolderMenu } from './LocalFolderMenu';
import { useRenameLocalFolder } from './space';

export const LocalFolderCard = memo(function LocalFolderCard({
  folder,
  subfolders,
  items,
}: {
  folder: ThisBrowserFolder;
  subfolders: number;
  // Its live items, newest change first.
  items: readonly ThisBrowserItem[];
}) {
  const { app, navigate, renamingId, setRenamingId, words } = useExplorer();
  const commit = useRenameLocalFolder();
  const renaming = renamingId === folder.id;
  const menu = useRowMenu({ disabled: renaming });
  const drop = useDropTarget(renaming ? null : { local: folder.id });
  const open = () => navigate({ kind: 'offline', folder: folder.id });
  const tint = useMemo(
    () => prismTint(items.length ? [[app, items.length]] : []),
    [app, items.length],
  );
  // Only its items stand as papers: its subfolders are Offline's own cards beside it.
  const shown = items.slice(0, 3);
  const styles = paperStyles(shown.length);
  const papers = shown.map((item, i) => ({
    key: item.id,
    kind: 'item',
    style: styles[i]!,
    content: <LocalPreview app={app} iconSize={18} className="h-full w-full" />,
  }));
  const count = pocketCount(
    items.length === 0 && subfolders === 0,
    subfolders,
    items.length,
    words,
  );
  return (
    <PrismFolder
      attrs={{
        'data-local-folder-card': folder.id,
        onContextMenu: menu.onContextMenu,
        ...drop.handlers,
      }}
      name={folder.name}
      tint={tint}
      selected={menu.open}
      dropOver={drop.over}
      onOpen={renaming ? undefined : open}
      papers={papers}
      rename={
        renaming ? (
          <InlineRenameInput
            initial={folder.name}
            ariaLabel={`Rename ${folder.name}`}
            onCommit={(name) => {
              setRenamingId(null);
              commit(folder.id, name);
            }}
            onCancel={() => setRenamingId(null)}
            className={`min-w-0 flex-1 ${RENAME_INPUT}`}
          />
        ) : null
      }
      menuButton={
        renaming ? null : (
          <EllipsisTriggerButton
            {...menu.triggerProps}
            label={`Menu for ${folder.name}`}
            className={PRISM_MENU_BUTTON}
          />
        )
      }
      count={count}
    >
      {menu.open ? (
        <LocalFolderMenu
          folder={folder}
          anchor={menu.triggerRef.current}
          onClose={menu.close}
          onRename={setRenamingId}
        />
      ) : null}
    </PrismFolder>
  );
});

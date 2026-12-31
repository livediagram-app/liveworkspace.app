// The fake index's side of a folder's move to another space (fakeClient.ts).

import type { Folder, FolderMovePlan, Item, UpdateFolderInput } from '@liveworkspace/index-client';

export function createFakeFolderMoves(folders: Folder[], items: Item[]) {
  // What planFolderMove answers.
  const folderPlan: FolderMovePlan = {
    files: 0,
    folders: 0,
    trashed: 0,
    tooLarge: false,
    blocked: [],
    blockedCount: 0,
    gains: { count: 0, names: [] },
    loses: { count: 0, names: [] },
    linked: 0,
    posts: 0,
    version: 'v1',
  };
  let moves = 0;

  const updateFolder = (id: string, input: UpdateFolderInput) => {
    const folder = folders.find((f) => f.id === id)!;
    const { expect: _expect, undo: _undo, ...change } = input;
    const across = change.teamId !== undefined && change.teamId !== folder.teamId;
    if (!across) {
      Object.assign(folder, change);
      return { folder: { ...folder } };
    }
    // As the index does: everything in it goes to the other space too.
    const inside = new Set([id]);
    for (let grew = true; grew;) {
      grew = false;
      for (const f of folders)
        if (f.parentId && inside.has(f.parentId) && !inside.has(f.id)) {
          inside.add(f.id);
          grew = true;
        }
    }
    const teamId = change.teamId ?? null;
    for (const f of folders) if (inside.has(f.id)) f.teamId = teamId;
    const files = items.filter((i) => i.folderId && inside.has(i.folderId));
    for (const i of files) i.teamId = teamId;
    Object.assign(folder, change);
    return {
      folder: { ...folder },
      moved: { id: `move-${++moves}`, files: files.length, folders: inside.size - 1 },
    };
  };

  return { folderPlan, updateFolder };
}

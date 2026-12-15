# Blueprint: Offline, a Space

Spec: [one-explorer.md "Offline, a Space"](../one-explorer.md#offline-a-space) and
[one-explorer-contracts.md "Offline's list"](../one-explorer-contracts.md#offlines-list-in-the-browser-never-the-index).

## Files

- `packages/explorer/src/this-browser.ts`: the stored list, version 2 (`readThisBrowserStore`, `writeThisBrowser`
  keeping folders, `folderId` and archive marks; version 1 read as 2).
- `packages/explorer/src/this-browser-folders.ts`: folder writes over the same key (`createThisBrowserFolder`,
  `renameThisBrowserFolder`, `deleteThisBrowserFolder` moving its folders and items up, `moveThisBrowserFolder`
  refusing a cycle, `moveThisBrowserItem`), the folder tree helpers (`localChildren`, `localPath`, `isLocalWithin`)
  and the sync-place notes (`noteSyncPlace`, `readSyncPlaces`, `dropSyncPlace`).
- `packages/explorer/src/explorer/ThisBrowser.tsx`: the hooks and rows Home, the Trash and the panel share
  (`useThisBrowserSpace`, for visibility, is in `this-browser-space/space.ts`).
- `packages/explorer/src/explorer/ThisBrowserPane.tsx`: the view (`/explorer/offline`), from its own chunk
  (`lazy-panes.ts`). Its empty folder and empty root are the shared `EmptyPane` (`explorer/EmptyPane.tsx`), with New
  from `ThisBrowserHost.create` and the quiet links (Delete Folder, Go to My Work) as its children.
- `packages/explorer/src/this-browser.ts` also holds `thisBrowserNewHref` and `readThisBrowserNew`, the new-item
  route's `?offline=<folderId|root>` (with `?as=` for a variant); every app's `/new` reads it (`offlineNew` in
  `@liveworkspace/sites`), and each editor panel's Offline host has `create`.
- `packages/explorer/src/explorer/this-browser-store.ts`: the hooks (`useThisBrowserList`, `useThisBrowserFolders`),
  one parse per stored text change.
- `packages/explorer/src/explorer/ThisBrowserItemMenu.tsx`: one item's verbs (open, archive, reload after a move), the
  pill and Changed line, and `ThisBrowserItemMenu`.
- `packages/explorer/src/explorer/this-browser-space/`: the sidebar row and its folder subtree, the folder card and
  its menu, the folder dialogs.
- `packages/explorer/src/explorer/this-browser-space/useSyncPlaces.ts`: applies the page's sync-place notes once the item is in the
  account.

## Order

1. The store (version 2, the migration, folder writes) with its tests.
2. The view's `folder` (`/explorer/offline?folder=`), the sidebar row in Spaces, its subtree and drops.
3. The view: back bar, New Folder, folder cards, the shared empty state for an empty folder and an empty root.
4. Move to Folder for live items; Sync keeping its place (in place, then the page's notes).
5. Home's tile; the panel's rail order (the rail since retired: the panel is a mini dashboard, explorer-panel.md).

## Tests

Visibility at 0 and 1 items and with a folder only; folder create, rename, delete (children move up), nesting,
cycles refused; item moves (menu, drop); version 1 read and rewritten as 2; publish keeping folders; Sync's place
(same-name folder, root, the page's note applied and expired); Home's tile; the phone drawer showing the row; an empty folder and an empty root drawing the shared empty
state (New with the host's create, New Subfolder alone without it, Delete Folder and Go to My Work as quiet links).

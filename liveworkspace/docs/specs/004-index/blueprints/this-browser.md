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
  (`useThisBrowserSpace`, for visibility, is in `this-browser-space/space.ts`). `LocalRow` and the Archive's row wear
  `LOCAL_ROW` (`src/ui/classes.ts`): hover tint and focus outline on the row, their link marked `data-row-open`. An
  arrived one (`data-arrived`) wears `explorer.css`'s wash, no ring (`local-row-edges.test.tsx`).
- `packages/explorer/src/explorer/LocalPreview.tsx`: the app's logo (`BrandGlyph`, no request) where no drawing is
  kept, and `OfflineMark`, which `LocalItemPreview` puts on a drawing and, with `mark`, on a logo nothing beside says
  is Offline.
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
- `packages/explorer/src/sync-into-place.ts` (`@liveworkspace/explorer/sync-into-place`): where a synced item goes and putting it
  there, for the dialog and the action page alike, with none of the Explorer's screens in it. `sameNameFolder` (the own
  space's folders, answered with no space or its id), `useOfferedPlace` (waits for the folders, `FOLDERS_WAIT_MS`, 8 seconds, at
  most, then fixes the place; `unread` when they couldn't be read), `listAllFolders` (every page), `syncIntoPlace` (sync, then
  `putInPlace`) and `putInPlace` (reads the item back, and moves it only when it isn't there).
- `packages/explorer/src/explorer/this-browser-space/SyncLocalDialog.tsx`: the `sync-local` dialog. Its `to` is a place the person
  chose, or `{ named }`, the local folder's name, matched once the account's folders are in.
- `packages/explorer/src/explorer/this-browser-space/useSyncPlaces.ts`: applies the page's sync-place notes once the item is in the
  account.
- Offline on liveworkspace.app (one-explorer.md "Offline on liveworkspace.app", contracts "Offline pointers"):
  - `packages/index-client/src/offline-pointers.ts`: the wire types and limits (`OFFLINE_POINTERS_MAX` 50 live, `OFFLINE_POINTERS_ARCHIVED_MAX` 50 archived in a list of their own,
    `OFFLINE_POINTER_TITLE_MAX` 200, `OFFLINE_POINTERS_TTL_SECONDS` 45 days, `offlinePointerKey`), and the client's
    `listOfflinePointers` and `putOfflinePointers`.
  - `liveworkspace/apps/index/src/offline-pointers.ts`: `GET /offline-pointers` and `PUT /offline-pointers/<app>` over
    the `OFFLINE_POINTERS` KV namespace, limited by `OFFLINE_POINTER_LIMITER`; the browser is `Person.browser`
    (`auth.ts`: the guest id, else the token's `sid`).
  - `packages/workbench/src/lib/offline-pointers.ts` and `components/providers/OfflinePointerBoot.tsx`: the app's
    writer, mounted once in every editor's root layout (`<OfflinePointerBoot app="…" />`): hears the Offline list,
    sends the whole list two seconds after it settles, and once a day on a visit, skipping an unchanged one
    (`liveworkspace:offline-pointers:<app>`).
  - `packages/explorer/src/offline-action.ts`: the action page's address (`offlineActionHref`, `readOfflineAction`,
    `safeOfflineReturn`, `fromWorkspace`), shared by liveworkspace.app (which builds it) and the apps (which read it).
  - `packages/workbench/src/components/offline-action/OfflineActionPage.tsx`: the action page's run and its states
    (start, ask, place, pick, working, done, unplaced, stopped), with the app's own Delete and Sync handed in; each app's
    `app/offline-action/page.tsx` mounts it. `place` is Sync's question (`OfflineActionPlace.tsx`): it lists the own space's
    folders (`GET /folders?team=personal`) only for an item in a local folder. `unplaced` is synced but not moved. Before Sync asks or runs the
    page reads the own space's name from the person's token (`sayTokenOwnSpace`), at most `IDENTITY_WAIT_MS`. `OfflineActionCard.tsx` is its frame (the app's `Brand`, the Offline
    pill, the stage, the item chip) and `OfflineActionArt.tsx` the drawings: one SVG per verb (`delete`, `sync`, `move`, `archive`, `unarchive`) plus `none` (the bare sheet) and `start` (the `BrandMark`), each in a `phase` (`rest`,
    `working`, `done`, `stopped`) drawn in `brand-*` classes so each app's palette colours it. Its keyframes are
    a `<style>` the drawing carries (`OFFLINE_ART_CSS`, loaded only on this page), looping and so ambient under
    the motion budget, the done tick's pop within `long`, and all of it still under `prefers-reduced-motion`
    and `:root.reduce-motion`. `done` is set after the pointers are sent, just before `location.replace`, so the
    page never waits to show it.
  - `liveworkspace/apps/site/lib/explorer/offline-pointers.ts` (`useOfflinePointers`) and
    `components/explorer/useExplorerThisBrowser.ts`: the pointers as liveworkspace.app's `ThisBrowserHost`
    (`elsewhere: true`, `appOf`, `unavailable` for another browser's, and each verb as the action page's address).
- `ThisBrowserHost.elsewhere`: the host can't write the list (liveworkspace.app): no folders, New Folder or drops, items
  don't drag, the Space's row has no menu, and each verb goes through the host (`remove`, `syncHref`, `archive`, `move`, `bringBack`) rather than the list. `reading` says the list isn't in yet (nothing is counted, so an address to Offline's Archive waits for it), and `retry`, there only when it couldn't be read, asks again. `appOf` names an item's own app (its mark, kind and picture); `unavailable` says why
  one can't be opened (another browser's), and its row, card and menu are disabled with that reason.

## Order

1. The store (version 2, the migration, folder writes) with its tests.
2. The view's `folder` (`/explorer/offline?folder=`), the sidebar row in Spaces, its subtree and drops.
3. The view: back bar, New Folder, folder cards, the shared empty state for an empty folder and an empty root.
4. Move to Folder for live items; Sync keeping its place (in place, then the page's notes).
5. Home's tile; the panel's rail order (the rail since retired: the panel draws Home's dashboard, explorer-panel.md).
6. Offline on liveworkspace.app: the contract and its client, the index's routes and KV namespace, the token's
   browser, the apps' writer, the action page, liveworkspace.app's host, and the old fragment carry removed.

## Tests

Visibility at 0 and 1 items and with a folder only; folder create, rename, delete (children move up), nesting,
cycles refused; item moves (menu, drop); version 1 read and rewritten as 2; publish keeping folders; Sync's place
(same-name folder, root, the page's note applied and expired); Home's tile; the phone drawer showing the row; an empty folder and an empty root drawing the shared empty
state (New with the host's create, New Subfolder alone without it, Delete Folder and Go to My Work as quiet links).
Offline on liveworkspace.app: the index's routes (no token, a token with no browser, an unknown app, the owner and
browser from the token whatever the body says, more than 50 refused, bad items refused, a title cut, the TTL set on
every write, an empty list deleting, the rate limit, this browser's read by key, another's listed and marked, a
duplicate id hidden, no binding); the writer (an untouched item left out, the first change sent, a rename, a removal,
the debounce, unchanged within a day skipped, a day later sent again, another person or browser sent at once, no
token or no browser skipped, a failure retried at the next change); the action page (each of the four, `do` and
`return` refused, a return to another site falling back, the referrer deciding whether it asks, an item not kept
here; Sync's place: the same name, another case, nested, two of a name, none, folders refused, folders later than the wait,
the top of Offline, an archived item, a guest, a converted and an unconverted person, a move refused and tried again, a
double press; and each app's own sync landing in the folder); and liveworkspace.app's host (an item opening in its app, another browser's disabled with its reason, each verb's
address).

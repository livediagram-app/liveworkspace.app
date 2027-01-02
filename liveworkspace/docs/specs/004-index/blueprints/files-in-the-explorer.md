# Files in the Explorer: blueprint

Derived from [one-explorer.md "Files"](../one-explorer.md#files) (Work Tracker 1709). The spec decides; this file only adds
engineering precision. What a file is, and the services behind it, are [files.md](../../006-media/files.md)'s. Paths are
relative to the repository root.

| File                                                                         | Role                                                                                                            |
| ---------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `packages/explorer/src/files/context.tsx`                                    | `FilesProvider`: the one picker, `choose`, `drop`, the lists read again after an upload, and which file is open |
| `packages/explorer/src/files/host.ts`                                        | `FilesHost`, what a host gives: its token, where files are sent, who is there, and on the site `FileAddress`    |
| `packages/explorer/src/files/href.ts`                                        | a file's addresses, and `hrefOf` and `linkHref`, which ask the host only for an app's item                      |
| `packages/explorer/src/files/FileSign.tsx`, `FilePicture.tsx`, `pictured.ts` | a file's sign (`ItemMark` for any item), its picture, and the version it is asked for by                        |
| `packages/explorer/src/files/FileDrop.tsx`, `drop-store.ts`                  | `useFileDrop`, the guard, and the pane's cover                                                                  |
| `packages/explorer/src/files/uploads/door.ts`                                | the page's one queue, and who hears of each file, before any of its code is in                                  |
| `packages/explorer/src/files/uploads/queue.ts`, `words.ts`                   | the queue, with no React, and what the panel says                                                               |
| `packages/explorer/src/files/uploads/UploadsCorner.tsx`, `UploadsPanel.tsx`  | where the panel is mounted, and the panel                                                                       |
| `packages/explorer/src/files/FileViewerLayer.tsx`, `shown-lists.ts`          | the viewer with the Explorer's actions, over the list it was opened from                                        |
| `liveworkspace/apps/site/components/explorer/useFileAddress.ts`              | `/file/<id>` over the Explorer                                                                                  |
| `liveworkspace/apps/site/components/files/SharedFilePage.tsx`                | `/file/share/<code>`                                                                                            |
| `packages/files/src/drag.ts`                                                 | what a dragged file carries: `writeFileDrag`, `hasFileDrag`, `readFileDrag`                                     |
| `packages/workbench/src/lib/preview-picture.ts`                              | a preview as an editor draws it: an SVG snapshot scaled to its box, a file's thumbnail as it is                 |

FX1. `Item.app` is `ItemApp`. Code that goes to an app asks `isApp` first; what a file shows comes from `fileWord`,
`fileGlyph` and `fileSize` (`@liveworkspace/files`). Nothing casts.

FX2. A queue row is `waiting`, `sending`, `done`, `failed`, `too_large` or `full`. `UPLOADS_AT_ONCE` is 3. A retry keeps the
row's id. `refusedAs` maps a refusal: `file_too_large`, `gallery_full` (with the owner whose storage it is), `account_required`,
`folder_not_found` and `not_team_member` are final; `offline`, `upload_incomplete` and anything else may be tried again. Files
added once everything before them has settled start the list again.

FX3. A file's thumbnail is drawn as it is sent and kept after (`client.describe`); one that fails changes nothing else. The
list hears twice: the file (`refreshLists`, after `REFRESH_MS`, 600) and its facts (an overlay patch on that item alone).

FX4. A drop is read while its event runs (`takeDropped`) and a folder is walked after (`filesOfDrop`). A target marks itself
`data-file-drop` and stops the event, so the innermost wins; `FileDropGuard` at the window refuses the rest, standing aside
for anything that took the drag already. In an app it holds inside the panel and its scrim (`within`).

FX5. The site's address moves by `history.pushState` and `replaceState`, so the view behind is not drawn again. Closing goes
back where the file was opened from a list here, else replaces the address with the folder's. Without `FilesHost.address` the
open file is React state and a touch screen's Back closes it (`backCloses`).

FX6. Chunks of their own, each fetched when first needed: `FilePicture`, the queue, `drop-files`, `describe`, `UploadsPanel`,
`FileViewerLayer` with the viewer.

FX7. While a file is dragged the page's root wears `data-file-dragging`, and `PopoverScrim` lifts. The drag allows
`copyMove`: an app copies, the Explorer's folders and Trash move.

## Tests

| File                                                                                         | Covers                                                                                             |
| -------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `packages/explorer/src/files/files-in-explorer.test.tsx`                                     | choosing, dropping, the guard, a file's menu, dragging out, the viewer with and without an address |
| `packages/explorer/src/files/uploads/*.test.ts(x)`                                           | the queue and every refusal, the words, a drop's files, the door, each state of the panel          |
| `packages/explorer/src/files/{FilePicture,RenameFileDialog}.test.tsx`, `lists.test.ts`       | pictures, signs, rename, addresses, the lists                                                      |
| `packages/explorer/src/dialogs/share-file.test.tsx`                                          | a file's levels and links                                                                          |
| `liveworkspace/apps/site/lib/explorer/file-address.test.ts`                                  | the address, and the Worker's answer to it                                                         |
| `liveworkspace/apps/site/components/{explorer/useFileAddress,files/SharedFilePage}.test.tsx` | the address over the Explorer; a link's visitor                                                    |

## Defaults ledger

- `OPENED_AFTER_MS` = 800: how long a file is looked at before it counts as opened.
- `REFRESH_MS` = 600: how long the lists wait for more files before they are read again.
- `EDITOR_UPLOADS_FLOOR` = 3rem: the editors' tab bar, for the uploads panel to stand on.

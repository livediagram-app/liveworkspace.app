# Linked files: blueprint

Derived from [Linked files](../linked-files.md). Work Tracker 1709.

## Domain and naming

| Term          | Identifier                                                                                                    |
| ------------- | ------------------------------------------------------------------------------------------------------------- |
| linked file   | `linkedFile: LinkedFile` on an image element (`type: 'image'`, `imageId: null`)                               |
| photo         | a linked file whose `group` is `image` (`isLinkedPicture`)                                                    |
| frame         | every other group's look: the name row over a body                                                            |
| fact          | the one thing the name row ends with (`linkedFileFact`)                                                       |
| gone          | `{ status: 'gone' }`: not there, or not this reader's                                                         |
| desk          | `linkedFileDesk`: the store an ask for the chooser or the viewer goes to                                      |
| no file       | the id `none` (`NO_LINKED_FILE`): what a Community copy keeps; drawn as gone, never asked for                 |
| drawing's key | `file:<id>` (`linkedFileHrefKey`): what a renderer asks its `ResolveImageHref` for; no gallery id has a colon |

## Data and persistence

- The field is declared on each `ImageElement` (livediagram's `element-types.ts`, `@liveworkspace/document-model`,
  `@liveworkspace/design-model`), named in each `element-fields.ts`, and in each api's generated OpenAPI schema.
- `{ id, name, group, width?, height?, pages?, durationMs?, size? }`, checked by `LINKED_FILE_CHECK`
  (`@liveworkspace/element-model/linked-file`) in each `validate.ts` `IMAGE_FIELD_CHECKS`. The id is
  `^[A-Za-z0-9_-]{1,64}$`, the name 1 to 200 characters, the group one of `FILE_GROUPS`; `width`, `height` and `pages` whole
  from 1 to 1,000,000, `durationMs` to 30 days, `size` from 0. Any other key refuses the element.
- `withLinkedFile(el, file, size?)` sets it, `imageId: null`, `aspectLocked` (a photo's alone) and a photo's natural size,
  and drops `alt`, `credit`, `crop`, `originalImageId`, and `heroCaption` unless it is a photo. `replaceLinkedFile` keeps the
  place and width: a photo's height follows its shape; a frame is at least 112 px tall.
- `applyImageToElement` in each editor drops `linkedFile`.
- `PARTICIPANT_IMAGE_FIELDS` holds it in livediagram and livedesign, and a changed id frees the same swap fields a changed
  `imageId` does.
- No migration: an element without it is as it was. A client from before it keeps the field and draws the empty image.
- `image_refs` and every claim read `imageId` alone, so a linked file is never reported.

## Interfaces and contracts

- `POST /api/index/items/lookup` with the reader's own Bearer, at most `ITEM_LOOKUP_IDS_MAX` (200) ids a request, answers
  the files they can open. Left out, `trashedAt`, `archivedAt`, or not a `file`: gone.
- `GET /api/previews/items/:id?v=<thumb>&for=<reader>` is the thumbnail, asked for only when `fileOf(item).thumb` is set.
- `filesClient.address(id)` is the file's own address (`POST /api/previews/files/:id/ticket`), asked for with no share access.
- The drag is `@liveworkspace/files/drag`: `dragstart` is read at the window after the Explorer wrote it, `dragover`
  only says it is a file, `drop` reads it again.

## Behaviour and state

`createLinkedFileReads` (`linked-file-reads.ts`), one store a page:

| From           | On                                        | To        |
| -------------- | ----------------------------------------- | --------- |
| (none)         | the first element watches it              | `loading` |
| any            | an answer that holds it                   | `here`    |
| any            | an answer without it, or `401` / `403`    | `gone`    |
| `loading`      | no answer (a network error, `429`, `5xx`) | `loading` |
| `here`, `gone` | no answer                                 | unchanged |

- Every ask of one moment goes in one request; the next waits for it. An equal answer notifies nobody.
- After no answer, or a `401` / `403`, every watched file is asked for again after `LINKED_RETRY_MS` (2 s), doubling to `LINKED_RETRY_MAX_MS` (60 s),
  reset by an answer.
- Watched files are asked for again on `visibilitychange`, `focus` and `online` (at most once a second) and every
  `LINKED_RECHECK_MS` (2 minutes) while the page is in view. With nothing watched, no timer and no listener stands.
- A photo draws its thumbnail, and the file itself once its longer side on screen passes `FILE_THUMB_SIDE` (960) device pixels
  (asked when the zoom settles), or it has no thumbnail, or it is a `gif`, `webp`, `apng` or `svg`. Once drawn, the file itself stays.
- An address that does not load is asked for once more with `again`, then the file is looked at again; bytes no browser draws
  show the frame with the sign.
- A dropped file waits at most 1 second to be looked up (the look starts with the drag) before it is placed with what the drag said.
- Deleting or locking out the element closes its chooser; a file that stops being here closes its viewer.

## Presentation and UX

| Part         | Measure                                                                                                        |
| ------------ | -------------------------------------------------------------------------------------------------------------- |
| name row     | 28 px; sign 13 px; name 11 px semibold, cut with an ellipsis; fact 10.5 px, tabular figures                    |
| frame        | `rounded-lg`, a slate border, white on slate-900, a small shadow                                               |
| PDF body     | the first page `min(width - 28, 330)` px wide, 12 px down, on slate-200                                        |
| no thumbnail | the sign at 38 px over the extension in capitals                                                               |
| gone         | sign 22 px; title from 190 by 62 px of room; its line from 220 by 84; its button from 170 by 128               |
| landing size | `linkedFileSize`, `linkedFileArticleSize`, `linkedFilePageScale` (the page's content width over 800, 0.4 to 3) |
| outline      | 2 px dashed brand-600 on brand-500 at 10%, centred on the pointer, scaled by the zoom                          |
| chooser      | 40 files at most; a search from 2 characters, 250 ms after typing stops                                        |

Copy is `linked-file-words.ts`. livedocuments passes `goneRow={false}`; livediagram and livedesign pass `true`.

## Files

```
packages/element-model/src/linked-file.ts              the field, its check, sizes, placing and replacing (pure)
packages/element-model/src/linked-file-sign.ts         a file's sign as icon primitives
packages/element-model/src/svg-render-linked-file.ts   the frame and the quiet box, for every export and server drawing
packages/workbench/src/components/linked-file/
  linked-file-reads.ts       who may see what, asked and asked again
  linked-file-pictures.ts    thumbnails (shared, revoked when unused) and loaded addresses
  useLinkedFile.ts           both, for one element
  LinkedFileElement.tsx      the face
  linked-file-face.tsx       what an editor imports: the face and the toolbar as their own chunks, the double-click, the drop
  linked-file-desk.ts        asking for the chooser or the viewer
  LinkedFileHost.tsx         answering (LinkedFileChooser.tsx, LinkedFileViewer.tsx, each its own chunk)
  LinkedFileActions.tsx      Open File and Replace on the toolbar (LinkedFileMenuTiles.tsx in the element menu)
  linked-file-drag.ts, FileDropOutline.tsx   the drag and its outline
  useLinkedFilePlacing.ts    placing and replacing, over an editor's own add and change
  linked-file-export.ts      an export's pictures; useLinkedFileSources.ts, a small page drawing's
```

## Errors and edge cases

| Case                                             | Handling                                                            |
| ------------------------------------------------ | ------------------------------------------------------------------- |
| the stored group is not the file's               | the live one decides the look; the stored one only before an answer |
| a name that is markup, or reads as an address    | text on the canvas; escaped in SVG                                  |
| a drag that says something no element could keep | `linkedFileOf` answers null and nothing is placed                   |
| an edit made while a dropped file is looked up   | the editor's state is read when the look is done, so both stand     |
| the tab locked while a dropped file is looked up | nothing is placed                                                   |
| an export with a file out of reach, or over 10 s | its quiet box                                                       |
| the link can't be copied                         | "The link could not be copied"                                      |

## Security and trust

- Access is asked of the index by the reader, each time; a stored id, name or group opens nothing.
- The host's share code is never sent for a file, and no address is ever stored or exported.
- A file the reader can't open and one that is gone share one state, so the two can't be told apart.
- The Community redaction (`@liveworkspace/community` `redactElementsForCommunity`) writes the id as `none`.
- Only the raster an export drew itself (`canvas.toDataURL`) is inlined in a file.

## Performance and limits

- One lookup for a page of up to 200 files; a thumbnail is at most 512 KB and is fetched once a page, however many show it.
- The face, the toolbar, the chooser and the viewer are four chunks: an editor with no linked file loads none of them.
- An export draws a photo at most 2,400 px on its longer side.

## Accessibility

- The element is named `File "<name>"`; a photo's `alt` is its description, else its name. Gone is a `status` that says the
  name and both lines whatever room there is.
- **File** in the palette and the chooser are the keyboard's way to place one; the toolbar's buttons are named in words.
- The loading block holds still under reduced motion.

## Observability

- The services log a refused ticket and a failed thumbnail. `Element·Added`, `Changed` and `Used` `LinkedFile`.

## Testing

| Rule                                                           | Test                                                         |
| -------------------------------------------------------------- | ------------------------------------------------------------ |
| the field, hostile values, sizes, replace                      | `linked-file.test.ts`                                        |
| the quiet box, the frame, hostile names, small boxes           | `svg-render-linked-file.test.ts`                             |
| one request, gone, restored, offline, refused                  | `linked-file-reads.test.ts`                                  |
| each look for each reader                                      | `LinkedFileElement.test.tsx`                                 |
| the chooser, the host, the toolbar                             | `LinkedFileHost.test.tsx`                                    |
| the outline and the drop; placing once                         | `linked-file-drag.test.tsx`, `useLinkedFilePlacing.test.tsx` |
| a page drawn small, with this reader's thumbnails              | `useLinkedFileSources.test.tsx`                              |
| a linked file is not reported as a picture used                | `image-refs.test.ts`                                         |
| how big it lands on a page, a slide and an article             | `linked-file-size.test.ts`                                   |
| an export that never fails                                     | `linked-file-export.test.ts`                                 |
| the field through validation, ops, a Participant, each drawing | `linked-file-element.test.ts` in each model package          |
| a Community copy names no file                                 | `redact.test.ts`                                             |

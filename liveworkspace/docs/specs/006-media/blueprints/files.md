# Files in the Explorer: blueprint

Derived from [files.md](../files.md). The spec decides; this file adds engineering precision. Paths are relative to the
repository root.

## Files

| File                                               | Role                                                                                                        |
| -------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `packages/files/src/names.ts`                      | `cleanFileName`, `extensionOf`, `stemOf`, `numberedName`, `renamedFile`, `contentDisposition`               |
| `packages/files/src/sniff.ts`                      | `sniffFile`, `INLINE_TYPES`, `SNIFF_BYTES`, `looksLikeText`                                                 |
| `packages/files/src/kinds.ts`                      | `FileGroup`, and the words and signs: `fileWord`, `fileTypeLine`, `fileGlyph`, `fileSize`, `fileClock`      |
| `packages/files/src/wire.ts`                       | `FILES_API_PATH`, `FILE_BYTES_MAX`, `FILE_ID`, `FileSummary`, `fileOf`, `readFileMeta`, the page paths      |
| `packages/files/src/client.ts`                     | `createFilesClient`: `upload`, `describe`, `address`, `download`, `text`; `FileRefused`                     |
| `packages/files/src/drag.ts`                       | What a file dragged out of the Explorer carries                                                             |
| `liveworkspace/apps/media/src/files/routes.ts`     | `handleFiles` (the browser's routes), `thumbnailOf`                                                         |
| `liveworkspace/apps/media/src/files/store.ts`      | The rows and bytes: `reserve`, `markStored`, `markKept`, `dropFiles`, `dropTry`, `clearDrops`, `FILES_HELD` |
| `liveworkspace/apps/media/src/files/index-door.ts` | What is asked of the index, as the caller and as the service                                                |
| `liveworkspace/apps/media/src/files/ticket.ts`     | `signTicket`, `readTicket`                                                                                  |
| `liveworkspace/apps/media/src/files/internal.ts`   | The index's calls: copy, drop                                                                               |
| `liveworkspace/apps/media/src/files/follow.ts`     | `placeFiles`, `filesDaily`                                                                                  |
| `liveworkspace/apps/index/src/files/make.ts`       | `placeFile`, `insertFile`, `handleInternalFiles`                                                            |
| `liveworkspace/apps/index/src/files/free-name.ts`  | `NAME_TAKEN`, `freeFileName`, `settleFileName`                                                              |
| `liveworkspace/apps/index/src/files/pass.ts`       | `readFilePass`, `handleFileRead`                                                                            |
| `liveworkspace/apps/index/src/files/media.ts`      | `dropFile`, `copyFile`                                                                                      |

## Tables (`liveworkspace-media`, `0012_files.sql`)

- `files`: `id` (the item's), `storage_key` (unique), `owner` (`team:<space>`, a person's own included, in both of its
  forms), `uploader`, `state` (`uploading`, `stored`, `kept`), `byte_size`, `content_type`, `file_group`, `name`,
  `folder_id`, `meta` (JSON), `thumb_at`, `thumb_type`, `created_at`. Indexes: `files_owner_idx (owner, state, created_at,
byte_size)`, `files_waiting_idx (created_at) WHERE state <> 'kept'`.
- `file_drops (storage_key, at)`: bytes to delete, written in the batch that deletes their row, and removed once the bucket
  has.

## Storage

- Key: `files/` and 64 hex digits (two random UUIDs); the thumbnail's is the same with `.thumb`. No key is in an address, a
  log or an answer.
- `FILES_HELD`: the sum of a gallery's rows, `uploading` ones only while younger than `UPLOAD_HOLD_MS` (1 hour). It is in
  `reserve`, `insertImage`, `ownerTotals` and `STORED_SQL`, so a picture and a file meet one total.
- `reserve` is one batch: the last try's key to `file_drops`, its row deleted, the new row inserted if it fits.
- `dropFiles(ids, only)` holds `only` inside both statements, so a row that changed since it was read is not dropped.

## Ticket

`base64url(JSON {person, code, mark, file, until}).base64url(HMAC-SHA-256)`, the key made from `INDEX_KEY_MEDIA` under a
label of its own; both values are accepted while that key is rotated. `mark` is the first 12 bytes of a SHA-256 of the link's
password hash, sign-in rule and kind: the password was asked for when the address was made, and the address ends when it
changes.

`POST /internal/file-read {id, pass}`: with a code, the live link of that item whose mark is the same, and the item neither in
the Trash nor archived. Without, the person's own access, their spaces asked of accounts (`ownAccess`, `joinedMyWork`).

## The index

- `0055_items_files.sql` rebuilds `items` so `app` takes `liveworkspace` and `kind` takes `file`
  ([items.md](../../004-index/blueprints/items.md#rebuilding-items)).
- `ItemApp` is `App` or `FILE_APP`; `Item.app`, `ItemRow.app` and every list's `app` filter are that. `loadAppItem` and
  `getAppItemRow` (`access.ts`) answer a file as missing, and are what every app-only route loads by.
- `callApp` for a file: `DELETE` is `dropFile`; anything else is done with nothing sent.
- `Person.files` is set from `X-Index-Files`; without it `tailClauses` adds `i.kind <> 'file'`, so a page stays full, and
  `decorate` drops what other reads find.

What assumed an item has an app, and what it does now:

| Where                                                                                             | Now                                      |
| ------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| `items.app`, `items.kind` CHECKs                                                                  | rebuilt                                  |
| `POST /items`, `APP_KINDS`                                                                        | apps only; a file is made by media       |
| Purge, and its tombstones                                                                         | the media service                        |
| Copy                                                                                              | bytes first, then the row                |
| Standing, title, revoke and notice calls                                                          | nothing is sent                          |
| Grants                                                                                            | `404`                                    |
| Connections, linked tabs, calls, approvals, webhooks, sends, kits, Live Data, sheets, automations | `loadAppItem`: `404`                     |
| Share levels                                                                                      | `edit`, `view`; default `view`           |
| `item-teams`, `item-moves`                                                                        | answer files; media reads them apart     |
| The empty clean-up                                                                                | `hasContent: true`, so never             |
| The Drive picture, `APP_FILE_FORMATS`                                                             | `MirrorApp`; the file under its own name |
| The export's `APP_EXTENSION`, doors                                                               | `files/`, streamed                       |

## The daily run (`filesDaily`, after the picture moves)

1. `clearDrops`: keys older than an hour.
2. `settleWaiting`: rows not `kept` after a day (`ABANDONED_MS`), 2,000 a run. `uploading` ones are dropped; `stored` ones the
   index has are kept, the rest dropped. No answer: nothing.
3. 2,000 `kept` rows, another stretch each day, placed again from `item-teams`. One the index lacks is left: its purge is the
   index's to finish.

## Performance and limits

- An upload is one index call, one D1 batch, one bucket put, a head, a 4 KB read, one index call. A read is one index call, one
  primary-key read and one ranged get.
- No Worker holds a file: the request's body is the put's, and a copy's source body is its put's.

## Security and trust

- Hostile names, types and bytes: `names.ts`, `sniff.ts`, and the headers in `routes.ts` `SAFE_HEADERS`.
- `PUT` and `POST` need a bearer token, which no other site can send; a ticket is for reading one file.
- Logs hold groups, sizes and counts. Never a name, a key or a ticket.

## Tests

- `packages/files/src/*.test.ts`: names, sniffing, words, the client.
- `liveworkspace/apps/media/src/files/files.test.ts`: uploads and their refusals, what each hostile file is served as, ranges,
  tickets, thumbnails, the internal calls.
- `liveworkspace/apps/index/src/files/files.test.ts`: places, names, roles, passes, older callers, app-only routes.
- `liveworkspace/apps/index/src/items-files-migration.test.ts`: the rebuild.
- `liveworkspace/apps/accounts/test/files/lifecycle.test.ts`: the real accounts, index and media services together, for every
  row of [Following the item](../files.md#following-the-item), and the real daily runs over a file nothing places.
- `liveworkspace/apps/export/src/job/uploaded-files.test.ts`, `liveworkspace/apps/drive/src/uploaded-files.test.ts`.

# Files in the Explorer

Any file can be put in any space and folder: a contract, a photo, a spreadsheet, next to the work it belongs to. It is an
item like any other, so it is moved, renamed, shared, searched for and sent to the Trash as one. What it is not is an app's:
nobody edits it here. It is looked at, and downloaded.

This spec says what a file is, where its bytes live, who may read them and what happens to them. How a file looks in the
Explorer, and uploading and dropping one, is [One Explorer](../004-index/one-explorer.md); how one opens is
[the file viewer](file-viewer.md); a file placed in a diagram, a document or a design is [linked
files](../004-index/linked-files.md).

## What a file is

- An **item** in the index of the kind `file`, whose app is `liveworkspace`: the platform's own, none of the apps
  (`FILE_KIND`, `FILE_APP`). It is never in `APPS`, so nothing that goes to an item's app ever goes to one for a file.
- Its **bytes** in the media service: the original, byte for byte as it was sent. Nothing is converted, resized or
  cleaned, so Export and Download give back exactly what was uploaded. That includes what a photo says about itself, such
  as where it was taken: whoever can open the file can download it with that in it. The help says so.
- Its **facts** in the item's `summary.file`: `size` in bytes, `group` (which viewer opens it), and what the browser
  measured where it could: `width` and `height`, `durationMs`, `pages`, and `thumb`, when its thumbnail was made.
- There are no versions. A file with a taken name is kept beside the other ([Names](#names)).

## Who may

| Who                                              | May                                                                 |
| ------------------------------------------------ | ------------------------------------------------------------------- |
| Everyone in the space                            | upload, open, download, rename, move, share, delete                 |
| A link's Editor                                  | open, download, rename                                              |
| A link's Viewer, and its visitor with no account | open, download                                                      |
| A guest, with their own work                     | nothing here: a file is kept by an account (`403 account_required`) |

- The server decides, by the rule every item has
  ([one-explorer-contracts.md](../004-index/one-explorer-contracts.md#sharing-and-access) "Sharing and access"). A link to a
  file is an Editor's or a Viewer's, a Viewer's when nothing is said: there is nothing in a file to take part in.
- A guest has nobody to answer for what they put on our addresses, and no account for it to go to when their browser is
  cleared. Everything else a guest does is unchanged.

## Names

- A name comes from somebody's computer, so it is cleaned once (`cleanFileName`): control characters, marks that turn text
  around, zero-width marks, `/` and `\` become spaces; at most 200 characters, cut before the extension.
- A file's name is its own in its folder. One uploaded, copied, renamed, moved or restored to where another file has its name
  is kept as `Report (1).pdf`, then `(2)` and so on, the number before the extension. ASCII letters match in either case. The
  name is asked for inside the write, so two uploads at one moment never take the same. The Trash holds no name.
- An app's items may share a name, as ever, with each other and with a file.
- A rename keeps the extension: `Plan` typed over `Old.pdf` is `Plan.pdf`, and so is `Plan.exe`, as `Plan.exe.pdf`. What a
  file is called never changes what it is served as.
- A folder moved whole, and a space's files moved as it ends, keep their names even where the top of the other space has the
  same: nothing is renamed behind somebody's back in bulk.
- Deleting a folder leaves its files where the folder was, and one whose name is taken there is numbered (the first 200).

## Types

The service reads a file's first 4 KB once it is stored and settles what it is from them (`sniffFile`). What the browser said
is not kept, and the name only lets text be read as text.

| Group   | What                                                        | Served as                              | Opens in          |
| ------- | ----------------------------------------------------------- | -------------------------------------- | ----------------- |
| `image` | PNG, JPEG, GIF, WebP, AVIF                                  | its type, shown in place               | the image viewer  |
| `video` | MP4, MOV, WebM                                              | its type, shown in place               | the video player  |
| `audio` | MP3, M4A, AAC, WAV, Ogg, FLAC                               | its type, shown in place               | the audio player  |
| `pdf`   | PDF                                                         | `application/pdf`, a download          | the PDF viewer    |
| `text`  | bytes that read as text, with a name that says text or code | `application/octet-stream`, a download | the text viewer   |
| `other` | everything else, a phone's HEIC and a spreadsheet among it  | `application/octet-stream`, a download | the Download card |

SVG, HTML and XML are text at most, whatever they are called. An HTML page called `photo.png` is `other`.

## Size and storage

- One file is at most **50 MB** (Largest File), on every tier. A larger one is refused before a byte of it is read, by the
  browser and by the service: `413 file_too_large`.
- Files count against their space's **File Storage** ([subscription.md](../019-subscription/subscription.md)), with the
  pictures of every app: one figure, from the rows the limit is enforced on. An upload that does not fit is refused
  (`403 gallery_full`, `limit`, `current`, `owner`). With Pro off the limit is `IMAGE_MAX_BYTES_PER_OWNER`.
- What counts is the bytes that arrived. What the browser declares only holds the room while they do.
- A file in the Trash still counts: it is still kept. It stops counting when it is deleted for good.
- A move and the end of a space go past the other space's File Storage if need be, as a picture's does: the limit stops
  uploads and copies, and never loses a file.
- A picture put straight on a canvas is not a file: it is that app's picture, as before ([media.md](media.md)), and is at most
  25 MB, since it goes through a Worker that holds it to clean it.

## The two services

The index holds the item; the media service holds the bytes. Every step is in an order that leaves neither without the other
for longer than a retry.

### Uploading

The browser makes the file's id and sends every try under it, so a try made again is the same file.

1. **Place.** The media service asks the index, as the caller, whether they may put a file there and whose storage it counts
   against (`POST /files/place`). Any refusal is the index's, passed on.
2. **Reserve.** One row, `uploading`, with the declared size and a new random storage key, written only if it fits with the
   space's pictures, files and other uploads on their way. An upload holds its room for an hour; one slower than that is
   asked for its room again when it has come, and refused if others have it.
3. **Stream.** The body goes straight from the request into the bucket. No Worker holds a file. Fewer or more bytes than
   declared, or a connection that drops, drops the row and the bytes.
4. **Settle.** What the bucket says arrived is the size; the first 4 KB say the type. The row is `stored`.
5. **Item.** The media service asks the index for the item (`POST /internal/files`), which checks that they are still in the
   space, finds the name and answers the item. The row is `kept`.

When step 5 has no answer the bytes wait: the same upload sent again makes the item without sending them again, and has a
day of its own from then. What nobody comes back for is cleared after a day by the daily run, which first asks the index
whether the item is there after all. A file whose item is there answers it only to somebody who may still open it.

A retry while the last try still runs takes its place, under another key; the older one finds it is no longer wanted and
drops its own bytes.

### The thumbnail

The uploader's browser draws it where it can: an image, a PDF's first page, a frame of a video. It is sent after the file
(`PUT …/thumb`), at most 512 KB, taken from an Editor only, sniffed as a PNG, JPEG or WebP, and stripped of what it says about
itself. It is served as a picture at the address every item's picture has
([previews.md](previews.md)), and never taken for the file. A file without one is drawn with its sign.

### Following the item

| What happens to the item                         | What happens to the bytes                                                                          |
| ------------------------------------------------ | -------------------------------------------------------------------------------------------------- |
| Moved to another space, alone or with its folder | they stay where they are; the other space's File Storage has them from then on                     |
| Copied                                           | copied first, in the bucket, if they fit; then the item. Each is its own from then on              |
| Archived, or in the Trash, and back              | nothing                                                                                            |
| Deleted for good, or its Trash days over         | the index's purge drops them, and is retried until the media service says it has                   |
| Its space ends                                   | as each file's item goes: moved with it, or dropped with it, and somebody else's goes home to them |
| Its maker's account closes                       | dropped with what was theirs alone; a file in a space that lives on stays                          |
| A My Work is converted, or put back              | nothing: a file is kept under its space's one name in both forms                                   |

Whose storage a file counts against is set from the index's own list of moves, which outlasts a call that never arrived, and
checked again in turn by the daily run.

**The daily unused-image sweep never comes to a file.** Files have a table and a key prefix of their own (`files`,
`files/…`); the sweep reads `images` and deletes only what it read there. No reference is ever kept for a file, and none is
needed: whether anything places it says nothing about whether it is wanted. The only things that delete a file's bytes are the
index's purge of its item, a dropped or replaced upload, and the clearing of an upload that never became an item.

### Reading

A browser can't send a token with a picture or a film, so it asks for an **address** (`POST …/ticket`): the file's content
route with a ticket that says who it was made for, signed, for six hours. The ticket opens nothing by itself.

**Every read is checked.** For each request, a range of a film included, the media service asks the index whether that person,
or that link, may still open that file. Somebody taken out of the space, a link revoked, run out or given a new password or
sign-in rule, and a file deleted all stop the next read. Nothing of the answer is kept. Who is in a team is the one thing
remembered, for 30 seconds, as everywhere the index asks it: somebody taken out of a team is stopped within that.

Every answer carries:

- `X-Content-Type-Options: nosniff` and the type from the table above, never the one the file claimed;
- `Content-Security-Policy: sandbox; default-src 'none'`;
- `Content-Disposition: attachment` for everything but the picture, video and audio types, and for those too when asked with
  `download=1`; the name in it can't end the header or start another;
- `Cache-Control: private, no-store`, so no browser or cache on the way keeps a copy;
- `Cross-Origin-Resource-Policy: same-origin`, and no CORS, so no other site can put a file in its page.

Ranges are answered, for a film and for a PDF read a stretch at a time.

### Apps and agents

An app is never asked about a file. What only an app's item has (a grant to open it, connected tabs, calls, approvals, sends,
webhooks, Live Data, automation targets) answers as missing for one. The MCP and the CLI list each app's own items, so no
agent is handed a file it can't use.

A caller says it knows what a file is with `X-Index-Files`; one that doesn't is listed none, so a page or a tool from before
there were any keeps working. One that asks for a file by its id is answered.

## The API

Under the previews' path, which every app's router already forwards, so each app asks its own origin.

| Route                                                                 | What                                                            |
| --------------------------------------------------------------------- | --------------------------------------------------------------- |
| `PUT /api/previews/files/:id?name=&teamId=&folderId=`                 | a file; `201 {item, renamed}`                                   |
| `PUT /api/previews/files/:id/thumb?width=&height=&durationMs=&pages=` | its thumbnail, or no body, and what was measured                |
| `POST /api/previews/files/:id/ticket`                                 | `{url, expiresAt}`                                              |
| `GET`, `HEAD /api/previews/files/:id/content?t=&download=`            | the bytes; without `t`, for the caller's own token, link or key |

Refusals: `401 unauthorized`, `403 account_required`, `not_team_member`, `gallery_full`, `address_expired`, `404 not_found`,
`folder_not_found`, `409 upload_conflict`, `411 missing_length`, `413 file_too_large`, `400 upload_incomplete`, `503
files_unavailable`.

A file opens at `https://www.liveworkspace.app/file/<id>`, and a link to one at `/file/share/<code>`.

## Leaving with them

Every uploaded file is in [Download Your Data](../003-accounts/data-export.md) and in the space's [Google Drive
sync](../005-drive/drive.md), byte for byte, and each goes through in a stream.

## Names kept as they were

The limit was named for images before. Its key is still `imageStorageBytes`, the refusal still `gallery_full`, and the setting
still `IMAGE_MAX_BYTES_PER_OWNER`: stored rows, API answers and pages already open read them.

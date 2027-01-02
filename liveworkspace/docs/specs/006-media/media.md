# Media

Every liveworkspace app keeps the images people upload in one service, whose API is
**liveworkspace.app/api/media**. The images are indexed in its own D1 database and stored in its own R2
bucket. Because a signed-in person is the same liveworkspace account in every app, their gallery
follows them: a picture uploaded in livediagram can be placed in livedocuments or livedesign without
uploading it again. liveknowledge is one of the apps it serves (`MEDIA_APPS`, its key `MEDIA_KEY_LIVEKNOWLEDGE`), so is
livesites (`MEDIA_KEY_LIVESITES`, `APP_ORIGIN_LIVESITES`, since its registration and until the owner sets its key
refused as any app without one), so is livemanage (`MEDIA_KEY_LIVEMANAGE`, `APP_ORIGIN_LIVEMANAGE`, the same way), and so is livehuddle, as it was while registered before its launch
([Registered before launch](../002-architecture/integrating-an-app.md#registered-before-launch)).

```
packages/media               @liveworkspace/media: apps, upload limits, sniffing, dimensions, guest owners, wire shapes, a client
liveworkspace/apps/media     the API Worker (@liveworkspace/media-service) and its D1 migrations
```

The service starts empty. Nothing was carried over from the apps' own image buckets.

## What lives where

The service holds the **pictures**; each app holds the **documents** and decides who sees what.

| The service (liveworkspace)                                      | The app                                                              |
| ---------------------------------------------------------------- | -------------------------------------------------------------------- |
| The bytes, in R2, and one row per image                          | The documents, their tabs, and which images each tab places          |
| Whose each image is: the person who uploaded it                  | Who may read a document: its owner, team, share links, tab scope     |
| Dedupe, the per-person caps, metadata stripping, the type checks | Placement grants: which documents may serve another person's picture |
| Which documents, in which apps, place each image                 | Reporting those references to the service                            |
| The daily sweep of images nothing places                         | Serving the bytes to the people it lets in                           |
| Moving a guest's images to their account on sign-up              | Telling the service when a guest signs up or an account is deleted   |

A browser never calls the service. It asks its app, the way it always has (`GET /api/images/<id>?d=`
on livediagram), and the app checks access exactly as before: the image's owner reads it directly;
anyone else needs to be able to read a document that places it, and that document must be allowed to
serve it (its owner owns the image, or it holds a placement grant). Only then does the app fetch the
bytes from the service and send them on, with its own `Cache-Control: private`.

**The picture read is one contract in every app**, and agents use it as a browser does: `GET /api/images/<id>?<item>=<itemId>`,
the item named by `d` (livediagram, livedocuments, livedesign, liveknowledge, livesites) or `p` (liveplanner), the caller's
Bearer token its authority. It answers the bytes with their type, or 404 for anything the caller may not read (an id
reveals nothing), 401 for a token liveworkspace no longer knows, 503 when the service is unset. The one MCP's
`view_image` ([One AI connection](../021-mcp/mcp.md#seeing-a-picture)) and every CLI's `image get`
([One CLI](../023-cli/cli.md#pictures)) read pictures only through it, never from the service, so an agent sees
exactly the pictures its person sees in the editor and no others. A picture's address in either form (a bare id, or
the link a read tool lists, `https://www.<app>.app/api/images/<id>?p=<plan>`) is read by `@liveworkspace/media`'s
`parsePictureAddress`, and the item parameter each app takes by `pictureItemParam`.

The document a read names may hold its space's own copy in a picture's place
([Pictures follow their file](#pictures-follow-their-file)), so every read of a picture for an item names the item.

The app writes a placement grant only at a trusted moment: an Editor's write (the document's push), a copy,
the document leaving a team ([Team galleries](#team-galleries), "Leaving a team"), or a **placement claim**. A Participant's element ops reach the document through its room, which knows no
person, so their editor first asks the app to let the document serve the pictures those ops place
(`POST /api/images/grants?d=<document>`, `{ ids }`, at most `IMAGE_GRANT_IDS_MAX` = 100 a request). The app
grants only the caller's own images, and only while the index lets the caller add to the document (a
Participant or an Editor, not a Viewer). `@liveworkspace/media`'s `placement-claims.ts` holds the rule both
sides share (`placedImageIds`, `parseImageGrantIds`, `createImageClaims`, and `isGalleryImageId` in
`gallery-id.ts`); `@liveworkspace/index-app`'s `grantOwn` writes the grant. A claim is not liveplanner's
claim at upload ([References](#references)), which keeps a reference at this service.

## Owners

An image belongs to the person who uploaded it, whichever app they were in, or to a team: one uploaded into a team's
item, or copied into the team's Library ([Team galleries](#team-galleries)).

- **A signed-in person** is their liveworkspace account id, the same in every app.
- **A guest** has no account, and their app's guest id is their credential, so it never leaves the app.
  The app sends `mediaGuestOwner(app, guestId)` instead: `guest:` and a SHA-256 of the app and the guest
  id. A guest's images therefore stay in the app they were added in.
- **Signing up** moves a guest's images to the account (`POST /app/owners/merge`), except an image whose
  bytes the account already holds, which stays on the guest so every reference to its id keeps working.
- **Deleting an account** deletes every image kept as that person's alone, in every app (`DELETE /app/owners/<owner>`).
  A space's pictures stay the space's, whoever uploaded them, and that person's own space's too once it is converted:
  other people may be in it. A space that closes with the account loses its pictures as any deleted team does
  ([libraries.md](libraries.md#account-and-guest-lifecycle)).
- **A team** is `team:<teamId>` ([Team galleries](#team-galleries)), and so is a person's own space
  ([below](#a-persons-own-space)).

## A person's own space

A person's own space ([own-space.md](../003-accounts/own-space.md)) has a gallery like any other space's: everyone in it
sees its pictures and adds to it, and its admins delete. Its owner is `team:my_<accountId>`.

**One gallery, two names.** Until an account is converted its gallery is kept under the bare account id, `x`, and is
that person's alone; from then on it is `team:my_x`. The service reads both as one gallery for good, so a picture written
under the old name at the wrong moment is never lost, and `@liveworkspace/media`'s `sameGallery` is the one place that
says two owners are the same gallery.

**What is a person's own** is another question (what a tab-scoped writer may place, what a person may claim), and
`isOwnPicture` answers it from the teams in their token: what is theirs alone, and their own space's as the token names it.
The space made for them counts only until a token says their own is another, so someone taken out of it can place nothing
of it as theirs.

- `x` as an owner in a request is **that person asking for their own gallery**: their own space's, whichever it is now.
- `team:my_x` is the gallery of **the space made for them**, for anyone in it. While it is not converted it is still x's
  alone: someone added to it adds to it and never sees it (`404`), and counts against its Image Storage.

**What was one person's opens to the space.** A picture that came from a personal gallery is marked with the one account
that sees it (`private_to`) until accounts has it opened: at once when nobody else is in the space, and a week after its
person was emailed when somebody is ([own-space.md](../003-accounts/own-space.md#converting-the-ones-from-before)). Until
then, only that person finds it in a list, a count of what is used or unused, the picker, the Library or
by a hash, and only they delete it; an admin of the space doesn't. It counts against the space's storage like any other,
and whoever can open a file that places it sees it there. One added since is everyone's in the space.

- **Who is asking** goes with every call about a team's gallery (`?viewer=`, a media owner). A call that names nobody is
  shown no private picture. The bare id is its own viewer.
- **The same bytes.** A gallery holds the same bytes once. When someone else in the space uploads the bytes of a picture
  only one person sees, it becomes the space's, under the name it was uploaded with this time; the answer doesn't say it
  was there. By that person themself, or by a call that names nobody, it stays theirs.
- **Whose a picture is**, as the service answers it, is that person's bare id for a private one, so an app's direct read
  lets in exactly who it did before.
- **Moved to another space** with its file, a picture is that space's, for everyone in it.
- **Taken out of the space**, a person still sees what was theirs alone there, beside their new space's gallery, and
  nothing else of it.
- **Guests** keep a gallery in each app, `guest:<hash>`. Signing up moves those to the account's own space, where
  they open with the rest.

## Team galleries

Each team has a gallery of its own, so a team has one shared set of pictures (Work Tracker 1541; owner, 2026-11-30:
"everybody in a team should be able to see the stuff in the image gallery for that team"). It is the media owner
`team:<teamId>`, the one the Library already copies a team item's pictures into ([libraries.md](libraries.md#pictures)),
so nothing in the service's tables changes: no migration, no new column. The service keeps treating an owner as a
name (but for a [person's own space](#a-persons-own-space)); each app's api decides who may act for a team, from the caller's teams (the token's `teams` claim, and accounts
for a team joined since, as the Library does: [libraries.md](libraries.md#who-may-do-what)).

| Action                                 | A person's own, not converted | A team's gallery, an own space's included |
| -------------------------------------- | ----------------------------- | ----------------------------------------- |
| See its pictures, and read their bytes | that person                   | every member (admin or member)            |
| Upload to it                           | that person                   | every member                              |
| Place its pictures in an item          | that person                   | every member (the placement rules below)  |
| Delete a picture                       | that person                   | the team's admins                         |

One marked as a single person's to see is theirs alone in every row ([A person's own space](#a-persons-own-space)).

There is no rename: a picture keeps the name its file had. A team the caller is not in answers `404`, as missing; a
member deleting answers `403 { error: "admin_only" }`. A guest has no teams.

- **Which gallery an upload goes to.** An upload for an item (`?d=`) of a team the caller is in, which they may add to
  (a Participant or an Editor), goes to the team's gallery: a picture added to a team's document is the team's, and
  every member sees it. Any other upload goes to the uploader's own gallery, as before, and so does an upload a
  caller sends with `?team=` for a team they are not in (refused, 404). An explicit `?team=<id>` (the Explorer's team
  Gallery) uploads to that team's. The editor names the item on every upload (`?d=`), whether Pro is on or off.
- **An item that names no team** is in its owner's own space. An upload for one of someone else's, by a person in that
  space who may add to the item, goes to `team:my_<owner>` and counts against its Image Storage, 5 GB for each of its
  members on Pro; until that person is converted, the uploader reads such a picture only through the item
  ([accounts.md](../003-accounts/accounts.md#sharing-my-work)). An upload for an item in the caller's own space, whichever
  way the item names it, goes to that space, and the answer names no team. liveplanner keeps its uploads in their
  uploader's gallery, there as in a team.
- **A picture follows its file.** A file moved to another space takes its pictures there
  ([Pictures follow their file](#pictures-follow-their-file)), and pictures placed before that rule are put right once.
- **Placed.** A team's picture is served by an item when the item is the team's (its team owns it, as the uploader's
  own item serves theirs), and otherwise by the rules every picture follows: a placement grant, written while an
  editor of the item is a member of that team (`grantPlaced`), or a member's own claim (`grantOwn`, a Participant's
  placement). So a member may place a team picture in their own item, and anyone who can read that item sees it.
  `@liveworkspace/index-app`'s `image-grants.ts` holds the rule.
- **Read.** A member reads a team picture's bytes directly (`GET /api/images/<id>`), as an owner reads their own;
  anyone else only through an item that serves it.
- **Who pays.** A team picture counts against the team's Image Storage (`team:<id>` is the team's tier, "With Pro on"
  below), never the uploader's, and the gallery's storage meter shows the team's.
- **Each app's api**: `GET /api/images?team=<id>` (the team's gallery, with its storage, and `space: { id, name, admin }`
  so the Explorer offers Delete to admins alone), `POST /api/images?team=<id>`,
  `GET /api/images/usage?team=<id>`, `DELETE /api/images/<id>?team=<id>` (admins). `GET /api/images?d=<item>` answers,
  beside the caller's own `images`, `team: { id, name, images }` when the item is a team's the caller is in, for the
  editor's picker ("In the editors", below). `@liveworkspace/media`'s `team-gallery.ts` holds the shared rules
  (`teamGalleryOwner`, `uploadGalleryOf`), and `@liveworkspace/api-kit`'s `image-gallery.ts` the list, the usage and
  the delete themselves, which every app's api answers through, so no app's drifts (Work Tracker 1612).
- **The Images page on liveworkspace.app uploads to another site's api**, so the browser asks that api first whether it
  takes the headers that describe the picture (`X-Image-Width`, `X-Image-Height`, `X-Image-Original-Name`,
  `X-Image-Sha256`). Every app's api allows them from one list, `@liveworkspace/api-kit`'s `IMAGE_UPLOAD_HEADERS`, so no
  app can miss one (Work Tracker 2229: liveplanner's and livemanage's did, and every such upload said "Upload failed.").
  A file the page can't read as a picture, whatever its name says, is never sent: the page says its type isn't
  supported, as the service answers such bytes.
- **Every app's api keeps the whole gallery**, liveplanner's included, and its Explorer reads its own api, with the
  person's own token for that app: never another app's, whose api would refuse a token minted for this one (Work
  Tracker 1612: liveplanner's Gallery read livediagram's api and always said "Couldn't load your gallery").
- **liveplanner** keeps its Image fields' pictures in their uploader's gallery: a plan records each picture it was
  given (its own grants), so everyone who may read the plan already sees it, and its picker lists the person's own.
  Only the Explorer's explicit `?team=<id>` uploads to a team's gallery there; a plan's upload (`?p=`) never does, and a plan that moves to another space leaves them where they are: whoever
  may read the plan sees them there too (Work Tracker 2140, kept on purpose).
  Its gallery routes answer the person themself only: an API token and a workbench session are refused (`403`), as
  its picker always was, since no liveplanner tool reads or deletes the gallery.
- **Leaving a team.** An item that leaves a team, by a move to My Work or to another team or because the team was
  deleted, keeps showing the team's pictures it places. The app learns that its item's team changed from the first
  grant that says so, and before it takes the new team it grants the item the pictures it holds at that moment (in its
  tabs, and in the snapshots and versions kept of it, so a restore shows them too) that are in the old team's gallery.
  Until then the item still counts as the team's and serves them, however long nobody opens it. The pictures that
  came with the item leave with it and the team's own stay, the item taking a copy
  ([Pictures follow their file](#pictures-follow-their-file)); this grant is what serves them until that has run, and
  for good where it can't. Another team's picture is granted nothing by this, and one of the old team's added afterwards
  follows the rules above. If the service can't be asked, the item takes its new team at the next grant instead. An
  item whose team has not changed reads nothing for this.
- **A team deleted** loses the pictures in its gallery that nothing places; one an item still places stays, and goes
  on the daily run after the last item placing it does
  ([libraries.md](libraries.md#account-and-guest-lifecycle)). A kept one is in nobody's gallery or storage. A member
  leaving, or being removed, moves nothing: the pictures they added stay the team's.
- **In the editors.** An image picker opened on a team's item (not the person's own space's) shows the team's pictures first, under the team's
  name, then the person's own under My Work; another team's pictures are not offered there. A member's picker offers
  no Delete on a team's picture (an admin deletes it in the Explorer). On a person's own item the picker shows only
  their own, as before.
  A link visitor with no identity (an Embed in a frame) has no gallery: the editor lists none and asks for none, rather
  than send a list the api answers 400 `auth_required`.

## Pictures follow their file

A file moved to another space takes its pictures with it (Work Tracker 2140; owner, 2026-12: "if I move one file to
another space, then obviously the image will only live in one"), so they show in that space's Assets, Images, count
against its storage and outlive the account of whoever uploaded them. "Space" here is a gallery: a person's own space's
or a team's. A person's own space is one place by either of its names, so a move the index wrote before the account was
converted settles as it would have. "My Work" in the table is somebody's own space, converted or not: its pictures leave
with their file.

| The picture the moved file holds                                                                | What happens                                                                                                 |
| ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| In the My Work it leaves, and used by nothing outside the new space                             | It moves: the same picture, the same id, in the new gallery                                                  |
| In the My Work it leaves, and used by anything outside the new space                            | The new space gets its own copy; the original stays for the files left behind                                |
| In the team it leaves, having come there with a file, and used by nothing outside the new space | It moves on with the file, so undoing a move puts it back                                                    |
| In the team it leaves, uploaded there                                                           | The team keeps it (only its admins take pictures out of it), and the new space gets its own copy             |
| Someone else's, a joined member of the new team                                                 | The new space gets its own copy; theirs stays in their My Work                                               |
| Anyone else's                                                                                   | Nothing: it stays where it is, and the file keeps serving it by its placement grant                          |
| The new gallery already holds the same bytes                                                    | That one is used and no copy is made; the one left with no use leaves the old gallery if it would have moved |

"Used" is any confirmed or unconfirmed reference, in any app: another file, a liveplanner plan, a Library item (which
therefore keeps its picture, the file taking a copy), or a document the index doesn't know. Everything the file keeps
counts as the file's: its tabs, snapshots and versions report one set ([References](#references)). A folder's files, or
several moved together, are all in the new space by the time their pictures are looked at, so a picture they share moves
once, or is copied once.

**No file is ever rewritten.** A picture that moves keeps its id. Where a file is given another picture (a copy, or the
one already there), the service remembers it per file: `moved_refs` says that when document `D` names picture `P`, it
holds `Q` (an index item's id is one across the apps, so another app that shows the file reads the same). An app names the document with every read (`GET /images/<id>?document=`, `/bytes?document=`), and the
service answers `Q`'s bytes and owner. So the tabs, comments, versions, snapshots and an open editor's undo history all
keep the id they had and show the right picture, an edit made during the move can't be lost or clash with it, and a
restored version needs nothing done to it. Rewriting the file instead would have to reach every kept version and every
open tab's undo stack, and could not. References are translated the same way as they are reported, so the Gallery's
"Used in", a release and the sweep all see what the file really shows. A copy of such a file (Make a Copy, a template)
is new content, so it is written with the ids its source holds now (`POST /held`).

**When.** The index records every move ([one-explorer-contracts.md](../004-index/one-explorer-contracts.md)) and tells
the service at once that there is something to read (`POST /app/moves`, no detail). The service reads the moves it has
not settled from the index (`POST /api/index/internal/item-moves`), asks where each file is **now**
(`/internal/item-teams`) and settles it. A file moved twice, or moved back, is settled for where it is. Only one run works
at a time; a move that lands during one is picked up by it. The index calls again every 15 minutes and
the daily run reads the same list, so a call that never came costs little.

**How long.** Usually a few seconds. A document reports its pictures at most once a minute ([References](#references)),
so one placed in the minute before the move may not be known yet: the index's next 15-minute call settles it, and until
then the file keeps showing it from the gallery it left.

**Safe to repeat and to stop halfway.** The order is always: store the copy, point the file at it, then let the old one
go. A run cut short leaves at most a copy nothing uses yet, which the next run finds by its bytes and uses. The place in
the list moves on only after a page is settled. A picture that keeps failing holds nothing else up: it is tried again for
two days, then left as it is: in its old gallery, still shown by the file.

**Letting go.** A picture that would have moved but was not needed (the new space already had it, or a move was undone and
the copy made for it is no use) leaves its gallery and its storage figure at once, and its bytes are kept for 30 days: a
file that turns out to place it brings it back, and so does moving the file back or uploading it again.

**Who may.** The index decided the move ([one-explorer-contracts.md](../004-index/one-explorer-contracts.md)): someone
who can't add to the space can't move a file there, and then nothing here happens. The service copies only what the
file could already serve: a picture of the gallery it left that was there when it moved, or of a joined member of the
team. A picture's id pasted into a file by someone who may not see it is copied nowhere. After a move the space's members
see its files' pictures, and nobody else gains anything.

**Storage.** A picture counts against the gallery it is in, so My Work goes down and the space goes up in the same step.
Moves and copies go past the space's Image Storage if need be, as the caps limit uploads and a move must never lose a
picture; the space then takes no more uploads until it is under.

**Files already moved** (criterion 12). The moves of the last 30 days, as long as the index keeps them, are settled by
the first runs as if just made. Older ones left no record, so the daily run also walks every picture a person had uploaded
by the day it first ran, once, a page at a time (`picture_moves` keeps its place): one placed by a team's items goes to
that team when nothing else uses it and its uploader is a joined member, and otherwise the team gets its own copy, as
long as the uploader is a member or still that item's owner. Two teams' items each get theirs. This took the place of the
one-off move from before team galleries (owner, 2026-12-01), which only ever moved. A picture placed from My Work in a
team's item after that walk began stays its uploader's, as before.

**liveplanner** plans are left out: their pictures stay with the uploader ([Team galleries](#team-galleries)).

## The API

Every route is under `/api/media/app` and is for an app's own Worker, never a browser. Three public reads sit beside them, with no key: a shared walkthrough's ([walkthroughs.md](walkthroughs.md)), a tour's video ([tours.md](tours.md#the-route)) and an editor's model ([models.md](models.md#the-route)). Each request names
the app in `X-Media-App` and carries that app's key as `Authorization: Bearer <key>`, checked in constant
time; a key speaks only for its own app. Answers are JSON except the bytes; errors are `{ "error" }`.
`@liveworkspace/media`'s `createMediaClient` wraps each route.

**An answer that is not the service's.** A JSON answer is the service's own. One the client cannot read as JSON (an
HTML error page from whatever answered the URL, an empty body) is never passed on as a refusal of the caller's
input: `createMediaClient` (and its walkthrough calls) make it `502 { error: "media_unreadable", status, contentType,
sample }` (a 5xx keeps its own status rather than 502), the status it came with, its `Content-Type` and its first 200 characters. Every app treats it as it treats a
5xx: logged as `[images] media service answered` with that body, and answered `503 images_unavailable`, so an editor
shows its fixed copy and an agent hears that the image store did not take the picture, not that the picture was wrong
(Work Tracker 1632).

**A read the service fails.** The two reads an app's api makes on a request's path, a picture's record (`get`) and
its bytes (`bytes`), answer the picture or null (a `404`). When the service fails instead (a 5xx, an answer that is
not its own, `401` for the app's key) or cannot be reached at all (both the binding and `MEDIA_URL` rejected), they
throw `MediaUnavailableError` (`@liveworkspace/media/unavailable`) with the status, or null for unreached. Every app's
request guard answers it `503 images_unavailable` with `Retry-After: 5`, never a crash
([architecture.md](../002-architecture/architecture.md#when-a-request-fails)), as the routes answer the service
failing an upload. Every other call an app makes for a person (the gallery's list, an upload, a delete, the usage, the
Library, a walkthrough) answers its result, so the service out of reach reads there as `503 { error:
"media_unreached" }`, a failure of its own like its 5xx, and each app answers its own `503`. The calls that must be
tried again (`syncRefs`, `mergeOwner`, `forgetOwner`, a purge) throw `MediaUnavailableError`. Any other answer (a `400` or `403` to a well-formed read) is a bug in the app and still throws a
plain error, counted as a crash. Liveplanner's picture read once counted every such failure as a crash with no
caller's report beside it: 16 `Internal.Get.Images` on 20 December 2026 (Work Tracker 2010).

| Route                                       | What it does                                                                                                                                                                                                               |
| ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /images?owner=&viewer=`                | The owner's pictures `viewer` sees, from every app, newest first: `{ images: MediaImage[] }`, each one only they see `private: true`                                                                                       |
| `POST /images?owner=`                       | Upload (below): `{ image, deduped }`                                                                                                                                                                                       |
| `GET /images/<id>?document=`                | The image and whose it is: `{ image, owner }`, as that document holds it when named                                                                                                                                        |
| `GET /images/<id>/bytes?document=`          | The bytes, with their `Content-Type` and the owner in `X-Media-Owner`, the same way                                                                                                                                        |
| `DELETE /images/<id>?owner=&viewer=&admin=` | Its owner deletes it, row then bytes. Documents that place it show a broken picture. By a person's bare id, one everyone in their space sees is `403 admin_only` without `admin=1`, the app's word that they are its admin |
| `POST /images/<id>/release?document=`       | A document no longer places it: deleted at once when nothing else could (below)                                                                                                                                            |
| `GET /usage?owner=`                         | Which documents, in which apps, place each of the owner's images: `{ usage }`                                                                                                                                              |
| `GET /unused?owner=&document=&ids=`         | Which of those images nothing but that document places (below): `{ unused }`                                                                                                                                               |
| `POST /refs`                                | `{ documents: [{ document, images }], pending?, complete? }`, at most 500 (below)                                                                                                                                          |
| `POST /held`                                | `{ document, images }`: `{ held }`, those the document now holds as another picture                                                                                                                                        |
| `POST /moves`                               | The index's word that files moved: `{ more }` (above)                                                                                                                                                                      |
| `POST /owners/merge`                        | `{ from, to }`: a guest signed up. `{ moved, kept }`                                                                                                                                                                       |
| `DELETE /owners/<owner>`                    | An account deleted: every image kept as theirs alone goes. `{ deleted }`                                                                                                                                                   |

`viewer` goes with `POST /images`, `/usage` and `/unused` the same way. Beside these, `POST /api/media/internal/own-space`
is the index passing on accounts' word about a person's own space, with the key the two share
([own-space.md](../003-accounts/blueprints/own-space.md#the-one-call)).

`MediaImage` is `{ id, contentType, byteSize, width, height, originalName?, createdAt, app, source? }`, `app` being
where it was uploaded and `source` the tool that uploaded it (below), absent for a person's own upload. The owner and the hash never appear in it. The bytes route names the owner in a
header so an app can apply its "the image's owner owns this document" rule from the one request.

The data export's service ([data-export.md](../003-accounts/data-export.md#the-media-service)) calls with
`X-Media-App: export` and `MEDIA_KEY_EXPORT`, which opens `GET /images?owner=` and `GET /images/<id>/bytes` alone: an
owner's gallery and its bytes, for their download. Any other route answers it `404`, as missing; a wrong key `401`.

Send Feedback's capture ([feedback.md](../007-community/feedback.md#sending)): the Community Worker calls with
`X-Media-App: liveplanner.app` and its own key, `MEDIA_KEY_COMMUNITY` (the `community-to-media` service key), which
opens `POST /images` alone: it uploads a picture as liveplanner's and reads, lists or deletes nothing (`401`).

Any app may read any image's bytes: reuse across the suite depends on it, and each app guards its own
doors. Without a bucket every route answers `503 { error: "media_unavailable" }`; with `MEDIA_ENABLED`
set to `false`, `0` or `off`, every route answers 404.

## Uploads

The body is the file's raw bytes. Headers: `Content-Type`, `Content-Length`, `X-Image-Width`,
`X-Image-Height`, optionally `X-Image-Original-Name` (percent-encoded, cut to 200 characters),
`X-Image-Sha256`, `X-Media-Document` and `X-Image-Source`. The service refuses, cheapest first:

1. A declared type not in `ACCEPTED_IMAGE_TYPES` (PNG, JPEG, WebP, GIF; never SVG) or `ACCEPTED_FILE_TYPES` (PDF):
   `415 unsupported_type` with `acceptedTypes`.
2. A missing length (`400 missing_length`), or one over 10 MB (`413 file_too_large` with `limitBytes`).
3. A known `X-Image-Sha256` answers with the owner's existing image, one its asker sees, without reading the body. An app
   sends this header only for the owner's own editor or a guest: for an API token or a workbench session
   a bare hash would let them probe the gallery, so they upload the body and still dedupe on its real
   hash.
4. Missing or invalid dimensions for a picture: `400 invalid_dimensions`. A PDF has none: it is stored 0 by 0.
5. Bytes whose first bytes aren't the declared format: `415 unsupported_type`. The declared type is never
   trusted alone: a PDF's bytes start `%PDF-`.
6. A file the owner already has, by the hash of its body, answers with that image: it adds nothing, so a full
   gallery never refuses it, whether or not its hash was sent.
7. A full gallery: `403 gallery_full` with `reason` `bytes`, `limit` and `current`. The cap is per person
   across every app (`IMAGE_MAX_BYTES_PER_OWNER`; 1 GB in production and staging). Images are never capped by
   how many: only their bytes count (owner, 2026-12-06; a 500-image count cap was removed).

The same owner uploading the same bytes, in any app, gets the one image back (`deduped: true`), keyed on
the hash of the file as picked. A JPEG loses its APPn and comment segments (Exif with its GPS and camera serial,
XMP, maker notes) before it is stored, without re-encoding. Only what changes how it looks stays: its ICC colour
profile (APP2), its Adobe colour transform (APP14) and its Exif Orientation, written back as an Exif segment of that
one tag, so a phone's portrait photo still stands up (and an editor turns a JPEG without re-encoding it by uploading it again with that tag rewritten: `@liveworkspace/media` orientation.ts, liveplanner's item-types.md "Turning a picture"). The segments between a progressive JPEG's scans go the same
way, and whatever follows its end of image (a phone's second picture with its own Exif and GPS, a motion photo's
video) is dropped: only the first picture is shown. A malformed JPEG is refused (`415 malformed_jpeg`) rather than
stored with what it should have lost. Only a JPEG whose segments don't hold is answered so: a fault in the service
itself is a `500` with its stack in the log, never blamed on the file. The stripper is tested as wrangler bundles the
Worker (`bundle.test.ts`), as well as file by file: the bundle once left orientation.ts's constants unset, and every
JPEG was refused as malformed.

A PNG, WebP or GIF loses its metadata the same way (Work Tracker 1950), every chunk walked left to right with its
length checked against the bytes there are, kept chunks copied as they were, never re-encoded:

- **PNG**: its eXIf (Exif with GPS), tEXt, zTXt and iTXt (where XMP lives), tIME and every ancillary chunk it doesn't
  know go. Every critical chunk stays (IHDR, PLTE, IDAT, IEND), with the ones that change how it looks: tRNS, gAMA,
  cHRM, sRGB, iCCP, sBIT, cICP, mDCV, cLLI, bKGD, pHYs and APNG's acTL, fcTL and fdAT. The eXIf's Orientation is
  written back alone, straight after IHDR, as a JPEG's is. Nothing after IEND is kept.
- **WebP**: an extended file (VP8X first) loses its EXIF, XMP and unknown chunks; VP8X, ICCP, ANIM, ANMF, ALPH, VP8
  and VP8L stay, the VP8X flags for EXIF and XMP are cleared and the RIFF size is written again. A simple file (one
  VP8 or VP8L chunk) can carry no metadata. Nothing past the RIFF size is kept.
- **GIF**: comments and every application extension but the loop count (NETSCAPE2.0, ANIMEXTS1.0) and an ICC
  profile (ICCRGBG1012) go, XMP's among them; the header, colour tables, graphic controls, plain text and every
  image stay. Nothing after the trailer is kept.

A PNG, WebP or GIF whose structure doesn't hold (a length past the end, IHDR or VP8X not first, no IEND or trailer)
is stored as sent, untouched, rather than refused or half rewritten: a browser may still show it, and refusing it
would turn away a picture that uploaded before. Such a file can keep its metadata. Each walk is linear in the file's
size; the upload cap's worth of its worst case (a GIF of one-byte sub-blocks, a PNG or WebP of empty chunks) takes
well under a second of CPU (`image-strip.test.ts`). The row's insert repeats both caps inside the statement, so
uploads racing each other can't together pass one; a refused insert deletes the bytes it just wrote and
answers `gallery_full`, or `409 upload_conflict` when there is room again by then.

**PDFs.** A PDF of up to 10 MB is stored as a picture is, with the same caps, dedupe and references, for an app that
keeps files beside its pictures (liveplanner's Email to Board, which attaches a mailed PDF to its card). It is never a
picture: the gallery route lists pictures alone, so no app's image picker or Image Gallery offers one, while the data
export's read of the same route lists both, so a person's download keeps their files. Its bytes are served as any
image's are, `nosniff`, and also `Content-Disposition: attachment` and `Content-Security-Policy: sandbox`, so it is
never active content wherever an app passes them on; every app's byte read (`GET /api/images/<id>`), a liveplanner form's pictures and
liveknowledge's published pictures serve it the same way (`notPictureHeaders` in `@liveworkspace/media`: any stored type that is not an
accepted picture), whoever reads it, its owner included.

**Uploaded for a document.** `X-Media-Document` (the document's id, at most 200 characters; longer is
`400 invalid_document`) names the document the picture is uploaded for. The service records a reference
from that document to the image at once, new or deduped, so the image is placed from the moment it exists,
and a new image remembers that document as the one it was **claimed** by (a deduped image keeps whatever it
had, so an older image is never claimed after the fact). Only that document's own report can then take the
reference away (References, below). An app sends it whenever it knows the document; an upload for a
document the server never sees (an offline plan) leaves it out.

**Uploaded by a tool.** `X-Image-Source` names the tool that uploaded the picture: `mcp` (an AI assistant, through
an app's MCP server) or `cli` (the app's command line). Any other value, or none, is a person's upload. The service
keeps it on a new image's row (`images.source`) and answers it as `MediaImage.source`; a deduped image keeps what it
had, so a picture a person uploaded first never turns into one an AI made. It is the same rule a document's source
follows (`isMadeByAiSource` in `@liveworkspace/api-schema`): only `mcp` counts as **Made by AI**, and the Explorer's
Image Gallery shows those pictures with the Made by AI chip it shows on documents. An app sends the header only from
its MCP's and CLI's uploads, which reach it with an API token; its own editor never sends one.

The MCP's `upload_image` reads a picture's width and height from its bytes, as the editor reads them from the
browser's decode: `@liveworkspace/media`'s `imageDimensions` parses the PNG `IHDR`, a JPEG's first frame header, the
GIF screen descriptor and the WebP `VP8 `, `VP8L` and `VP8X` headers, without decoding a pixel, and turns that size by the
JPEG's or PNG's Orientation, so a phone's portrait photo is as tall as it is shown. A picture whose size it cannot read
is refused before it is sent. An SVG never reaches the service: the MCP makes it safe and sends the PNG it draws ([An SVG
logo](../021-mcp/mcp.md#an-svg-logo)).

## With Pro on

With `PRO_ENABLED` off (the default) everything above is as written: 10 MB a file, and the two per-person caps from
`[vars]`. With it on ([subscription.md](../019-subscription/subscription.md) "Tiers and limits") two limits come from
a tier instead, and the service works both out itself, from entitlements it reads with its own key:

| Limit         | Free   | Pro           | In place of                                           |
| ------------- | ------ | ------------- | ----------------------------------------------------- |
| Largest Image | 25 MB  | 25 MB         | The 10 MB cap (a PDF follows the same limit)          |
| Image Storage | 500 MB | 5 GB a member | `IMAGE_MAX_BYTES_PER_OWNER`; no count cap on any tier |

**Who pays.** A picture lives in its uploader's gallery, so storage is counted against the uploader, as it always
was, and the two limits follow two rules:

- **Image Storage is the gallery's own tier's, always** (`p:<account>`; a guest, `guest:<hash>`, is Free; a team's
  gallery, `team:<id>`, is the team's, whoever uploads to it). The item an upload is for never changes it: the gallery is the uploader's in
  every app, so a bigger one lent by one item's owner would be storage charged to nobody.
- **Largest Image is the better of two tiers:** the uploader's own and, when the upload is for an item, that item's
  owner's (a person or a team), the larger number. Every tier takes 25 MB (owner, 2026-11-23), so today the two are
  the same; the rule stays so a tier could differ again.
- **Who is lent the owner's Largest Image.** Only a caller who may add to the item: the app's api names the item's
  owner for a grant of `edit` or `participate` (the owner's own, a team member's, or a share link the owner made at
  that level) and for nothing else (`imageUploadAllowance`). A `view` grant, which is all a Community post's public
  link ever gives, lends nothing, and neither does an item in the Trash.

- The app's Worker, which knows the item, names its owner in `X-Media-Item-Owner` (`p:<accountId>` or `t:<teamId>`),
  from the index's grant, never from the browser. The service trusts the app's key for it, as it does for the
  uploader, and reads the tier itself. No tier is ever sent to the service, and any header or field that claims one
  is ignored. A value that is not an owner scope is ignored too.
- Both entitlements are read before the body (60 s cache, [subscription.md](../019-subscription/subscription.md)
  "Entitlement"), so a declared length over the limit is refused before a byte is read, by the service and by each
  app's api, which works out the same limit the same way (`imageAllowance` in `@liveworkspace/media`). An app's api
  with Pro on does not buffer an upload before that check, and then reads no more than the limit.
- Only bytes are capped, never a count of images. Pictures already over a new limit stay: nothing is deleted because a
  tier or a team's seats changed, and the gallery takes no more until it is under. A team's gallery keeps 5 GB for
  each of its seats (owner, 2026-12-06; 50 GB from 2026-12-01), from the seats its entitlement answers.
- **What Subscription shows.** The service reports nothing. The subscription service asks it, when a person reads
  their usage: `POST /app/usage/owners` with `{ owners }` (up to 60 owner scopes), `X-Media-App: subscription` and
  the key the two share (this service's `SUBSCRIPTION_KEY`), answered `{ usage: { <scope>: { imageStorageBytes,
walkthroughsStored } } }` from the rows the caps are enforced on, in one batch of two indexed reads. A team's scope
  is its gallery (`team:<id>`); `p:<x>` and the scope of x's own space answer the same, x's walkthroughs included (a
  walkthrough stays under who recorded it); an owner that holds nothing is absent. So the figure shown is the figure enforced,
  whatever changed it: an upload, a delete, a release, the retention sweep, a copy, a guest signing up, an account
  deleted. Only with Pro on; that caller reaches no other route.

The refusals say what the limit is, for the editor to word:

- `413 file_too_large`: `limitBytes` as before, and with Pro on also `limit` (the same number), `current` (the
  declared size) and `owner` (the scope whose tier set the limit, for the offer; null for a guest).
- `403 gallery_full`: `reason`, `limit`, `current` as before, and with Pro on also `owner`: the gallery's own owner
  (null for a guest), whoever owns the item.

`GET /app/images?owner=` also answers `storage: { used, limit, maxImageBytes, owner }` with Pro on (the uploader's own
tier: a gallery is one person's), which each app's `GET /api/images` passes on, and the image library draws as its
storage meter: Storage and "312 MB of 500 MB", then "Each image up to 5 MB. Your images in every app count here.", and
on Free a ProNote, "Free keeps 500 MB, each image up to 5 MB. Pro keeps 5 GB a member, up to 25 MB each." with See Pro
(owner, 2026-11-22). With Pro off there is no `storage`.

**What still uses the 10 MB cap.** An email's pictures and PDFs (liveplanner's Email to Board), a picture fetched by
URL for an agent, an imported file's pictures, and every check with Pro off. An editor's own check before an upload
is the 25 MB ceiling with Pro on (`IMAGE_UPLOAD_CEILING_BYTES`): the server's answer, not the browser, says what the
person's limit is.

**In the editors.** The server's refusal is drawn by one shared notice (`ImageLimitNotice`,
`@liveworkspace/subscription-ui`): "This Image Is Over 25 MB" over "Free takes images up to 25 MB." with **Choose
Another** and no offer (every tier takes the same), and "Image Storage Is Full" over "Your images are all safe. Delete some to upload more, or get 5 GB a member with Pro." with **Upgrade to Pro**
and **Manage Images**. The offer is only for someone who may upgrade the owner named; anyone else reads the limit and
nothing more. With Pro off the editors' messages are as they were.

## References

Each app reports which images its documents place, so the service can tell an image no app places any
more. `POST /app/refs` replaces each listed document's set; an empty list means it places none or is
gone. The app's own index stays the source of truth (on livediagram, `image_refs` through
`document_tabs`); the service's `refs` table is a copy of it per app and document, with no foreign key
to the images, so a reference to a deleted image is harmless.

`complete: true` says the app has now sent every document it holds at least once. Until every app with
a key has said so, the sweep deletes nothing that app could be placing: an app that hasn't reported reads
as placing nothing.

**A document with more than 1000 images** sends the rest of its set in its entry's `more` (at most 9000), and the
service takes the two as one set. Such a sync never says `complete`. Past 10,000 the app sends nothing for the document
and logs an error: part of a set would drop the references of the rest, so the service keeps what it last had for it.
(liveplanner's own reports send nothing past 500.)

An app whose documents report one by one, as they wake, never says `complete` (liveplanner: a plan that has
not woken since reporting began has sent nothing). It claims its pictures instead, at upload (above): a
claimed picture keeps its reference until its own document reports a set without it, so a document that
never reports never loses one. Its unclaimed pictures (older uploads, and Offline documents') wait for
`complete` like any other app's, which it never sends, so the sweep never reaches them.

### Held pictures

A document can keep a picture it no longer shows, only so that undoing a delete brings it back: liveplanner's cards in
a plan's Trash (liveplanner/docs/specs/026-plan/items.md "Images in use", Work Tracker 1904). It reports those under
its **held** id, the document's id with `_trash` after it (`<document>_trash`), in the same `POST /app/refs` as its
own set. To the service that is a document like any other: its references keep the picture from the sweep and from a
release, and an empty list drops them once the delete is final. No index item has that id, so the Gallery's usage
(below) looks it up, finds nothing and names no use: a picture only a held id names reads "Not used", as the owner
asked, while its bytes stay for the restore. The app sends the held id's set only once it has held a picture, and
empties it when the document is purged.

### Unconfirmed references

A copy of a document places its source's pictures from the moment it is made, but its own report can lag: it is
sent on idle and retried when it fails, for as long as it takes. Until it lands the service would see no reference
from the copy, so the source dropping a picture could let it go while the copy still shows it (Work Tracker 1190).
So the source, which already reports, vouches for its copy: `POST /app/refs` takes `pending: [{ document, images }]`
beside `documents`, each one the pictures a document **will** report but has not yet (at most 500 entries in all,
1000 images each). They are kept as **unconfirmed** references (`pending_refs`), apart from the confirmed ones.

- **Confirmed by the document's own report.** A report for a document (an entry in `documents`, an empty one
  included) drops every unconfirmed reference to it: from then on its own set is the truth.
- **Never over a report that landed.** An unconfirmed reference is recorded only for a document with no confirmed
  reference yet, so a source's late word never overrides its copy's own newer report. A copy that reports an empty
  set before its source's word lands keeps the picture until it reports again (storage kept, never a broken picture).
- **Holds like a reference.** A release and the sweep keep any picture an unconfirmed reference names, and say so
  (below). Neither the Gallery's usage nor anything else reads them: a picture is "Used in" a document once that
  document reports it.

liveplanner sends one for every copy of a plan (a duplicate, a tab copied into a new plan, a copy through a link),
from the source plan's own report, before that plan can ask for any of the copy's pictures to be released (its
`docs/specs/026-plan/items.md` "Images in use"), and one for every plan made from a plan file, from the import
itself, before the new plan's content lands.

### Releases

A document that stops placing a picture it was uploaded for can ask for it to go at once, rather than wait for the
daily sweep: `POST /app/images/<id>/release?document=<document>`. The service never takes the caller's word that
nothing else uses it. In one statement, at that instant, it deletes the row only when all of these hold, then the
bytes:

- the image was **claimed by that document** (`images.document`) and uploaded in the calling app (the key names it);
- **no reference** in any app names it: not another document's, not the Library's, and not the document's own (its
  own report must have dropped it first, so a document whose report hasn't landed keeps the picture);
- **no unconfirmed reference** names it: a copy whose own report hasn't landed keeps the picture its source vouched
  for (above).

Anything else is kept and answered `200 { released: false, reason }`, `reason` being `missing` (no such image),
`not_claimed` (another document's upload, an unclaimed one, or another app's), `referenced`, or `unconfirmed` (only an
unconfirmed reference names it), and logged with that reason; the daily sweep stays
the backstop for what is kept. A release answers `200 { released: true }`. Only an app's own Worker can call it, with
its key; a browser never can. A failed R2 delete after the row went leaves bytes with no row, as the sweep's does.

liveplanner releases a picture a card no longer holds after a 15-minute grace, so an undo brings it back whole
(its `docs/specs/026-plan/items.md` "Images in use").

### Usage

An image is **used** when any app's document places it, as the apps last reported. The Explorer's Image
Gallery lists the owner's images from every app, so its "Used in" badge counts every app's documents too:
an image uploaded in livediagram and placed only in a livedocuments document reads "Used in 1 file" (the Explorer's word for a mix of apps; in no app every count says "file") in any
app's Gallery, never "Not used". A picture a Library item holds is used too (libraries.md "Pictures"): `GET /usage`
answers those apart, as `library`, and the Gallery shows them **In Library**, never "Not used" or Unused.
`GET /usage` answers every app's references; each app's
`GET /api/images/usage` names them through the index (one index holds every app's items) with
`@liveworkspace/media`'s `galleryUsage`, as `{ id, name, app }`, keeping its own rule on whose items show.
The names come from the index in requests of 200 ids (`POST /api/index/items/lookup`), at most 4 at a time,
never a read per document. Every distinct document is looked up, up to a safety bound of 5,000 (25 requests).

The Gallery never calls an image unused without having checked. The answer is
`{ usage, unchecked }`: `unchecked` lists the images that have references but none named, because their
documents were past the 5,000 bound or in a lookup that failed. Such an image is neither "Used in" nor "Not
used": its card says "Couldn't check", and the Unused filter leaves it out. When the usage can't be read at
all (the service or the index is down, so the answer says `unknown: true`, or the request fails), every image is
unchecked. A document the index
answers as gone, or not the caller's to open, is not a use. A document in the owner's Trash is: its
references stay (the sweep keeps its pictures too), and deleting the picture would leave a broken one on
restore, so the badge counts it and names it "in the Trash", without a link. An older client that reads only
`usage` sees the same badges as before. An item saved only Offline has no references: its
pictures are embedded in it, not placed from the gallery, so it never makes a gallery image used.

A document reports its set from its outbox on idle, at most once a minute, so an image placed a moment
ago can read "Not used" until that push lands. The Gallery reads the usage each time it opens.

### Unused after a delete

When a person deletes an image element in an editor and nothing else uses its picture, the editor offers to delete
the picture from storage too (each product's `docs/specs/009-elements/images.md` "Deleting an unused picture"). The
offer may only be made when nothing could break, so the service answers it from its own tables, at that instant,
by the rule a release keeps (above): `GET /app/unused?owner=&document=&ids=a,b`, at most 50 ids
(`UNUSED_IMAGE_IDS_MAX`), answers `200 { unused: [ids] }`, the ids that are **all** of:

- **the owner's**: an id another person uploaded, or one that is not there, is never in it;
- **named by no reference but that document's own** in the calling app: not another document's in any app (one in
  the Trash keeps its references, so it counts), not the Library's (libraries.md "Pictures"). The document's own is
  left out because its report trails its edits by up to a minute: the editor that asks reads the document itself,
  every tab of it, for that;
- **named by no unconfirmed reference** but that document's own (a copy whose own report hasn't landed holds what its
  source vouched for).

One indexed read, whatever the count, and no index lookup: it never needs to name a document, only to know there is
one. A malformed id list or a missing owner or document answers `400`. Each app's api opens it to the image's owner
as `GET /api/images/unused?d=<document>&ids=a,b` (owner only, never a document-scope workbench session, never a
guest's), passing the answer on less what the document itself still keeps: the service leaves the document's own
reference out, and that reference counts the pictures its kept snapshots and versions name ("Retention"), which the
editor, reading only the live tabs, never sees. So the api asks the document's own room which of the unused ids a
kept snapshot or version names, and those are not unused (a restore would bring them back broken). A room that
can't answer means no offer. Without the service it answers `503`, and an editor that gets anything but `200` makes
no offer. The person still deletes through `DELETE /images/<id>?owner=`, so the offer never deletes anything
the person did not choose to.

## Retention

Once a day (03:41 UTC) the service deletes the images that are **older than 30 days** and **placed by no
document in any app**. It keeps bytes whenever in doubt:

- An unclaimed image waits until every app with a key has reported complete (above). A claimed image
  (uploaded for a document) waits until every keyed app other than the one it was uploaded in has: its
  own app vouches for it per document, since only its document's own report removed its last reference
  there. While two or more keyed apps have not reported complete, nothing is deleted.
- **What that leaves in storage, on purpose.** Unclaimed images (older uploads, and any uploaded by an Offline
  document) are never taken while liveplanner has a key, and nothing at all is while a second app has yet to report.
  The service can't do better without risking a picture in use: an Offline document uploads into its owner's gallery
  naming no document, and no record of it reaches any server, so its picture looks exactly like an abandoned one; and
  an app that has not reported could be placing any picture its owner can pick. A person deletes such a picture
  themselves from the Gallery.
- **Tripwire.** When over half of the old images, and more than 20, look unplaced, the run deletes at
  most one page of 1000, oldest first, and logs `[media] sweep tripwire` as an error. A gap in the
  references looks exactly like that.
- **Versions are references.** An app with version history (livedocuments, liveknowledge) reports, in a document's
  set, the pictures its kept versions hold as well as those its tabs place, so a version that can still be restored
  keeps its pictures, and they go only once no version kept holds them (each app's
  `docs/specs/006-document/version-history.md` "Pictures a version holds").
- **Snapshots are references.** Every app reports, in an item's set, the pictures its kept snapshots name as well
  ([snapshots.md](../014-snapshots/snapshots.md) "Pictures a snapshot holds"), so a revert to a snapshot still kept
  never meets a swept picture, and the pictures go only once no snapshot kept names them.
- **Unconfirmed references.** An image an unconfirmed reference names is never swept, however old the reference.
  Each run logs how many old images it kept only for one (`[media] sweep kept <n> images awaiting a document's own
report`).
- Each page is deleted by a statement that re-checks the references at that instant, rows first, then
  the bytes. A failed R2 delete leaves bytes with no row (storage kept, never a broken picture).

## Configuring an app

| Where      | Setting                                                                                                                                                                 |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| api Worker | `MEDIA` service binding to `liveworkspace-media` (`-staging`), `MEDIA_URL` var (default `https://www.liveworkspace.app/api/media`), `MEDIA_KEY` secret                  |
| Service    | `MEDIA_KEY_<APP>` secret, the same value: `LIVEDIAGRAM`, `LIVEPLANNER`, `LIVEDOCUMENTS`, `LIVEDESIGN`                                                                   |
| Export     | `MEDIA_KEY_EXPORT` secret, the data export service's own (read only, above)                                                                                             |
| Community  | `MEDIA_KEY_COMMUNITY` secret, the Community Worker's `FEEDBACK_MEDIA_KEY` (upload only, as liveplanner, above)                                                          |
| Telemetry  | `TELEMETRY` service binding to `liveworkspace-telemetry` (`-staging`), `TELEMETRY_URL` var, `TELEMETRY_KEY_<APP>` secrets, the same value as that app's `TELEMETRY_KEY` |

**Over the binding.** Every app's api reaches the service through its `MEDIA` binding, the request's URL still
`MEDIA_URL`'s (the service routes on `/api/media`), and falls back to the public `MEDIA_URL` only when there is no
binding, it throws, or local dev says the media Worker isn't running (`accountsFetch`, `@liveworkspace/auth-client`).
The Community and telemetry calls go the same way, over the `COMMUNITY` and `TELEMETRY` bindings.
A fetch to the public route alone is not enough: a request that reaches an api through the one MCP
(`mcp.liveworkspace.app`, a Custom Domain on liveworkspace.app's zone, calling the api over its service binding) makes
its subrequests from liveworkspace.app's zone, and a Worker's fetch to another Worker's route on its own zone is not
routed to that Worker (the api Workers have no `global_fetch_strictly_public`). It reached `www.liveworkspace.app`'s
own Worker instead, which has no `/api/media` and answered 404, so every media call an agent made through the one MCP
read as "no such picture": `POST /api/images/grants` left every id out and `change_cards` refused pictures the CLI
had uploaded for the same plan (liveplanner Work Tracker 1718), and its uploads failed the same way. The editor and the
CLI reach the api through the app's own domain (another zone), so theirs always reached the service.

An app without a key can't use the service, and the sweep doesn't wait for it. The same key lets the service ask
the app's export door for a drawing: every app's previews (Explorer thumbnails, live images, share cards) live here
too, under `previews/` in the same bucket ([previews.md](previews.md)), so no app keeps a bucket of pictures.

## Telemetry

The service counts its own failures, like every api Worker (Work Tracker 2011; before it, a media outage showed only
second-hand in the apps that called it: liveplanner's 16 picture-read crashes of 2026-12-20, Work Tracker 2010). It
runs inside the shared request guard (`guardRequest`, [architecture.md](../002-architecture/architecture.md#when-a-request-fails)):

- **A crash.** A request that throws anything but a storage outage is `Error·Api·Internal.<Method>.Media.<route words>`
  (`Internal.Get.Media.App.Images.Bytes`), the route by its words only, never an id. An R2 read or write that throws is
  one of these.
- **A storage outage.** A D1 failure (or a Durable Object's) the guard answers `503 storage_unavailable` is
  `Error·Api·Unavailable.<Method>.Media.<route words>`.
- **Whose.** Each is counted under the app that called it, the `X-Media-App` its own Worker sent, so the dashboard that
  shows the picture failing shows the service behind it. A request that names no app (a preview, a walkthrough's public
  link, a tour or a model, the daily run) is logged and not counted.
- **Bounded.** An isolate sends at most 10 of one app's one type a minute, and over the `TELEMETRY` binding like every
  Worker; a missing key or an unreachable service drops the event and never changes the answer. During an outage the
  count therefore shows that it happened and where, not how many requests it refused.

The dashboards chart them with the apps' own: Server Crashes and Failed Requests (Exceptions tab), the route words
telling the media service's from the app's own.

## Running it locally

```sh
cd liveworkspace/apps/media
corepack pnpm dev                     # the API, http://localhost:8792/api/media
```

Its `dev` script makes `.dev.vars` from `.dev.vars.example` when there is none (never over one) and applies the
local migrations before it starts ([sign-in.md](../003-accounts/sign-in.md#local-clients)).

`corepack pnpm dev:workspace` from the repo root runs it with the other liveworkspace APIs, and
`corepack pnpm dev:media` runs it alone. Each app's `apps/api/.dev.vars.example` already sets
`MEDIA_URL=http://localhost:8792/api/media` and `MEDIA_KEY=dev-<app>-media-key` (the value in the media Worker's
`MEDIA_KEY_<APP>`), so a fresh checkout uploads images with no manual step; a `.dev.vars` made before these lines
existed needs them added by hand.

## Deploys

CI's deploy ships it ([docs/ci.md](../../../../docs/ci.md#deploys) at the repository root): staging on every push to `main`, production through the manual gate, both on the liveworkspace Cloudflare account. The Worker is in the first tier, so its D1 migrations apply before its code. Production
`liveworkspace-media` and staging `liveworkspace-media-staging` each have their own D1 database
(`liveworkspace-media`, `liveworkspace-media-staging`) and R2 bucket of the same name, both in `wrangler.toml`.
Each app's key, `MEDIA_KEY_<APP>`, is generated once per environment with the same value as that app's api Worker's
`MEDIA_KEY`, by `corepack pnpm keys install` or a deploy's top-up (liveworkspace/docs/specs/001-platform-scope/service-keys.md); secrets survive every deploy.
`INDEX_KEY_MEDIA` is set the same way, once per environment, with the same value as the index Worker's
`INDEX_KEY_MEDIA`: the index says files moved with it, and the service asks the index with it
([Pictures follow their file](#pictures-follow-their-file)). Unset, pictures stay where they are.

# Google Drive sync

A space can keep a copy of its work, from every app, in one Google Drive folder. An admin of the space sets it up with
their own Google account, once for everyone in it. Each item becomes a file in a folder tree that matches the space's
folders, and the copy goes one way, from liveworkspace to Drive. It runs on liveworkspace's servers, so it keeps up
whether or not a tab is open, and every app gets it without a line of sync code of its own.

```
packages/drive               @liveworkspace/drive: wire shapes, constants, the file formats, the Drive REST and OAuth
                             clients, the planners, and the browser client the UI uses; `./fake-google`, an in-memory
                             Google (OAuth + Drive) for tests only
liveworkspace/apps/drive     the service Worker (@liveworkspace/drive-service) and its per-space Durable Object
```

The sync is a **copy**, never an item's home. The apps and the index stay the source of truth, so realtime
collaboration, sharing and the Explorer are untouched by it. It replaced livediagram's own browser-run mirror,
which is gone ([Coming from livediagram's mirror](#coming-from-livediagrams-mirror)); this page is the whole spec.

## Who and what

There is **one kind of sync, a space's** (Thomas, 2026-12-30: "there will be no sort of individual Google sync anymore.
An admin for a space can set up a sync."). A person's own space is a space like any other here: its first admin is the person it was made for, and so is
anyone they make one.

- **One connection per space, never one per person** (Thomas, 2026-12-18). A space has at most one: one `DriveMirror`
  object per space holding one connection row, keyed `team:<spaceId>` (the one made for a person is `my_<accountId>`, converted or not,
  [accounts.md](../003-accounts/accounts.md) "Sharing My Work"). A second connect by another admin is refused
  (`409 team_already_connected`), checked twice: when the consent `state` is asked for, so the second admin never
  leaves for Google, and again in the space's object when the code comes back. The object claims the connection for one
  admin before it awaits Google (a claim in its memory, held for the connect's length, at most `DRIVE_STATE_TTL_MS`),
  and a connection row, once written, is the claim.
- **Admins set it up.** The space's admins, and its organisation's admins acting as its admins, connect it, pause it,
  resume it, rename its folder and disconnect it, whoever connected it. Who runs the space is accounts' answer now,
  asked through the index (`GET /app/teams/:id/drive?person=`), never a token's claim, which can be 15 minutes old. My
  Work's owner always runs it, shared or not.
- **Everyone in the space can see it.** A member sees that a sync is on, whose Google Drive it copies to, and whether
  it is paused; never the folder's address, and no control (`403 not_team_admin` for anything but the read). Someone
  outside the space is refused the read too. A guest, an API token or no token is `401 unauthorised`, as everywhere in
  the service. When accounts can't say, the route answers `503 team_unavailable` and changes nothing.
- **What it copies:** every live item of the space, in every app, and its whole folder tree. The space's Trash is
  mirrored as Drive's bin. Nothing outside the space: items shared with its people by a link, their other spaces, what is
  [archived](../004-index/blueprints/archive.md), and anything only in a browser (Offline) stay out.
- **It stops when the person who connected it leaves** ([When it stops](#when-it-stops)).
- **A held app is mirrored too.** An app registered before its launch
  ([Integrating an app](../002-architecture/integrating-an-app.md#registered-before-launch)) is one of the mirrored
  apps from the start: its items are written and its file opens like any other app's, and nothing liveworkspace.app
  shows names it until it launches.
- **Pro only** ([Pro](#pro)). A deployment without a Google client (below) has no sync at all: absent, not broken.

## Principles

1. **The server does the work.** A Durable Object per connected space writes files. Nothing runs in the browser but the
   space's card and the Explorer's marks.
2. **It reacts to change, it doesn't poll blindly.** liveworkspace's index tells the service when a connected space's
   item or folder changes. A slow fallback check covers a missed signal.
3. **One way.** liveworkspace writes to Drive; nothing done in Drive reaches liveworkspace ([One way](#one-way)).
4. **Narrow access.** It asks only for `drive.file` (files it created, or the person opened with it) and
   `drive.install` ("Open with"). It never sees the rest of the person's Drive.
5. **Apps keep thin doors.** An app answers two calls about its own items, export the file and import a file, and
   nothing else.
6. **Never into the Drive of someone who has left.** The sync stops before their access ends.

## Google

One Google Cloud project, `liveworkspace`, published (In production) as an External app, with one web OAuth client
for every environment: `75973480147-lpppg0shfk6tju1qn0mrg1o62a16siin.apps.googleusercontent.com`. Its secret is
GOOGLE_CLIENT_SECRET on the drive and accounts Workers (both environments) and in their `.dev.vars`; the client id
is a var on drive (wrangler.toml) and a secret on accounts. What the operator sets:

| Setting             | Value                                                                                          |
| ------------------- | ---------------------------------------------------------------------------------------------- |
| Branding            | name liveworkspace; home, privacy and terms on liveworkspace's origin; contact support@…       |
| Scopes              | `openid`, `email`, `profile` (sign-in); `drive.file`, `drive.install` (the mirror)             |
| JavaScript origins  | liveworkspace's origin in each environment, `liveworkspace.app` and `www.`, and localhost:3000 |
| Redirect URIs       | `<liveworkspace origin>/drive/connected` and `<origin>/api/auth/callback/google` for each      |
|                     | origin, plus each app's `/api/workspace/auth/callback/google` (sign-in on the app's address)   |
| Drive UI Open URL   | `<liveworkspace origin>/drive/open` (production's)                                             |
| Drive UI MIME types | the five in [The file](#the-file), each with its extension                                     |

The origins are `https://www.liveworkspace.app`, `https://liveworkspace.app` (for the move to www.) and `https://staging.liveworkspace.app`, and each app's own domain.

## The file

| App           | Extension        | MIME type                            | Contents (each app's envelope)                    |
| ------------- | ---------------- | ------------------------------------ | ------------------------------------------------- |
| livediagram   | `.livediagram`   | `application/vnd.livediagram+json`   | `livediagram.document` (`document-envelope.ts`)   |
| liveplanner   | `.liveplanner`   | `application/vnd.liveplanner+json`   | `liveplanner.project` (`project-envelope.ts`)     |
| livedocuments | `.livedocuments` | `application/vnd.livedocuments+json` | `livedocuments.document` (`document-envelope.ts`) |
| livedesign    | `.livedesign`    | `application/vnd.livedesign+json`    | `livedesign.design` (`design-envelope.ts`)        |
| livehuddle    | `.livehuddle`    | `application/vnd.livehuddle+json`    | `livehuddle.document` (`document-envelope.ts`)    |
| liveknowledge | `.liveknowledge` | `application/vnd.liveknowledge+json` | `liveknowledge.document` (`document-envelope.ts`) |
| livesites     | `.livesites`     | `application/vnd.livesites+json`     | `livesites.design` (`design-envelope.ts`)         |
| livemanage    | `.livemanage`    | `application/vnd.livemanage+json`    | `livemanage.person` (`@livemanage/people`)        |

### An uploaded file

A file in the Explorer ([files.md](../006-media/files.md)) is itself in Drive: the same bytes, its own name and its own type,
with the same `appProperties` (`lwApp` is `liveworkspace`). Its bytes come from the media service, which asks the index, with
this service's key and the space, whether the sync may read each; they go to Google in a stream, never held here. They never
change, so they are sent once: a rename or a move writes only that, and a file whose contents were changed in Drive gets its
own back. Drive draws its thumbnail. Opening one with liveworkspace from Drive is `not_ours`: no app opens it.

### An app's item

- **Name:** the item's name plus its extension. A name Drive would alter is stored as Drive holds it, and the next
  inbound rename is compared against that stored form.
- **Contents:** the app's whole-item envelope, `{ kind, schemaVersion, exportedAt, <item> }`, exactly what its CLI
  exports. Images stay references to the media service; the file embeds no image bytes. A livedesign photo or 3D
  model page's files stay in its store too: an import takes them from the design the file came from, while the person
  may still open it ([Photo store](../../../../livedesign/docs/specs/031-photo/photo-store.md)).
- **Thumbnail:** a PNG of the item's preview (its first tab), 440 px on the long side, drawn by the service from the
  app's `svg` export with `@liveworkspace/render-png`, sent as `contentHints.thumbnail`. An item with nothing to
  draw has none.
- **`appProperties`:** `lwItemId`, `lwApp`, `lwOrigin` (the liveworkspace origin of the environment) and
  `lwTeam` (the space's id) on a file; `lwFolderId`, `lwOrigin` and `lwTeam` on a folder; `lwTeamRoot` (the space's id)
  and `lwOrigin` on the space's folder. A file maps back to its item after any rename or move, a sync adopts only its
  own space's files, and a file from another environment is recognised as foreign. So is a folder the person doesn't
  own (`ownedByMe` false): tags are only app properties, which anyone holding a token for this client can set on a file
  of their own and share. Rows already recorded keep their file whoever owns it. A My Work sync set up before syncs
  belonged to spaces has files with no `lwTeam` and a folder tagged `lwRoot` instead
  ([Moving a My Work sync](#moving-a-my-work-sync)).

## Folders

- **The space's folder** is the root of its work: items without a folder sit directly in it. Connect asks for its name
  (it starts as "<space> (liveworkspace)", at most 100 characters), and the service makes it in the connecting admin's
  My Drive when the first pass runs. Under `drive.file` the service can see only folders it made, and Google's Picker,
  the one way to choose an existing folder, can't load under the site's CSP; so "picking" a place is moving the folder:
  it may be moved anywhere in that Drive and is tracked by id.
- **Reconnecting finds it again:** a connect that has no folder yet first looks for one tagged for this space and this
  origin that the admin owns, and adopts the files in it, so a reconnect never makes a second copy.
- **Rename Folder** on the space's card renames the folder in Drive at once (`PATCH /api/drive/team-connection`
  `{ teamId, folderName }`), and the audit log records it.
- **The folder deleted or binned in Drive** never touches the space's work: each pass first reads the folder (one
  call); gone or in the bin, the rows are forgotten and a fresh folder with the same name is made. Disconnect is how an
  admin stops the sync.
- Every folder in the space's tree is a Drive folder at the same place. The tree is the index's, shared by every
  app, so a folder holding a Plan and a Canvas holds both files.

## Outbound: liveworkspace to Drive

| In liveworkspace                 | In Drive                                                                                   |
| -------------------------------- | ------------------------------------------------------------------------------------------ |
| Item created                     | File created in its folder                                                                 |
| Item edited                      | File contents and thumbnail rewritten, at the [cadence](#cadence)                          |
| Item renamed                     | File renamed                                                                               |
| Item moved to another folder     | File moved                                                                                 |
| Item moved to the Trash          | File moved to Drive's bin                                                                  |
| Item restored from the Trash     | File restored from the bin (re-created if it is gone)                                      |
| Item purged                      | File stays in Drive's bin, which empties it after 30 days (see below)                      |
| Item moved to another space      | File moved to Drive's bin (it left this space; the other space's sync writes its own)      |
| Item moved in from another space | File created (or restored)                                                                 |
| Folder created / renamed / moved | Folder created / renamed / moved                                                           |
| Folder deleted                   | Its contents move to the parent (as the index does), then the empty folder goes to the bin |

The service never deletes a file outright. The index answers a purged item and one moved to another space alike (gone
from the space), so both go to Drive's bin, where a way back restores the file and Drive empties the rest after 30
days; the row is forgotten when Drive reports the file removed.

A pass creates new folders before it touches files, parents first, so a folder made and an item or folder moved into
it reach Drive in the same pass: the move is planned with the folder still to come and finds its Drive folder when
it runs.

## One way

The sync only writes to Drive: names, folders, the bin and content all go from liveworkspace to Drive, and nothing done
in Drive reaches liveworkspace. A space's items have many people and per-item roles, and acting on a Drive-side change
with the one connecting admin's authority would step around them. So Drive is kept a mirror: each pass reads Drive's
change feed (behind [the gate](#cadence)) only to see where a file now differs from what the sync wrote, and puts
liveworkspace's state back. A file renamed, moved or binned in Drive takes its name, place and state again; one whose
contents were edited is written again; one deleted for good is made again. The folder may be moved anywhere in that
Drive, but its name is the one the space's card sets: a rename in Drive is put back. These repairs come with the next
pass: the index's change signal, or the fallback check (30 minutes).

- **Our own writes are not echoes.** Each mirrored item keeps the last state the service wrote (name, parent,
  trashed, `md5Checksum`, `headRevisionId`); a change is foreign only when one of them differs.
- **Copies made in Drive** (Drive's "Make a copy") are invisible under `drive.file` (verified against real Google):
  not a file liveworkspace created, so nothing happens when one is made. The way in is [Open with](#open-with) on the
  copy, or Duplicate inside an app.

## Cadence

Named constants in `@liveworkspace/drive` (`constants.ts`):

- **Change signals.** The index tells the service after any change to a connected space's item or folder
  (created, renamed, moved, trashed, restored, purged, moved into or out of the space, or a content save, which reaches
  the index as the item's summary push). The space's sync then runs a pass `DRIVE_PASS_DEBOUNCE_MS` (30 s) after
  the last signal, so a burst of edits is one pass.
- **Writes.** An item's content is rewritten at most once every `DRIVE_ITEM_MIN_WRITE_INTERVAL_MS` (5 min); a later
  edit inside the window is written when it ends. Renames, moves and the bin are not throttled.
- **Fallback.** A pass runs at least every `DRIVE_FALLBACK_CHECK_MS` (30 min), so a missed signal is caught and a
  change made in Drive is put back. Opening the space's card runs a pass unless one finished in the last 30 s.
- **The picture.** Each pass needs the space's work as the index has it: their live items, their folders and their
  Trash. The object keeps the last picture it read, and most passes read only what changed since: the live items whose
  `updatedAt` is at or after the last read less `DRIVE_PICTURE_SLACK_MS` (5 min, for a summary push that arrives a
  little late), every folder, and the whole Trash. An item now in the Trash leaves the live list; one that left the
  Trash is read on its own (restored, it is live again; else it is gone). A move leaves an item's `updatedAt` alone,
  so the change signal names the items it moved (between folders, into or out of the space, or into Archived) or
  deleted for good straight from the live list, and the object keeps those ids (`drive_picture_rechecks`) until a
  read takes them in: each is read on its own too (live and the space's, it takes its new place; else it leaves the
  picture). Up to `DRIVE_PICTURE_RECHECKS_MAX` (10) items are read on their own in one pass, those out of the Trash
  and those named together. The whole picture is read instead when there is none kept, on Check now, for a fresh
  root, after the mirror itself changed anything in the index, when a signal says to (a guest's work merged into
  the account, which moves every item at once), when more than ten items are to be read on their own, when a folder
  an item was in is gone (deleting a folder moves its items up without touching them), and whenever the last whole
  read is `DRIVE_PICTURE_FULL_MS` (10 min) old. So while someone edits (a pass every 30 s or so), a pass reads a page
  or two of the index rather than every page of their library, and a burst of moves is one pass: the debounce
  gathers their ids, and past ten that pass reads whole once rather than item by item. How soon each change in
  liveworkspace reaches Drive:
  - An item made, saved or renamed, moved between folders, moved into or out of the space, put in the Trash or
    restored, deleted for good (from the Trash or straight from the live list), and any folder change: the next
    pass (the debounce after the signal, about 30 s).
  - A save whose push arrives more than 5 minutes late: the next whole read, at most 10 minutes after the last.
    When the last whole read is that old already, the change's own pass is a whole read.
- **A whole read over several passes.** A whole read goes page by page, the three lists side by side, and reads at
  most `drivePicturePagesPerPass` pages in one pass: a quarter of the pass's subrequest budget (200 pages, 40,000
  rows). Each page is kept in the object's SQLite as it lands, with the lists' cursors, so a library too large for one
  pass finishes its read over several: each such pass reads the next pages and stops there, and since it moved the
  read on it counts as progress (Cadence, "No progress, no hurry"), so the next follows a second later. A half-read
  picture is never used: nothing in Drive changes for an item or folder missing from one, and a whole read has no page
  limit. Pages read over several passes are not one moment's picture, so once the last page is in, the read is
  brought up to date by a read of what changed since it began (as above): an item made, saved, renamed, trashed or
  restored meanwhile is not lost, and the index's lists page by a key that a move or a delete does not shift, so no
  item that stayed is skipped; an item moved or deleted for good meanwhile was named by its signal after the read
  began, and is read on its own. Ids signalled before a whole read began are dropped as it begins: every page it
  reads is later than they are. When that read can't be trusted (more than ten items to read on their own, or a
  folder an item was in is gone), the whole read starts again. Any write the mirror makes to the index drops a read in
  progress, so the next one starts afresh.
- **The gate.** Each pass first asks for `changes.getStartPageToken` and reads `changes.list` only when it moved.
- **Batches.** A pass writes at most `DRIVE_PASS_MAX_WRITES` (40) files and continues in the next alarm straight
  away, so a first mirror of thousands of items stays inside a Worker invocation's limits.
- **No progress, no hurry.** A pass that stops short (a batch limit or the subrequest budget) but moved nothing on (no
  row written or dropped, no file written, the page token and the root where they were) would only
  repeat the same work a second later. After `DRIVE_PASS_STALLS_MAX` (3) such passes in a row, the next one waits the
  write interval (5 minutes, longer under back-off) instead of `DRIVE_PASS_CONTINUE_MS`; any pass that makes progress
  goes back to continuing straight away. The count lives in the object's memory, so an object woken afresh starts it
  again: at worst three quick passes per interval.
- **Back-off.** On `403 userRateLimitExceeded` or `429`, the space's intervals double (up to 60 minutes), returning
  to normal after an hour without errors.

## Connecting

- **Where:** the space's page, People tab, the **Google Drive** card ([The space's card](#the-spaces-card)). A person's
  own space has the same card on its People tab, there before anyone is added to it. There is no Google Drive setting
  anywhere in Settings. The welcome's Connect step offers the same for their own space
  ([onboarding.md](../003-accounts/onboarding.md)).
- **The flow.** Connect sends the browser to `<liveworkspace>/drive/connect?return=<the page it came
from>&team=<space>&folder=<name>` (a page of liveworkspace.app's site), which asks the service for a signed `state`
  and goes to Google (authorisation code, redirect mode, `prompt=consent`, offline access). Google returns to
  `<liveworkspace>/drive/connected`, which posts the code and state to the service and sends the browser back to
  `return`. `return` must be a page of liveworkspace or of an app in this environment (`appOfOrigin`); anything else
  returns to the People tab of the person's own space on liveworkspace.app. A cancel at Google comes back the same way, calmly.
- **Any Google account, and never a sign-in.** Drive's consent asks only the sync's scopes (`drive.file`,
  `drive.install`: no `openid`, `email` or `profile`), so it reads no email address and compares none: any Google
  account connects, whatever its address. Its sealed token lives in the space's Drive object, never in the accounts
  Worker's `account` table, so that Google account never becomes a way to sign in to liveworkspace (owner,
  2026-12-13, Work Tracker 1776). Google Sign-In is the separate link that needs the same address
  ([accounts.md "Sign-in Methods"](../003-accounts/accounts.md)).
- **From the welcome,** a failure comes back too: when `return` is the welcome (`/welcome`), a connect the service
  refused goes straight back there with `?drive=failed` (a cancel with `?drive=cancelled`) instead of stopping on
  `/drive/connected`, and the Connect step says so inline.
- **State** is signed with `DRIVE_TOKEN_KEY`, binding the person, the space, the folder's name, the redirect URI, the
  return page and a 10-minute expiry, so a code can only connect the space it was asked for.
- **First copy:** the service makes the folder (or finds the one tagged for the space), the folder tree, then every item,
  oldest first, in batches, with progress on the card.
- **Reconnecting** is for the person who connected it (another admin disconnects first). The same Google account keeps
  the folder and the files; another Google account starts a fresh folder in that account's Drive, the old one left
  where it is.
- An account that sent no refresh token answers `200 { outcome: 'no_refresh_token' }`, which the return page
  explains; a code Google won't exchange, or an account Drive cannot name, answers `502 google_failed`. Neither
  stores anything.

## Pausing

Any admin may **Pause** a running sync and **Resume** it (`POST /api/drive/pause` `{ teamId, paused }`). Paused by an
admin, a pass stops before it reads a token, the picture or Drive, as on [Free](#pro): the connection, its rows and the
folder are kept, change signals are kept for later, and nothing in Drive is written, moved or deleted. No alarm runs
until it is resumed. Resumed, the first pass reads the whole picture and catches up. The audit log records both.

## When it stops

The sync writes into one person's Google Drive, so it ends with that person's place in the space.

- **They leave, are removed or close their account:** it stops at once (Thomas, 2026-12-30). Before accounts ends their
  access it tells the service (`POST /app/people/<id>/leaving`), and waits for the answer. The space's object ends the
  pass in hand (every request to Google asks first whether the sync still stands), waits for a request already on its
  way to finish, forgets the sealed token and every row, drops its alarm and whatever was queued, clears the space's
  flag, and only then answers. A connect of theirs still in flight is dropped too. So nothing is sent to their Drive
  once they are out. The files already there stay: they are theirs.
- **If the service can't confirm it,** the person is not removed and nobody's account is closed: the request answers
  `503 drive_unavailable`, saying to try again in a moment. A failure never leaves someone out of a space whose files
  still go to them.
- **Asked again, it says the same.** When a stop's answer is lost, accounts asks again for the same leaving (`leaving`, an
  id made from the place they are leaving, opaque and naming nobody), and the service names what that leaving stopped,
  so the admins still hear of it, once. Back in the space and out again, it is another leaving, and names nothing.
- **The admins are told:** an email to every other admin of the space ("Google Drive sync stopped in <space>", who had
  connected it, and that any admin can connect theirs), a `drive_stopped` row in the audit log, and the card says so
  until someone connects again.
- **Any other admin can then connect their own Drive,** with nothing to disconnect first. It starts a fresh folder in
  their Drive.
- **An organisation's admin** who connected a space they are not a member of stops the same way when they are no longer
  an admin of the organisation.
- **The gate behind it:** each pass still asks the index first whether the person is in the space. Should they be out by
  a way that told no one (the space deleted, the space taken out of its organisation), it stops there, before anything
  is read or written. Until it is [converted](../003-accounts/own-space.md#converting-the-ones-from-before), My Work's owner
  is always in it, for as long as they have an account: once it is closed they are
  out, so a sync whose stop was missed ends there too, before a pass could take the emptied space for one whose files all
  go to the bin. When accounts can't say, the pass fails and tries again.
- **Made a member, still in the space:** the sync **pauses** (`needs_reconnect`, `reason: admin_left`) at its next pass,
  since only an admin's Drive may hold it. Any admin disconnects it and connects their own, or makes them an admin
  again and they reconnect.
- **Google access revoked or expired** (`invalid_grant`): it pauses (`needs_reconnect`, `reason: revoked`). The person
  who connected it sees **Reconnect**, which keeps the folder and the files; any other admin sees who must reconnect,
  and **Disconnect**. Nothing is deleted.

What stops when a person leaves is one step in accounts (`teams/leaving.ts`), a list of things that act before their
access ends and the statements that go in the batch that ends it, so another thing that must stop with them is added
to the list ([accounts.md](../003-accounts/accounts.md) "What stops when a person leaves").

## Moving a My Work sync

My Work's sync used to be the person's own, kept under their account id, with changes going both ways. Each one becomes
its space's in place, when its object next wakes (its alarm, a change signal, or someone opening the card), before
anything else is done:

- **The same object.** My Work's sync is found by its owner's account id (`mirrorObjectName`), where it has always been,
  so no row, folder id or file id is copied anywhere. Every other space's object goes by its key.
- **The token is re-sealed.** Its sealing names its owner, so it is opened as the account's and sealed again as the
  space's, checked to open, and stored together with the new key and the row naming who connected it, in one write.
  Either all of it is there or none, so a move cut short starts again and one done twice changes nothing.
- **The same Google folder and files.** The folder is tracked by id and each file by its row, so the next pass finds
  everything in place: nothing is made, uploaded, binned or deleted for the move, and no one reconnects. A later
  reconnect by the same person finds the folder by the tag it has always had (`lwRoot`) and adopts its files, which name
  no space.
- **Its pauses come with it:** on Free it stays paused for the plan, and one that needed reconnecting still does.
- **What it had for two-way sync goes:** the push channel is closed, the token of a switch of Google account not yet
  confirmed is forgotten (not revoked: that Google account may carry another space's sync), and an item whose file had been put in a folder liveworkspace can't see goes back to its own place in the
  folder.
- **Confirmed** by one log line each, `drive: moved-to-space space=… items=… root=…`, and the space's flag in the index.
  **Undone** by the same relabelling the other way (`relabel`, `mirror/move.ts`): the account's id is in the space's, and
  nothing else was changed.

## While a deploy is under way

CI deploys this service before the index, and the index before accounts, so for some minutes each may ask an older one.

- **What an older service doesn't say is unknown, never a no.** An index from before syncs belonged to spaces names no
  `member` and knows no My Work. Its answer about a My Work, and its no about anyone, is unknown: a pass fails and is
  tried again, a route answers `503 team_unavailable`, and nothing is paused, stopped or asked to reconnect. Once the
  new index answers, the sync carries on by itself.
- **Rolling back this service alone loses no file and copies none twice.** Its new tables keep, unread, the columns the
  earlier service writes (`mirror/store-schema.ts`). They go once a rollback to it is out of the question: when a release
  after this one has been live in production for two weeks. The service is still best rolled forward, or
  rolled back with the index and accounts: the earlier one alone shows a moved My Work as not connected, and refuses the
  call accounts makes before anyone leaves.

## Pro

Google Drive sync needs Pro on the space it copies, **a person's own included** (Thomas, Work Tracker 2069; a team's since Work
Tracker 1973): `driveSync` in [subscription.md](../019-subscription/subscription.md#tiers-and-limits), paid by the space
or by its organisation. Being on Pro in one space never reaches another's.

- **The server decides, from the space's tier now.** The index answers it beside whether the admin runs the space
  (`GET /app/teams/:id/drive?person=` → `included`), from the space's entitlement on the subscription client's minute
  cache: `true` with Pro off (every space keeps the sync, as before Pro), `false` on Free, `null` while the
  subscription service can't say and nothing is remembered. No browser sends a tier, and no D1 row holds it: the
  pause below is read from the tier each time, and the space's object only notes that it paused
  (`paused_reason: plan`) so the first pass back reads the whole picture.
- **Connecting needs it.** A consent `state`, a connect and a rename of the folder (which writes to Drive) for a
  space on Free are refused `403 team_needs_pro`, before anyone leaves for Google; while the tier can't be learnt, a
  connect is `503 team_unavailable`.
- **A space that drops to Free is paused, never undone.** Each pass asks first (the same call as the admin check). On
  Free the pass stops before it reads a token, the picture or Drive: nothing more is written, and nothing in the
  folder is deleted, binned or moved. The connection, its sealed token, its rows and the folder are all kept, and the
  index's flag stays, so its change signals still arrive and are kept for later. The object keeps checking at the
  fallback interval (30 minutes), and on each signal, so it resumes by itself.
- **Back on Pro, it catches up.** The first pass that finds the tier back reads the whole picture again, so
  every change made while paused (made, saved, renamed, moved, trashed, restored, deleted for good) reaches Drive in
  that pass and the ones after it, as a first copy would. A Check now from the card does it at once.
- **While the tier can't be learnt** a running sync carries on and a paused one stays paused: an outage of the
  subscription service changes nothing.
- **What admins see.** `DriveTeamConnectionAnswer` carries `included` (both when connected and not), and a connected
  sync on Free answers `reason: 'plan'` with its status as it was. The card then shows the paused phase (below).
- **Two reasons at once:** a sync paused for its plan that is also revoked at Google or
  whose admin was made a member shows that pause instead (`needs_reconnect` wins), since an admin must act on it either way.

## Tokens

- The refresh token is sealed with AES-GCM under `DRIVE_TOKEN_KEY` (the space's key, `team:<spaceId>`, as associated
  data) and stored in the space's object. It never leaves the service, and no token is ever logged.
- The service mints access tokens for its own calls, refreshing a minute before expiry. The browser gets none.
- **Revoked or expired grant** (`invalid_grant`): the connection turns **Needs reconnecting**
  ([When it stops](#when-it-stops)). Nothing is deleted.

## The Explorer shows each item's sync

The shared Explorer (`@liveworkspace/explorer`) draws the cloud mark on every Explorer, liveworkspace.app's
included, from `GET /api/drive/marks`: a small cloud at the right of an item's Updated time
(on the same centre line as the visibility badge and the time), on cards and list rows alike, for the admins of a space
whose sync is on. **Every item Drive will mirror carries a mark from the
moment it exists** (Work Tracker 1778): each live item of such a space (not in the Trash, not Offline, not Archived)
shows a cloud whether or not the service has a row for it yet. The cloud is
drawn at a 1px stroke in the quiet metadata colour; only what sits on it takes a colour, and it is named on hover and
focus (its tooltip and its accessible name are the same words):

| State   | On the cloud                                                       | Colour | Name                                                       |
| ------- | ------------------------------------------------------------------ | ------ | ---------------------------------------------------------- |
| Waiting | a small ring, a quarter of it lit, turning slowly (2.4 s a turn)   | blue   | Waiting to sync to Google Drive                            |
| Syncing | the same ring, three quarters lit, turning smoothly (0.9 s a turn) | blue   | Syncing to Google Drive…                                   |
| Synced  | a check, which draws itself in once when a sync settles            | green  | Synced to Google Drive                                     |
| Failed  | `cloud-alert`'s exclamation                                        | red    | Couldn't sync to Google Drive. Trying again automatically. |

The motion is CSS only (one `transform` animation per mark, on the compositor), so a page of cards costs no script
per frame. Under reduced motion the ring stands still at its state's arc and the check appears without drawing.

**Which state.** The service's mark for a row it holds: **Synced** when the item's `updatedAt` last uploaded is at
least the one it last read; **Waiting** otherwise, or **Syncing** while a pass runs; **Failed** when that item's last
upload failed on its own (not a network, rate-limit or sign-in failure, which stop the pass and show on the card),
cleared by the next success. The Explorer then compares what it already holds, so no item costs a request of its own:
an item of the space with no mark yet (just made) is **Waiting** (**Syncing** while a pass runs), and so is one whose
`updatedAt` is later than the `updatedAt` its mark says was last uploaded (`uploadedAt`: saved or renamed since).
Items of a space with no sync, or one that is paused, items shared with the person by a link, the Trash and Offline
carry no cloud.

Nothing shows for someone in no space with a sync, and the marks request isn't made for them (the config answer says
whether there is one). A config answer that fails is asked again when the window next regains focus, not taken as "no
sync"; and a read that finds none any more (disconnected in another tab) clears the marks.

**When the marks are read again.** Once per Explorer mount, on window focus at most every `DRIVE_MARKS_MIN_GAP_MS`
(30 s), and only when something is on its way: while anything is waiting the Explorer reads again just after the
service's next pass is due (`nextPassAt` plus 4 s; the debounce plus 10 s when an item it has just seen change is not
yet known to the service), and every 5 s while a pass runs (backing off to 30 s if a pass seems to run for more than
5 minutes). Nothing is read while the tab is hidden, nor once everything is synced. There is no loop.

### The Explorer's sync indicator

In the Explorer's bottom bar (Work Tracker 1780; the owner, 2026-12-13: "not in the sidebar, I want a sync icon in the
footer to the left of settings"), for an admin of a space whose sync is on, one icon button sits immediately left of
**Settings**, in the same place on a phone. It is the marks' cloud at the bar's icon size, and says where those spaces'
syncs stand together, the one that needs an admin first:

| Phase     | The icon                                                              | Its name                                                            |
| --------- | --------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Synced    | the quiet cloud with its green check                                  | Synced to Google Drive (and "Last synced 2 min ago")                |
| Pending   | the cloud with the ring, a quarter lit, turning slowly (2.4 s a turn) | Waiting to sync (and the count, "3 changes")                        |
| Syncing   | the same slow ring, three quarters lit                                | Syncing… (and the count)                                            |
| Paused    | the plain cloud, nothing on it                                        | Google Drive sync is paused (and "Resume in Google Drive Settings") |
| Attention | the whole cloud red, with `cloud-alert`'s exclamation                 | the cause, below                                                    |

Attention covers a failed item ("Some changes couldn't sync"), a pass that failed (`error`, "Can't reach Google
Drive"), a pause someone must act on (the plan's, or whoever connected it no longer an admin: "Google Drive sync is paused") and
a grant Google refused ("Google Drive needs reconnecting"); colour is never the only signal, the name says
it. **Paused** is quiet: it shows only when an admin has paused every sync the person runs, which is no fault. The ring is calm in the bar at every phase (one slow turn, the arc alone telling waiting from syncing), CSS only,
and still under reduced motion. Its hover card and its accessible name say the phase and the detail
("Google Drive: Waiting to sync. 3 changes"). Nothing shows for someone who runs no space with a sync, a guest, or before the
Drive read answers; its code is its own chunk, fetched only once there is something to show, so the Explorer's
first load carries none of it.

Pressed, the icon (`aria-expanded`, `aria-haspopup="dialog"`) opens a popover above it, its right edge on the icon's
(the shared `ResponsivePopover`); on a phone, where a popover over the bar has no room, the same content rises as a
sheet from the bottom edge. Escape and a press outside close it, focus going back to the icon:

- **The heading** follows the state, in the icon's own words (its hover card's title): in Attention the cause ("Some
  changes couldn't sync", "Can't reach Google Drive", "Google Drive needs reconnecting"); else "Waiting for Google
  Drive" while anything is pending, and "Google Drive" when nothing is.
- **Why a space isn't syncing**: one line under the heading names the space and what would put it right: "Nothing in Design
  is syncing until Google Drive is reconnected.", "…until it's on Pro. Nothing in Drive is deleted.", "…: whoever connected
  it is no longer an admin." or "…until an admin resumes it." Sync Now is off only when no space of theirs can sync, and
  then names that line as its description.
- **When**: "Syncing now", "Next sync in about 20 sec" (from `nextPassAt`) or "Last synced 2 min ago".
- **What's pending**: each item, with its app's logo and its own name, and what changed: **New**, **Saved**,
  **Renamed**, **Moved**, **In the Trash** (to be binned in Drive) or **Couldn't sync** (failed items first). At most 50
  are listed, then "and n more". Nothing pending says "Everything is synced." (in Attention, the detail: "Trying again automatically").
- **Sync Now**, the service's Check now for each of those spaces (`POST /api/drive/check`, at most every 30 s), which
  then reads the marks again as a pass does; and **Google Drive Settings**, which opens the card of the space that needs
  an admin, else of the space on screen, else of the first.

It reads the same state as the marks (`GET /api/drive/marks` answers the service's pending list and the pass's timing),
joined with the items the Explorer has just seen change; it asks nothing of its own and nothing per item. The
Explorer draws the bar through its host's `footer` (as it draws the header through `header`), handing it the icon, so
the icon reads the Explorer's one Drive state; the sidebar carries nothing of Drive's.

### A space's Sync Enabled pill

While its sync is on, a space's header carries a second pill beside its plan pill (Work Tracker 1782), for **everyone in
the space**: Google Drive's own logo, unaltered (Google's brand rules), and "Sync Enabled" ("Sync Paused" while it is),
in the plan pill's shape, size and colours, light and dark. Its hover card says whose Drive it is: "Files here are copied
to Ada Lovelace's Google Drive", or "to your Google Drive". It is a button that opens the space's People tab with the
Google Drive card ringed. Not on Offline's page. It reads the Drive state the Explorer already holds, with no request of
its own.

## Open with

`<liveworkspace>/drive/open` is the Drive UI integration's Open URL for every app's files. The page asks the service
about the file (`POST /api/drive/open` `{ fileId }`). Only the person whose Google Drive it is can be answered: the
service reads the file through a sync **they** connected, in the spaces they run, never through another admin's, reads
its `appProperties` and answers one of:

- **open** the item in its app (it is in that space, and the sync records this file for it, or records none);
- **import**: a copy of a mirrored item, a file someone shared with them, or one from another environment, offered
  as **Import as a copy**, which the service does through the app's import door into the person's own space, and then opens
  the new item;
- **not ours**: not a liveworkspace file, or unreadable, with a clear error page.

A copy is told by its file id: opening it grants access to that one file, which carries the **original's** `lwItemId`,
while the sync records another file for that item. It is never opened as the original, re-tagged or adopted.

A signed-out visitor signs in first; someone with no sync of their own that reaches the file is told so, with a link to
My Work's Google Drive card.

## The wait screens

Every moment the Drive pages wait on an answer is a **wait screen** (Work Tracker 1777, "The handshake"): Connecting
(`/drive/connect`, then `/drive/connected`), Opening and Importing (`/drive/open`). Each is the page's card with a
picture across its top, a heading, one status line and a checklist of the real steps.

- **The picture** is drawn in the welcome's stage style (soft glow, glass discs, the brand's prisms from
  `@liveworkspace/brand`, light and dark): Connecting shows liveworkspace's slate prism, then Google, then Drive, joined
  by curved links; Opening and Importing show Drive, then the file travelling a dashed line, then the app's prism,
  which stays the platform's slate until the open answer names the app and then takes the app's colour. A link
  that is done is a lit beam; the one running carries flowing dashes; one not reached yet is a faint dotted line. A
  disc carries a tick once its step is done, a clock while slow, a cross when it failed. The picture is decoration
  (`aria-hidden`); the checklist says everything.
- **The checklist** names every step of the whole connect or open: a tick for each done, a spinner on the one
  running, an empty circle for each still to come. It moves only when a call answers, never on a timer, and shows
  no percentage. Within a step only an endless motion runs.
- **Connecting**, one set of steps across both pages:
  1. **Get a secure link to Google**: ends when `POST /api/drive/state` answers.
  2. **Choose your account and allow access**: runs while the browser leaves for Google; ends when
     `/drive/connected` opens with a code.
  3. **Save the connection**: ends when `POST /api/drive/connect` answers.
  4. **Back to the space** (**Back to the welcome** when the connect started there): the page leaving. Done, the
     heading reads "Google Drive is connected" and the line says the space is where the first copy begins: setting
     up the folders happens after, with its progress on the space's card.
- **Opening**: **Read the file from Google Drive** (ends when `POST /api/drive/open` answers), then **Open it in its
  app** (named once the answer says which: "Open it in liveplanner"), which is the page leaving. An answer that asks
  the person something (no sync of theirs, Import as a copy, not ours) is a message card, not a wait screen.
- **Importing**, after Import as a copy: **Read the file from Google Drive** (already done by the open answer),
  **Make a copy in <app>** (ends when `POST /api/drive/import` answers), **Open the copy** (the page leaving).
  The heading names the file ("Importing Q3 Launch Plan").
- **Slow:** a step still running after **8 seconds** (`DRIVE_SLOW_STEP_MS`) says so in the warning colour, with a
  clock glyph so colour is never the only signal, the step tagged "Taking a while", and a way back: **Back** on
  `/drive/connect`, **Back to the space** on `/drive/connected` (never Try again: a code redeems once), **Go to
  Explorer** on Opening and Importing. An import the person leaves still finishes, since the copy is made by the
  Drive object, which the page leaving doesn't stop; the slow line says the copy will be in the Explorer.
- **Failed:** the step that failed shows a cross and "Didn't work", the heading and line say why (the wordings above),
  and the buttons are the page's: Try again and Back on `/drive/connect`; Back to the space on `/drive/connected`;
  Try again and Go to Explorer on Opening; Go to Explorer on Importing. From the welcome a failed connect still goes
  straight back there.
- **Motion** is calm: the dashes flow, the running disc's ring breathes, the spinner turns. Under reduced motion all
  of it holds still and the step states alone say where it is.
- **A phone** (narrower than 640 px) draws the card as the page itself, the picture full width across its top and
  the text left-aligned, with its buttons in a bar fixed at the foot.
- **Focus and announcements:** each new heading takes focus, as the other Drive cards do; the status line is a polite
  live region, and the running step is `aria-current="step"`.
- **Light:** no data, no new requests; plain SVG and CSS on the three Drive pages, nothing loaded beyond the prism.

## Disconnecting

**Any admin may disconnect** it, whoever connected it, and then any admin may connect their own. Disconnecting forgets
the sealed token and every row, clears the space's flag in the index, and leaves the Drive folder and files in place. It
does not revoke the grant at Google: the same Google account may carry another space's sync, and a revoke ends every
grant of the client for that account. The token is gone from liveworkspace, so nothing can use it; the person can remove
liveworkspace in their Google Account's third-party access if they wish. Closing an account stops every sync the person
connected and does revoke the grant, since none of theirs is left.

## The space's card

On a space's page, People tab, a **Google Drive** card, the same on My Work. Like the tab's other cards
([one-explorer.md "The People tab's cards"](../004-index/one-explorer.md#a-teams-page)) it opens with a picture,
files on their way into a Drive folder, on a ground that says how the sync stands: Upgrade to Pro's own gradient where the
space needs Pro, slate before it is connected and while an admin has paused it, soft indigo while it runs, amber where
something needs an admin. The arrow between them breaks into a pause while nothing is being copied. The status beside the
title says the same in words (a check once synced, a spinner while it works, the warning glyph where it can't). A team's header ⋯ menu
has **Google Drive Sync** (admins), which opens People with the card ringed; My Work's header has no ⋯ menu, and its
Sync Enabled pill leads there. The card reads
`GET /api/drive/team-connection?team=<id>` when People opens; a deployment without Drive (`503 drive_not_configured`)
draws no card at all.

- **The card and the page agree, with no reload.** What the card does or learns (Pause, Resume, Rename Folder,
  Disconnect, a connection just made, a sync that stopped) has the marks, the pill and the sync icon read again at once.
  When someone in the space is removed or changes role beside it, the card reads again, and once more 5 s later for the
  pass that pauses a sync whose connector is no longer an admin.
- **Not read:** the first read failed, so whether there is a sync isn't known. "Couldn't read this space's Google Drive
  sync just now." with **Try Again**, the status "Offline". No folder field and no Connect, which could start a second
  sync.

- **Checking:** while the first read is out an admin's card stands at the height of what is most likely to come (the
  marks the page already has say whether the space has a sync, its plan whether it needs Pro), so little moves when the
  answer lands.
- **Not on Pro** (`included: false`, not connected): the card is still there, never a missing control. The outline Pro
  badge stands where the status would, and it reads "Copy this space's files and folders into one Google Drive
  folder." with **Upgrade to Pro**, which opens the upgrade
  dialog with this space chosen (the pricing page where no dialog is mounted). No folder field and no
  Connect: the connect flow is never offered.
- **Not connected:** "Copy this space's files and folders into one Google Drive folder. One admin connects it for
  everyone; nobody else needs Google." A **Folder name** field (prefilled "<space> (liveworkspace)") and
  **Connect Google Drive**. Pressing it goes to `/drive/connect?return=<this page>&team=<id>&folder=<name>`, the
  [wait screens](#the-wait-screens).
- **Connecting:** back from Google (`?drive=connected`), "Connecting…" until the connection shows, read every 5 s
  while the card is open (`DRIVE_ROW_REFRESH_MS`); a cancel at Google says "Connection cancelled. Connect whenever
  you're ready." calmly. A connect refused because another admin got there first says "Another admin connected
  Google Drive first." over their connection.
- **Already set up** (what any admin sees, the connecting one included): "Connected by <name>, in <folder>" ("by you"
  for them), the folder's name a link to it in Google Drive (new tab), and the sync status (Not synced yet, Syncing…, Copying 3 of 12…, Last synced 2 min ago), then **Pause**, **Rename Folder** and the neutral
  **Disconnect**. Disconnect asks first: "Disconnect Google Drive for <space>?", "Its work stops syncing. The
  folder and files already in Google Drive stay where they are, and any admin can connect again.", **Disconnect** /
  **Cancel**.
- **Error:** a pass that failed reads "Can't reach Google Drive. Trying again automatically." with the warning glyph,
  the connection kept.
- **Paused by an admin** (`reason: 'admin'`): the status "Paused", "Syncing is paused. The folder and files already in
  Google Drive stay, and syncing picks up where it left off.", with **Resume** and **Disconnect**.
- **Paused, needing someone,** every admin sees why, with the warning glyph: "Syncing is paused. <name> is no longer an
  admin of this space. Disconnect, then connect your own Google Drive to carry on." or "Syncing is paused. Google Drive
  needs reconnecting by <name>. Files already in Drive stay.", with **Reconnect** for the person who connected it
  (revoked) and **Disconnect** for every admin.
- **Stopped** (`stopped` on a connection that is not there): the not-connected card, and above its field "Google Drive
  sync stopped because the person who connected it left this space (closed their account). Their copy stays in their
  Google Drive. Connect yours to carry on." It goes when someone connects, or disconnects after.
- **Paused for the plan** (`reason: 'plan'`): the status "Paused", Upgrade to Pro's ground, and "Syncing
  is paused because this space is on Free. The folder and files already in Google Drive stay, and
  syncing picks up where it left off once it has Pro." with **Upgrade to Pro** and **Disconnect**. Rename
  Folder waits for the upgrade.
- **Nothing moves within a phase:** the card reserves its status line per phase (not connected, connected, paused). A
  problem reads between who connected it and the buttons that answer it. Light and dark, 44 px touch targets, the one
  filled button the card's width.
- **A member's card:** nothing while there is no sync. On, "Files in this space are copied to <name>'s Google Drive." ("to
  your Google Drive" for the person who connected it and is a member now), with the status On or Paused, and no
  control, folder name or link.
- **Before the first person is added to My Work,** Share My Work? ([accounts.md](../003-accounts/accounts.md) "Sharing My
  Work") says when a sync is on: "Google Drive sync is on: everything in My Work, what they add included, is copied to
  your Google Drive." (or to the name of whoever connected it).

### Audit

The space's audit log ([team-audit-log.md](../004-index/team-audit-log.md)) records, in the batch that changes the
space's flag: `drive_connected` (the folder's name), `drive_disconnected` (who, and the folder's name) and
`drive_stopped` (the folder's name, and whether the person left, was removed or closed their account); and
`drive_folder_changed` (from and to), `drive_paused` and `drive_resumed`. A pause that is no person's act is not logged,
nor is the move of a My Work sync.

## The UI

What the browser draws, beyond what the sections above pin (`@liveworkspace/explorer` `drive/` and
`teams/page/TeamDriveCard.tsx`, the site's `app/drive/*`; the browser client is `@liveworkspace/drive/client`).

- **One client.** `createDriveClient({ getToken })` calls this origin's `/api/drive` with the person's account token, and
  answers every call as a result, never a throw. A host makes one only for an account: a guest's page asks nothing.
- **The way back.** `/drive/connect` keeps the return page in the tab's `sessionStorage` against the state it was issued,
  so a cancel at Google (state, no code) still returns there. `/drive/connected` sends the browser back with
  `drive=connected` or `drive=cancelled` added; the card reads it once and takes it out of the address.
  `/drive/connect` refuses a return page that isn't liveworkspace's or an app's in this environment, or is one of the
  connect pages, and an address that names no space, which it sends to My Work's card.
- **The Explorer's marks** come from the service's answer joined with the items the Explorer already holds, so an
  item made since the last read shows Waiting at once ([above](#the-explorer-shows-each-items-sync)). Config first;
  marks only when a space of theirs has a sync; read once
  per Explorer mount, on window focus at most every 30 s (`DRIVE_MARKS_MIN_GAP_MS`), and once after each pass that is
  due while anything waits; no polling. One state (`DriveSyncProvider`) feeds the marks, the bottom bar's sync icon and
  every space's pill. The notice ("Google Drive sync is paused.", **Reconnect**), for the person whose Google refused,
  is a warning in the toast stack, bottom centre ([Toasts](../016-notifications/toasts.md) "One place for everything
  that pops up"), opens that space's card, and closes for the tab's session.

## The service

`liveworkspace/apps/drive` (`liveworkspace-drive`, `-staging`), on liveworkspace.app's `/api/drive` route, and on each app's
own address through its router's workspace proxy (`/api/drive`, cookies dropped). The browser authenticates with an
account access token, verified offline against accounts' keys (issuer `<accounts>/api/auth`, any app API audience),
exactly as the index does, the keys fetched through its `ACCOUNTS` service binding with the public route as fallback
([index-service.md](../004-index/index-service.md#who-calls-it)).

| Route                                                      | For                                                                                                                                 |
| ---------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/drive/config`                                    | `{ enabled, connected }`, cheap: whether a space of theirs has a sync                                                               |
| `GET /api/drive/team-connection?team=<id>`                 | the space's connection: `DriveTeamConnectionAnswer` (admins), or a member's view of it                                              |
| `PATCH /api/drive/team-connection`                         | `{ teamId, folderName }`: rename the folder (admins)                                                                                |
| `DELETE /api/drive/team-connection?team=<id>`              | disconnect (admins, whoever connected it)                                                                                           |
| `POST /api/drive/pause` `{ teamId, paused }`               | pause or resume (admins)                                                                                                            |
| `POST /api/drive/state` `{ returnTo, teamId, folderName }` | a consent `state` for the space (admins; `409 team_already_connected`, `403 team_needs_pro`)                                        |
| `POST /api/drive/connect`                                  | `{ code, state }`: exchange and store, in the space the state names                                                                 |
| `POST /api/drive/check` `{ teamId }`                       | a pass now for the space (admins), at most every 30 s                                                                               |
| `GET /api/drive/marks`                                     | each of their spaces with a sync, whose Drive it is, and for those they run each item's mark, what is pending and the pass's timing |
| `POST /api/drive/open`                                     | `{ fileId }`: what Open with should do                                                                                              |
| `POST /api/drive/import`                                   | `{ fileId }`: import a copy, answering the new item's address                                                                       |
| `POST /app/changes`                                        | the index's change signal (`DRIVE_KEY_INDEX`)                                                                                       |
| `POST /app/people/<id>/leaving`                            | accounts, before a person leaves spaces: `{ spaces, reason, actorId, leaving? }` (`DRIVE_KEY_ACCOUNTS`)                             |

`DriveTeamConnectionAnswer` is `{ connected: false, included, stopped? }` or `{ connected: true, included, status, reason,
connectedBy: { id, name, you }, rootFolderName, rootFolderUrl, connectedAt, lastSyncedAt, syncing, progress, items }`,
`included` being whether the space's tier has the sync ([Pro](#pro)), `reason` `admin_left`, `revoked`, `plan`, `admin` or
null, and `stopped` why the last one ended (`left` or `closed`). A member's view is `{ view: 'member', connected: false }`
or `{ view: 'member', connected: true, paused, connectedBy: { name, you } }`.

**State.** One SQLite Durable Object per connected space (`DriveMirror`, by `mirrorObjectName(key)`), holding
`drive_connection` (one row: sealed refresh token, folder id, page token, status, Google account id, back-off),
`drive_items` (`kind` `item` | `folder`, `app` for an item, the liveworkspace id, the Drive file id, the last written name /
parent / trashed / md5 / head revision, the `updatedAt` last uploaded, the liveworkspace name it mirrors), `drive_team`
(one row: the space, who connected it and their name then, the folder's chosen name, why it paused) and `drive_stopped`
(one row, while there is no connection: why the last one ended, the folder's name, and which leaving stopped it by its
opaque id, never who). Its alarm runs passes. A D1-free
service: the index's `drive_teams` flag (below) is the only record outside it.

**As built** (where the service settles what the above leaves open):

- A guest, an API token or no token answers `401 unauthorised` (the wire's code). `config` answers a guest
  `connected: false`.
- `config` and `marks` take the person's spaces from their access token's `teams` claim (and their own My Work, until
  the claim names their own space), and ask
  the index in one read which have a sync, so a page view wakes no object of a space without one. `marks` reads at most
  `DRIVE_MARKS_SPACES_MAX` (20) of them.
- The token can be 15 minutes old, so `marks` asks the index, for each of those spaces it calls the person an admin of
  (never their own My Work until it is converted, when another admin can change their role in it), whether they still are, before any object is woken: a member now reads what a member does,
  someone out of the space nothing, and while it can't be learnt the answer is `503 team_unavailable`.
- A failed flag write on connect is logged, and the next pass sets it again.
- Check now sets the next pass to write every changed item regardless of the per-item interval.
- An import lands in the person's own space, at its top level (`folderId: null`). An import door that refuses the envelope answers
  `400 invalid_request`, and one that finds it too big `413 file_too_large`. Any other door failure answers
  `502 google_failed`.
- An import downloads at most 32 MiB (`DRIVE_IMPORT_MAX_BYTES`, the apps' import door's own cap, index-app
  `IMPORT_MAX_BYTES`): a larger file is `413 file_too_large`, refused by its declared length or, without one, as soon
  as the bytes read pass the cap, so the service never holds more than that. /drive/open says the file is bigger than
  32 MB, the most an import can take.
- Open and import answer `502 google_failed` for any failure they have no named answer for: Google erroring once the
  client stops retrying, Google's token endpoint down, the index erroring, or a door timing out. Never a bare 500.
  A space's own object out of reach is no upstream's failure: any route answers it `503 storage_unavailable`
  ([When a request fails](../002-architecture/architecture.md#when-a-request-fails)).
- Marks cover the mirrored rows, failed writes, and the items of the kept picture that have no row yet (Waiting or
  Syncing). Each item's mark carries `uploadedAt`, the `updatedAt` its contents were last written from. The answer
  also carries the pass: `syncing`, `nextPassAt` (the object's alarm), `lastSyncedAt`, and `pending`, what the next
  pass will write as the kept picture and the rows say (`new`, `saved`, `renamed`, `moved`, `trashed`; at most 50,
  with `pendingTotal`). Answered from the object's own SQLite: no call to Google or the index.
- The Durable Object's RPC for consent is `connectGoogle` (`connect` is the runtime's own name).
- Locally the service runs on port 3011 (`corepack pnpm dev:drive`). The site's dev server and each router's
  `DRIVE_ORIGIN` forward `/api/drive` there.

## Contracts

### The index

The service reaches the index through its `INDEX` service binding, and the uploaded files' bytes
([An uploaded file](#an-uploaded-file)) through its `MEDIA` one. To sync files with no binding, as on a
machine of your own, set `MEDIA_URL` to the media service's address (`http://localhost:8792` locally).

- **The space's flag.** `PUT /app/teams/:id/drive` `{ actorId, folderName }`, `PATCH` the same with `from` (a rename) or
  `paused`, and `DELETE` the same with `stopped` when it stopped by itself, with the service's key: the `drive_teams` row
  set or cleared and the audit row written in one batch (`204`). `PUT` with `quiet: true` sets the row with no audit row (a
  moved sync, or a flag a pass finds missing). `GET /app/teams/:id/drive?person=<id>` answers
  `{ mirrored, admin, member, included }`, `admin` and `member` being whether that person runs the space and is in it now
  (accounts' answer), or null when accounts can't say (a My Work's owner does and is while their account is there, and is
  neither once it is closed), and `included` whether the space's tier has the sync ([Pro](#pro)).
  `GET /app/drive/spaces?ids=<ids>` answers `{ mirrored: [ids] }`, those of at most 100 that have the flag.
- **Acting for the space.** With `Authorization: Bearer <INDEX_KEY_DRIVE>`, `X-Index-App: drive`, `X-Index-Person: <who
connected it>` and `X-Index-Drive-Team: <space>`, the index lets the service read that space's items, folders and Trash
  (`GET` only: any other method answers `404`), every list narrowed to the space's scope and an item of anywhere else
  answering `404`. Without the space it is refused. The service checks the person is still an admin before each pass, so
  the index trusts the key.
- **The change signal.** After any request that changed a flagged space's item or folder (made, saved, renamed, moved,
  archived, trashed, restored, copied, purged, moved into or out of the space), the index calls its `DRIVE` service
  binding, after the response (`waitUntil`): one `POST /app/changes` `{ teamId, at, itemIds?, full? }` per space per
  request, with `Authorization: Bearer <DRIVE_KEY_INDEX>`. One primary-key read of `drive_teams` picks out the flagged
  ones. A pass reads what changed (Cadence, "The picture"), which a change that
  leaves `updatedAt` alone can't show, so `itemIds` names the items the request moved (between folders, into or
  out of the space, into Archived) or deleted for good while live, and `full: true` (with no ids) asks for a whole
  read instead: a guest's work merged into the account, or more than 100 ids (the index's `DRIVE_SIGNAL_ITEMS_MAX`). The
  service keeps at most `DRIVE_PICTURE_RECHECKS_MAX + 1` ids; one more than ten is a whole read anyway. Ids that
  aren't the service's id shape are ignored. A failed call is logged (`index: drive-signal failed`) and dropped:
  the fallback check catches up. Without the binding nothing is sent.

### The apps

Each app's internal door (`@liveworkspace/index-app` `handleInternalItems`), at
`<APP_ORIGIN_<APP>>/api/internal/items/…`, accepts `Authorization: Bearer <DRIVE_KEY>` (the app's `DRIVE_KEY`
secret, the service's `DRIVE_KEY_<APP>`) on exactly these two routes, alongside the keys each already takes:

- **Export the file.** `GET /:id/export?format=file`, `If-None-Match` optional. The handler's `export(itemId, query)`
  gets `format: 'file'` and answers `{ status: 'ok', body, contentType, version }` with `body` the app's whole-item
  envelope as JSON text, `contentType` the app's MIME type ([The file](#the-file)), and `version` the content's last
  save (epoch ms). The envelope's `exportedAt` is that version, so unchanged content is byte-identical. Built in the
  item's Durable Object from the same read a copy makes (`exportCopy`). `304` when unchanged, `404` when gone.
- **Import a file.** `POST /import`, JSON `{ owner, folderId, name, file }`: `owner` an account id, `folderId` a
  folder of theirs or null, `name` the new item's name, `file` the envelope text. The handler `import(input)` makes
  a new item for `owner` from it, with fresh ids throughout (tab ids and links remapped as a copy remaps them),
  registers it in the index in `owner`'s own space, in `folderId`, and answers `201 { id }`. It refuses an
  envelope of another kind or that doesn't parse (`400 invalid_file`) and one past the app's item limits
  (`413 too_large`).

livehuddle's door is its api's `handleInternalItems` (`livehuddle/apps/api/src/routes/internal-items.ts`), as
livediagram's is: `handlers.export` answers `format: 'file'` with a Space's whole `livehuddle.document` envelope
(every tab with its tab folder, and the slide deck) from the Space's Durable Object, and `svg` with its first tab
drawn; `handlers.import` makes a new Space from a `.livehuddle` file. A Space has no file of its own beyond that
envelope, and no app folder: it sits in the person's one folder tree beside their other apps' items.

`@liveworkspace/drive` holds the five kinds, MIME types and extensions (`APP_FILE_FORMATS`), so the service and every
app name them from one place. The service makes these calls, and where an item opens, through
`@liveworkspace/app-doors` (`createAppDoors`), the one client of the apps' internal doors, which the data export
([data-export.md](../003-accounts/data-export.md#the-apps)) uses too: each caller hands it its own origins and keys.

## Limits and cost

- **Google quota:** a pass costs 5 units with nothing new, about 100 more when Drive changed, plus one write per
  changed item; far inside Drive's per-user limits at the cadence above.
- **Worker limits:** every request a pass makes (Google, the index, the apps' doors) is charged to one meter before
  it is sent, against `DRIVE_PASS_SUBREQUEST_BUDGET` (800, under the paid plan's default of 1,000 per invocation,
  with room for an uncounted token refresh). Each call to the object gets its own meter. Before each write
  the pass checks that the usual cost still fits (6) and stops cleanly if not. A charge
  past the budget ends the pass as a batch to continue in the next alarm,
  not as a failure. Within that, a pass is also bounded by `DRIVE_PASS_MAX_WRITES`. A file
  over 5 MB uses a resumable upload.
- **A very large library** (tens of thousands of items) spends much of the budget on a whole read of the index's
  picture, up to 3 lists × `DRIVE_LIST_PAGES_MAX` pages; a read of what changed costs a page of items plus the folders
  and the Trash. At 2,000 items, a whole read is 12 index requests and about 2,000 rows, a read of what changed 3 and
  the rows that changed, plus one request for each item moved or deleted for good since (at most 10: a burst of
  moves costs at most 13 index requests, and past ten moves the pass reads whole once). A whole read takes at most a quarter of a pass's budget and continues in the next pass
  (Cadence, "A whole read over several passes"), so even a library whose picture alone is many budgets' worth catches
  up: 200,000 items take five passes to read, a second apart, before the mirror goes on. A read of what changed still
  reads every folder and the whole Trash in one pass, at most `DRIVE_LIST_PAGES_MAX` (100) pages of each.
- **Thumbnails** load the 3 MB renderer on first use in an isolate, as the share card does.
- **No one connected costs nothing:** the index sends no signal and no object exists.

## Configuration

- On the service: `GOOGLE_CLIENT_ID` (var), `GOOGLE_CLIENT_SECRET`, `DRIVE_TOKEN_KEY` (base64 of
  32 random bytes), `DRIVE_KEY_<APP>` for each app, `DRIVE_KEY_INDEX`, `DRIVE_KEY_ACCOUNTS`, `INDEX_KEY_DRIVE`.
  Without the client id and secret every route but `config` answers `503 drive_not_configured` and `config` says
  `enabled: false`.
- On each app's api: `DRIVE_KEY`. On the index: `INDEX_KEY_DRIVE` and `DRIVE_KEY_INDEX`. On accounts:
  `DRIVE_KEY_ACCOUNTS`.

## Logs

Every decision point logs a fingerprinted line, `drive:` and the step (`drive: pass space=… out=5`,
`drive: stopped`, `drive: token invalid_grant`), and every route its outcome, so a failure is traceable
in `wrangler tail`. Addresses, names and tokens are never logged; ids are.

## Coming from livediagram's mirror

livediagram had its own mirror, run in the browser while a tab was open, for livediagram documents only. It was
switched off in both hosted environments before this service shipped (it ran browser-only, with no client secret,
and could tell someone who had never connected that sync was paused), and has since been removed: its code, routes,
settings row, Explorer marks and its PersonStore tables (dropped by a migration). Nothing is carried over: there are
no server rows to move, and its files (tagged `ldDocumentId`, under a root named `livediagram`) are left where they
are in the person's Drive. A person who used it connects a space here and gets a fresh folder.

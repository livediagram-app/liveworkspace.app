# Google Drive mirror

A signed-in person can keep a copy of their work, from every app, in their own Google Drive. Each item becomes a
file in a folder tree that matches their liveworkspace folders, and liveworkspace keeps the two in step: content goes
one way, from liveworkspace to Drive; names, folders and the bin go both ways. It runs on liveworkspace's servers, so
it keeps up whether or not a tab is open, and every app gets it without a line of sync code of its own.

```
packages/drive               @liveworkspace/drive: wire shapes, constants, the file formats, the Drive REST and OAuth
                             clients, the planners, and the browser client the UI uses; `./fake-google`, an in-memory
                             Google (OAuth + Drive) for tests only
liveworkspace/apps/drive     the service Worker (@liveworkspace/drive-service) and its per-person Durable Object
```

The mirror is a **copy**, never an item's home. The apps and the index stay the source of truth, so realtime
collaboration, sharing and the Explorer are untouched by it. It replaced livediagram's own browser-run mirror,
which is gone ([Coming from livediagram's mirror](#coming-from-livediagrams-mirror)); this page is the whole spec.

## Who and what

- **Signed-in people only.** A guest has no lasting identity to attach a Google account to. Every route verifies an
  account access token; a guest token is refused (`401 sign_in_required`), and so is an API token, since a token
  that could mint Google access would outlive the person's attention to it.
- **Their own work, in every app.** Everything the person owns outside a team, in livediagram, liveplanner,
  livedocuments, livedesign, livehuddle, liveknowledge and livesites: the index's personal items and the person's whole folder tree, which
  already holds items from any app. Team items, items shared with them (at any level: Editor, Participant or Viewer),
  and anything only in a browser (Offline, Offline Mode) are not mirrored. A team's work has a mirror of its own
  ([A team's mirror](#a-teams-mirror)), which a team admin sets up once for the whole team; a person's own Cloud Sync
  never mirrors a team's items, whoever connected the team's.
- **A held app is mirrored too.** An app registered before its launch
  ([Integrating an app](../002-architecture/integrating-an-app.md#registered-before-launch)) is one of the mirrored
  apps from the start: its items are written and its file opens like any other app's, and nothing liveworkspace.app
  shows names it until it launches. livehuddle was mirrored this way, and its Spaces are since its launch. livesites's Sites
  are mirrored from its launch (`DRIVE_KEY_LIVESITES`, `APP_ORIGIN_LIVESITES`), the key set by the deploy's top-up.
- **Everyone whose My Work is on Pro** ([Pro](#pro)). A deployment without a Google client (below) has no Cloud Sync section: absent, not broken.

## Principles

1. **The server does the work.** A Durable Object per connected person reads Drive's change feed, writes files and
   applies changes. Nothing runs in the browser but the settings row and the Explorer's marks.
2. **It reacts to change, it doesn't poll blindly.** liveworkspace's index tells the service when a connected
   person's item or folder changes; Google tells it when their Drive changes. A slow fallback check covers a missed
   signal.
3. **Content flows one way, structure both ways.** liveworkspace writes a file's contents; Drive never writes them
   back. Names, folders and the bin travel both ways.
4. **Narrow access.** It asks only for `drive.file` (files it created, or the person opened with it) and
   `drive.install` ("Open with"). It never sees the rest of the person's Drive.
5. **Apps keep thin doors.** An app answers two calls about its own items, export the file and import a file, and
   nothing else.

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

The origins are `https://www.liveworkspace.app`, `https://liveworkspace.app` (for the move to www.) and `https://staging.liveworkspace.app`, and each app's own domain. The Picker's origins (every app's) and its API key come with Show folder.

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

- **Name:** the item's name plus its extension. A name Drive would alter is stored as Drive holds it, and the next
  inbound rename is compared against that stored form.
- **Contents:** the app's whole-item envelope, `{ kind, schemaVersion, exportedAt, <item> }`, exactly what its CLI
  exports. Images stay references to the media service; the file embeds no image bytes. A livedesign photo or 3D
  model page's files stay in its store too: an import takes them from the design the file came from, while the person
  may still open it ([Photo store](../../../../livedesign/docs/specs/031-photo/photo-store.md)).
- **Thumbnail:** a PNG of the item's preview (its first tab), 440 px on the long side, drawn by the service from the
  app's `svg` export with `@liveworkspace/render-png`, sent as `contentHints.thumbnail`. An item with nothing to
  draw has none.
- **`appProperties`:** `lwItemId`, `lwApp`, `lwOrigin` (the liveworkspace origin of the environment) on a file;
  `lwFolderId` and `lwOrigin` on a folder; `lwRoot` on the root. A file maps back to its item after any rename or
  move, and a file from another environment is recognised as foreign. So is a file the person doesn't own
  (`ownedByMe` false): tags are only app properties, which anyone holding a token for this client can set on a file
  of their own and share, so a tagged file shared with the person and opened with liveworkspace is never taken for
  their root, one of their folders or an item's file. Rows already recorded keep their file whoever owns it.

## Folders

- **The root folder** is the root of the person's work: items without a folder sit directly in it. It is named
  `liveworkspace` in production, `liveworkspace (staging)` in staging and `liveworkspace (development)` locally,
  given only when the root is created. It may be renamed or moved anywhere in Drive; it is tracked by id, and its
  `lwRoot` lets a reconnect find it again rather than make a second one.
- **The root folder deleted or binned in Drive** never touches the person's work: nothing goes to the Trash, the
  mirror's rows are forgotten, and the next pass makes a fresh root and brings the files into it. Disconnect is how
  someone stops the mirror. Drive bins a folder's files with it and may report them first, so a pass that would trash,
  purge or remove anything of the person's first reads the root itself (one call a pass): in the bin or gone, nothing
  is taken away and the root is made again; with no answer, nothing is applied and the next pass tries again. The root
  is read the same way when Drive no longer takes the page token, and before a file is taken back out of the bin.
- Every folder in the person's tree is a Drive folder at the same place. The tree is the index's, shared by every
  app, so a folder holding a Plan and a Canvas holds both files.
- **Folders made in Drive** are invisible under `drive.file` until the person shows them to liveworkspace
  ([Folders liveworkspace can't see](#folders-liveworkspace-cant-see)).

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
| Item moved into a team           | File moved to Drive's bin (it left their own work; a team's mirror writes its own)         |
| Item moved out of a team         | File created (or restored)                                                                 |
| Folder created / renamed / moved | Folder created / renamed / moved                                                           |
| Folder deleted                   | Its contents move to the parent (as the index does), then the empty folder goes to the bin |

The service never deletes a file outright. The index answers a purged item and one moved into a team alike (gone
from the person's own work), so both go to Drive's bin, where a way back (out of the team) restores the file and
Drive empties the rest after 30 days; the row is forgotten when Drive reports the file removed.

A pass creates new folders before it touches files, parents first, so a folder made and an item or folder moved into
it reach Drive in the same pass: the move is planned with the folder still to come and finds its Drive folder when
it runs.

## Inbound: Drive to liveworkspace

The service reads `changes.list` from the stored page token and applies each change whose file it recognises (by
`lwItemId` or a recorded folder id), through the index acting as the person, so authorisation, the event log, the
Explorer and open rooms behave exactly as if the person had done it in an app:

| In Drive                                                | In liveworkspace                                                                |
| ------------------------------------------------------- | ------------------------------------------------------------------------------- |
| File copied (Drive's "Make a copy")                     | Nothing: the copy is invisible under `drive.file`                               |
| File renamed                                            | Item renamed (the extension dropped; an empty name keeps the old one)           |
| File moved to another mirrored folder, or root          | Item moved there                                                                |
| File moved to a folder it can't see, or out of the tree | Item moved to the root, with a notice                                           |
| File moved to the bin                                   | Item moved to the Trash                                                         |
| File restored from the bin                              | Item restored, into the folder its file sits in                                 |
| File permanently deleted                                | Item purged, only if it is in the Trash                                         |
| Folder renamed / moved between mirrored folders         | Folder renamed / moved                                                          |
| Folder moved to the bin                                 | Its items go to the Trash and the folder is removed; restoring it restores both |
| The root folder moved to the bin, or deleted            | Nothing: the root is made again ([Folders](#folders))                           |
| File contents edited                                    | Ignored; the file is rewritten from liveworkspace on the next pass              |

These rules carry over from livediagram's mirror:

- **Our own writes are not echoes.** Each mirrored item keeps the last state the service wrote (name, parent,
  trashed, `md5Checksum`, `headRevisionId`); a change is foreign only when one of them differs.
- **Inbound before outbound.** A pass applies Drive's changes before it writes, so a rename made in Drive is not
  overwritten by a stale name.
- **Both sides changed the same thing:** the later change wins, Drive's change `time` against the item's
  `updatedAt` (a folder's own). A change whose value liveworkspace already holds is recorded, not applied.
- **A folder deleted in liveworkspace stays deleted**, even if Drive still reports the create made for it.
- **A permanent delete only purges from the Trash.** `removed` also means "lost access", so a live item whose file
  is removed is not deleted; its file is re-created on the next write.
- **Copies made in Drive** (Drive's "Make a copy") are invisible under `drive.file` (verified against real Google):
  not a file liveworkspace created, so they never reach `changes.list` and nothing happens when one is made. The way
  in is **Open with** on the copy, or Duplicate inside an app.
- **Open with on a copy.** Opening it grants access to that one file, which carries the **original's** `lwItemId`
  and `lwOrigin`. It is recognised as a copy because the mirror records another file for that item, and it is never
  taken for the original: never opened as it, re-tagged or adopted. It offers **Import as a copy**, which makes a
  new item in the file's app from the **copy's contents**, at the top level of the person's work. The copy itself is
  left as it is, and the new item gets a file of its own on the next pass, as any new item does.
- **A copy's later changes** are ignored (`drive: inbound-foreign-copy`): an inbound change for a file carrying a
  mirrored item's id under another file id is never applied, re-tagged or adopted. Two files claiming one item after
  a reconnect are both left alone, and the next write makes a fresh file for it.

## Folders liveworkspace can't see

Under `drive.file`, a folder the person makes in Drive is invisible to liveworkspace: moving an item's file into it
shows up only as "moved to an unknown folder". The mirror handles this openly, never silently: the item moves to the
root, and a notice, "Moved to a Drive folder liveworkspace can't see.", is kept on its mirror row, so every device
shows it, in Cloud Sync and on the item's Explorer row. It clears when the item is moved again from either side, or
when the folder is adopted; until then the file stays where the person put it in Drive. A folder moved into one is
placed at the top level with the same notice. Folders made in liveworkspace always appear in Drive, so building the
tree from liveworkspace needs no adoption, and widening access to all of Drive (a restricted scope with a yearly
paid security assessment) is deliberately not the answer. **Show this folder to liveworkspace** opens the Google Picker (folder selection) in the browser with a short-lived access token from the
service (`POST /api/drive/picker-token`), and the picked folder is adopted: a matching folder is made in the index,
under its nearest mirrored ancestor, and the item moves into it.

## Cadence

Named constants in `@liveworkspace/drive` (`constants.ts`):

- **Change signals.** The index tells the service after any change to a connected person's personal item or folder
  (created, renamed, moved, trashed, restored, purged, shared into or out of a team, or a content save, which reaches
  the index as the item's summary push). The person's mirror then runs a pass `DRIVE_PASS_DEBOUNCE_MS` (30 s) after
  the last signal, so a burst of edits is one pass.
- **Writes.** An item's content is rewritten at most once every `DRIVE_ITEM_MIN_WRITE_INTERVAL_MS` (5 min); a later
  edit inside the window is written when it ends. Renames, moves and the bin are not throttled.
- **Drive's side.** The service keeps a `changes.watch` channel open for each connected person, so Google posts to
  `/api/drive/push` when their Drive changes, and a pass follows after the same debounce. A channel lasts a week and
  is renewed a day before it ends.
- **Fallback.** A pass runs at least every `DRIVE_FALLBACK_CHECK_MS` (30 min) for a person whose channel is down or
  unconfirmed, and every 6 hours otherwise, so a missed signal is caught. Opening Cloud Sync runs a pass unless one
  finished in the last 30 s.
- **The picture.** Each pass needs the person's work as the index has it: their live items, their folders and their
  Trash. The object keeps the last picture it read, and most passes read only what changed since: the live items whose
  `updatedAt` is at or after the last read less `DRIVE_PICTURE_SLACK_MS` (5 min, for a summary push that arrives a
  little late), every folder, and the whole Trash. An item now in the Trash leaves the live list; one that left the
  Trash is read on its own (restored, it is live again; else it is gone). A move leaves an item's `updatedAt` alone,
  so the change signal names the items it moved (between folders, into or out of a team, or into Archived) or
  deleted for good straight from the live list, and the object keeps those ids (`drive_picture_rechecks`) until a
  read takes them in: each is read on its own too (live and theirs, it takes its new place; else it leaves the
  picture). Up to `DRIVE_PICTURE_RECHECKS_MAX` (10) items are read on their own in one pass, those out of the Trash
  and those named together. The whole picture is read instead when there is none kept, on Check now, for a fresh
  root, after the mirror itself changed anything in the index, when a signal says to (a guest's work merged into
  the account, which moves every item at once), when more than ten items are to be read on their own, when a folder
  an item was in is gone (deleting a folder moves its items up without touching them), and whenever the last whole
  read is `DRIVE_PICTURE_FULL_MS` (10 min) old. So while someone edits (a pass every 30 s or so), a pass reads a page
  or two of the index rather than every page of their library, and a burst of moves is one pass: the debounce
  gathers their ids, and past ten that pass reads whole once rather than item by item. How soon each change in
  liveworkspace reaches Drive:
  - An item made, saved or renamed, moved between folders, moved into or out of a team, put in the Trash or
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
- **Drive's side in batches.** A pass applies at most `DRIVE_PASS_MAX_INBOUND` (200) Drive-side changes that have an
  effect (echoes and ignored changes don't count). When it stops short, the page token stays where it was and the
  next alarm, `DRIVE_PASS_CONTINUE_MS` later, reads the same changes again. The ones already applied read as echoes,
  because each recorded its row. Outbound waits until every change is in, so it never writes over one not yet read.
- **No progress, no hurry.** A pass that stops short (a batch limit or the subrequest budget) but moved nothing on (no
  row written or dropped, no change applied, no file written, the page token and the root where they were) would only
  repeat the same work a second later. After `DRIVE_PASS_STALLS_MAX` (3) such passes in a row, the next one waits the
  write interval (5 minutes, longer under back-off) instead of `DRIVE_PASS_CONTINUE_MS`; any pass that makes progress
  goes back to continuing straight away. The count lives in the object's memory, so an object woken afresh starts it
  again: at worst three quick passes per interval.
- **Back-off.** On `403 userRateLimitExceeded` or `429`, the person's intervals double (up to 60 minutes), returning
  to normal after an hour without errors.

## Connecting

- **Where:** Settings > Account > **Cloud Sync**, in every app and on liveworkspace.app, from the shared settings
  (`@liveworkspace/settings-ui`). It is a catalogue of cloud providers, Google Drive its first row. It shows only
  where the deployment offers Drive (`GET /api/drive/config` says so) and only to a signed-in person. In the Profile
  it sits right after Your Account (Onboarding Screen, Sign Out, Delete Account), never between its rows, and before
  Your Devices (Work Tracker 1772).
- **The row is one row:** "Google Drive" on the left, after the one mark every Profile row carries (liveworkspace's,
  as Cloud Sync is the account's, for every app; no second mark of its own, the owner, 2026-12-13: "double logo bad"); on the right the status and one button:
  **Connect** when not connected (held, still reading Connect, while the status says Connecting…), the neutral grey
  **Disconnect** when connected (reversible; the Drive files stay). Connected, the quoted root folder name under the
  card is a link to that folder in Google Drive, in a new tab, once its id is known. On a narrow screen the status
  and button wrap under the name rather than leave the card. There is no Sync now: syncing is automatic.
- **The status** is plain, small, muted text: Checking…, Not connected, Connecting…, Not synced yet, Last synced …,
  Syncing…, Copying 3 of 12…; when something needs the person it turns to the warning colour **with a small warning
  glyph**, so colour is never the only signal: Needs reconnecting, Needs attention (a folder notice), Offline. There
  is no Paused / Resume (there is no browser-only mode).
- **A second line only for problems,** with what to press: a Connect that could not start ("Couldn't reach Google.
  Check your connection and try again."), a cancel at Google, calmly ("Connection cancelled. Connect whenever you're
  ready."), "Google Drive needs reconnecting. Your files are safe." with **Reconnect**, "Can't reach Google Drive.
  Trying again automatically.", and a folder notice ("<name>: Moved to a Drive folder liveworkspace can't see.", with
  "and n more" for several). The why is in the help article.
- **Nothing moves within a phase** (layout stability, "reserve per phase, not per message"). The phases are **not
  connected** (checking, not connected, connecting, a connect that failed, a cancel), **connected** (synced, syncing,
  the first copy, offline, folder notices) and **needs attention** (reconnect). Within a phase the row keeps its
  shape: the status holds that phase's wordings at their widest realistic value, and the button its phase's labels.
  The problem line appears only while there is a problem, below the row, moving nothing in it; a change of phase that
  follows the person's own action may change the card's height. Counts and times use tabular numerals.
- **Where the status lives:** only in Cloud Sync. The avatar carries no sync mark.
- **Below the card:** not connected, "Your work from every app, copied to your Google Drive in matching folders.
  Renames, moves and deletions sync both ways. liveworkspace only sees files it created."; connected, "Your work is
  synced to “<root folder name>” in Google Drive."
- **The flow.** Connect sends the browser to `<liveworkspace>/drive/connect?return=<the page it came from>` (a page of
  liveworkspace.app's site), which asks the service for a signed `state` and goes to Google (authorisation code,
  redirect mode, `prompt=consent`, offline access). Google returns to `<liveworkspace>/drive/connected`, which posts
  the code and state to the service and sends the browser back to `return` with Settings open on Account > Cloud
  Sync. `return` must be a page of liveworkspace or of an app in this environment (`appOfOrigin`); anything else
  returns to liveworkspace.app's Explorer. A cancel at Google comes back the same way, calmly.
- **Any Google account, and never a sign-in.** Drive's consent asks only the mirror's scopes (`drive.file`,
  `drive.install`: no `openid`, `email` or `profile`), so it reads no email address and compares none: any Google
  account connects, whatever its address. Its sealed token lives in the person's Drive object, never in the accounts
  Worker's `account` table, so that Google account never becomes a way to sign in to liveworkspace (owner,
  2026-12-13, Work Tracker 1776). Google Sign-In is the separate link that needs the same address
  ([accounts.md "Sign-in Methods"](../003-accounts/accounts.md)).
- **From the welcome,** a failure comes back too: when `return` is the welcome (`/welcome`), a connect the service
  refused goes straight back there with `?drive=failed` (a cancel with `?drive=cancelled`) instead of stopping on
  `/drive/connected`, and the Connect step says so inline ([onboarding.md](../003-accounts/onboarding.md)).
- **State** is signed with `DRIVE_TOKEN_KEY`, binding the person, the redirect URI, the return page and a 10-minute
  expiry.
- **First mirror:** the service makes the root (or finds the one carrying `lwRoot`), the folder tree, then every item,
  oldest first, in batches, with progress in the row.
- **Reconnecting with another Google account.** Every consent asks Drive which account it belongs to
  (`about.user.permissionId`; `about` answers under `drive.file`) and records it on the connection. A consent from the
  same account keeps everything. One from a **different** account changes nothing yet, since the root, the page token
  and every mirrored item belong to the first account's Drive:
  - The connect stores the new account's sealed token and id as a **pending switch** beside the live connection,
    which keeps syncing the first account meanwhile.
  - `/drive/connected` then asks, in a dialog titled **Switch Google Account?**: "This Google account is not the one
    liveworkspace syncs with. Switching moves Cloud Sync to the new account and starts a fresh copy of your work in
    its Drive. The files already in the other account's Drive stay there untouched." Buttons **Keep Current
    Account** and **Switch Account**.
  - **Switch Account** replaces the token and account in one step, clears the root, the page token and every mirror
    row, and the next pass starts a fresh mirror, as after a disconnect; the first account's grant is revoked (best
    effort) and its files stay. **Keep Current Account** drops the pending switch and revokes its grant (best
    effort).
  - A pending switch lasts **30 minutes**. Confirming one that has expired (or was never made) answers
    `404 not_found` and changes nothing. A newer consent replaces a pending switch.
  - A new account that sent no refresh token answers `200 { outcome: 'no_refresh_token' }`, which the return page
    explains; a code Google won't exchange, or an account Drive cannot name, answers `502 google_failed`. Neither
    stores anything.
  - **Share roles:** an account-level setting of the signed-in owner, reached only from their own Cloud Sync; no
    shared item reaches it.

## Tokens

- The refresh token is sealed with AES-GCM under `DRIVE_TOKEN_KEY` (the person's id as associated data) and stored
  in the person's object. It never leaves the service.
- The service mints access tokens for its own calls, refreshing a minute before expiry.
- `POST /api/drive/picker-token` gives the browser a one-hour access token for the Picker, and nothing else does;
  10 a minute per person.
- **Revoked or expired grant** (`invalid_grant`): the connection turns **Needs reconnecting**; Cloud Sync offers
  **Reconnect**, and the Explorer shows a quiet banner. Nothing is deleted.

## The Explorer shows each item's sync

The shared Explorer (`@liveworkspace/explorer`) draws the cloud mark on every Explorer, liveworkspace.app's
included, from `GET /api/drive/marks`: a small cloud at the right of an item's Updated time
(on the same centre line as the visibility badge and the time), on cards and list rows alike, and the unseen-folder
mark beside a name with a notice, instead of the cloud. **Every item Drive will mirror carries a mark from the
moment it exists** (Work Tracker 1778): for a connected person, each of their own live items (no team, not shared
with them, not in the Trash, not Offline) shows a cloud whether or not the service has a row for it yet. The cloud is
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
upload failed on its own (not a network, rate-limit or sign-in failure, which stop the pass and show in Cloud Sync),
cleared by the next success. The Explorer then compares what it already holds, so no item costs a request of its own:
an own item with no mark yet (just made) is **Waiting** (**Syncing** while a pass runs), and so is one whose
`updatedAt` is later than the `updatedAt` its mark says was last uploaded (`uploadedAt`: saved or renamed since).
Team items, items shared with the person, the Trash and Offline carry no cloud.

Nothing shows for someone who isn't connected, and the marks request isn't made for them (the config answer says
whether they are). A config answer that fails is asked again when the window next regains focus, not taken as "not
connected"; and a read that finds the person no longer connected (disconnected in another tab) clears the marks.

**When the marks are read again.** Once per Explorer mount, on window focus at most every `DRIVE_MARKS_MIN_GAP_MS`
(30 s), and only when something is on its way: while anything is waiting the Explorer reads again just after the
service's next pass is due (`nextPassAt` plus 4 s; the debounce plus 10 s when an item it has just seen change is not
yet known to the service), and every 5 s while a pass runs (backing off to 30 s if a pass seems to run for more than
5 minutes). Nothing is read while the tab is hidden, nor once everything is synced. There is no loop.

### The Explorer's sync indicator

In the Explorer's bottom bar (Work Tracker 1780; the owner, 2026-12-13: "not in the sidebar, I want a sync icon in the
footer to the left of settings"), for a connected person only, one icon button sits immediately left of **Settings**,
in the same place on a phone. It is the marks' cloud at the bar's icon size, and says where the whole mirror stands:

| Phase     | The icon                                                              | Its name                                             |
| --------- | --------------------------------------------------------------------- | ---------------------------------------------------- |
| Synced    | the quiet cloud with its green check                                  | Synced to Google Drive (and "Last synced 2 min ago") |
| Pending   | the cloud with the ring, a quarter lit, turning slowly (2.4 s a turn) | Waiting to sync (and the count, "3 changes")         |
| Syncing   | the same slow ring, three quarters lit                                | Syncing… (and the count)                             |
| Attention | the whole cloud red, with `cloud-alert`'s exclamation                 | the cause, below                                     |

Attention covers a failed item ("Some changes couldn't sync"), a pass that failed (`error`, "Can't reach Google
Drive") and a grant Google refused ("Google Drive needs reconnecting"); colour is never the only signal, the name says
it. The ring is calm in the bar at every phase (one slow turn, the arc alone telling waiting from syncing), CSS only,
and still under reduced motion. Its hover card and its accessible name say the phase and the detail
("Google Drive: Waiting to sync. 3 changes"). Nothing shows for someone not connected, a guest, or before the Drive
read answers; its code is its own chunk, fetched only once the person is known to be connected, so the Explorer's
first load carries none of it.

Pressed, the icon (`aria-expanded`, `aria-haspopup="dialog"`) opens a popover above it, its right edge on the icon's
(the shared `ResponsivePopover`); on a phone, where a popover over the bar has no room, the same content rises as a
sheet from the bottom edge. Escape and a press outside close it, focus going back to the icon:

- **The heading** follows the state, in the icon's own words (its hover card's title): in Attention the cause ("Some
  changes couldn't sync", "Can't reach Google Drive", "Google Drive needs reconnecting"); else "Waiting for Google
  Drive" while anything is pending, and "Google Drive" when nothing is.
- **Why Sync Now is off**: needing reconnecting, Sync Now is disabled and one line under the heading says why, "Sync
  Now is off until Google Drive is reconnected.", with a **Reconnect** link that opens Cloud Sync, where Reconnect is
  (Sync Now names that line as its description).
- **When**: "Syncing now", "Next sync in about 20 sec" (from `nextPassAt`) or "Last synced 2 min ago".
- **What's pending**: each item, with its app's logo and its own name, and what changed: **New**, **Saved**,
  **Renamed**, **Moved**, **In the Trash** (to be binned in Drive) or **Couldn't sync** (failed items first). At most 50
  are listed, then "and n more". Nothing pending says "Everything is synced." (in Attention, the detail: "Trying again automatically").
- **Sync Now**, the service's Check now (`POST /api/drive/check`, at most every 30 s), which then reads the marks again
  as a pass does; and **Cloud Sync Settings**, which opens Settings › Account › Cloud Sync in place.

It reads the same state as the marks (`GET /api/drive/marks` answers the service's pending list and the pass's timing),
joined with the own items the Explorer has just seen change; it asks nothing of its own and nothing per item. The
Explorer draws the bar through its host's `footer` (as it draws the header through `header`), handing it the icon, so
the icon reads the Explorer's one Drive state; the sidebar carries nothing of Drive's.

### Cloud Sync on Free

On Free, not connected, Cloud Sync's row wears the outline Pro badge and reads "Keep a copy of My Work in Google Drive.
Google Drive sync comes with Pro." with **Upgrade to Pro** in place of Connect. Connected, its status is "Paused": "Syncing
is paused because My Work is on Free. The folder and files already in Google Drive stay, and syncing picks up where it
left off once it has Pro." with **Upgrade to Pro** and **Disconnect**.

### My Work's Sync Enabled pill

With Drive connected, My Work's header carries a second pill beside its plan pill (Work Tracker 1782): Google Drive's
own logo, unaltered (Google's brand rules), and "Sync Enabled", in the plan pill's shape, size and colours, light and
dark. It is a button, named "Sync Enabled: Google Drive. Open Cloud Sync settings", and opens Settings › Account ›
Cloud Sync in place. On Free it reads "Sync Paused". Not on a team's page or Offline's, and not when Drive isn't connected. It reads the Drive state
the Explorer already holds, with no request of its own.

## Open with

`<liveworkspace>/drive/open` is the Drive UI integration's Open URL for every app's files. The page asks the service
about the file (`POST /api/drive/open` `{ fileId }`), which reads its `appProperties` and answers one of:

- **open** the item in its app (the person can open it, and the mirror records this file for it, or records none);
- **import**: a copy of a mirrored item, a file someone shared with them, or one from another environment, offered
  as **Import as a copy**, which the service does through the app's import door and then opens the new item;
- **not ours**: not a liveworkspace file, or unreadable, with a clear error page.

A signed-out visitor signs in first; someone with no usable Drive access is offered **Allow access**, which connects
and comes back to the same file.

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
  3. **Save the connection**: ends when `POST /api/drive/connect` answers. The Switch Google Account? dialog opens
     over this step.
  4. **Back to Cloud Sync** (**Back to the welcome** when the connect started there): the page leaving. Done, the
     heading reads "Google Drive is connected" and the line says Cloud Sync is where the first copy begins: setting
     up the folders happens after, with its progress in Cloud Sync's row.
- **Opening**: **Read the file from Google Drive** (ends when `POST /api/drive/open` answers), then **Open it in its
  app** (named once the answer says which: "Open it in liveplanner"), which is the page leaving. An answer that asks
  the person something (Allow access, Import as a copy, not ours) is a message card, not a wait screen.
- **Importing**, after Import as a copy: **Read the file from Google Drive** (already done by the open answer),
  **Make a copy in <app>** (ends when `POST /api/drive/import` answers), **Open the copy** (the page leaving).
  The heading names the file ("Importing Q3 Launch Plan").
- **Slow:** a step still running after **8 seconds** (`DRIVE_SLOW_STEP_MS`) says so in the warning colour, with a
  clock glyph so colour is never the only signal, the step tagged "Taking a while", and a way back: **Back** on
  `/drive/connect`, **Back to Cloud Sync** on `/drive/connected` (never Try again: a code redeems once), **Go to
  Explorer** on Opening and Importing. An import the person leaves still finishes, since the copy is made by the
  person's Drive object, which the page leaving doesn't stop; the slow line says the copy will be in the Explorer.
- **Failed:** the step that failed shows a cross and "Didn't work", the heading and line say why (the wordings above),
  and the buttons are the page's: Try again and Back on `/drive/connect`; Back to Cloud Sync on `/drive/connected`;
  Try again and Cloud Sync on Opening; Go to Explorer on Importing. From the welcome a failed connect still goes
  straight back there.
- **Motion** is calm: the dashes flow, the running disc's ring breathes, the spinner turns. Under reduced motion all
  of it holds still and the step states alone say where it is.
- **A phone** (narrower than 640 px) draws the card as the page itself, the picture full width across its top and
  the text left-aligned, with its buttons in a bar fixed at the foot.
- **Focus and announcements:** each new heading takes focus, as the other Drive cards do; the status line is a polite
  live region, and the running step is `aria-current="step"`.
- **Light:** no data, no new requests; plain SVG and CSS on the three Drive pages, nothing loaded beyond the prism.

## Disconnecting and account deletion

- **Disconnect** revokes the grant (and a pending switch's), deletes the token and every mirror row, closes the push
  channel, and leaves every Drive file in place.
- **Account deletion** does the same (accounts calls `DELETE /app/people/<id>` on the service).

## A team's mirror

A team's admin can keep a copy of the team's work in Google Drive (Work Tracker 1781; Thomas, 2026-12-18: "a team
admin to be able to configure Google Sync so that the files in that team get synchronized to a specific folder that
that team admin sets up. And if another team admin tries to set it up, they should see that it's already set up.
There should only be one connection for a team, not one per person."). It is the personal mirror's engine pointed at
a team's items and folders, with these differences.

### Who and what

- **One connection per team, never one per person.** A team has at most one: one `DriveMirror` object per team
  (`idFromName('team:<teamId>')`; an account id never holds a `:`), holding one connection row. A second connect by
  another admin is refused (`409 team_already_connected`), checked twice: when the consent `state` is asked for, so
  the second admin never leaves for Google, and again in the team's object when the code comes back, so two admins
  connecting at once can't both win. The object claims the connection for one admin before it awaits Google (a
  claim in its memory, held for the connect's length, at most `DRIVE_STATE_TTL_MS`), and a connection row, once
  written, is the claim. Only one claim can be taken: the second connect is refused without a call to Google.
- **Admins only.** The team's admins, and its organisation's admins acting as its admins
  ([accounts.md](../003-accounts/accounts.md)), set it up, see it, rename its folder and disconnect it. Who runs the
  team is accounts' answer now, asked through the index (`GET /app/teams/:id/drive?person=`), never a token's claim,
  which can be 15 minutes old. A member is refused (`403 not_team_admin`) and is shown nothing; a guest, an API
  token or no token is `401 unauthorised`, as everywhere in the service. When accounts can't say, the route answers
  `503 team_unavailable` and changes nothing.
- **What it mirrors:** every live item of the team, in every app, and the team's whole folder tree, into the
  folder the admin set up. The team's Trash is mirrored as Drive's bin, as a person's is. Nothing outside the team:
  a member's own work, and items shared with the team's people, stay out.
- **Pro only** ([Pro](#pro) below), as My Work's is. A deployment without Google has no team setting either.

### Pro

Google Drive sync needs Pro on the space it copies, **My Work included** (Thomas, Work Tracker 2069; a team's since Work
Tracker 1973): `driveSync` in [subscription.md](../019-subscription/subscription.md#tiers-and-limits), paid by the space
or by its organisation. Being on Pro in one space never reaches another's. What follows is a team's; My Work's is the
same but where it says.

- **My Work's** is asked for the person (`GET /app/people/:id/drive` → `{ included }`), before each pass and before a
  connect, whose refusal is `403 needs_pro` (`503 plan_unavailable` while the tier can't be learnt). Its connection row
  notes the same `paused_reason: plan`. Paused, nothing goes either way: no change made in Drive is read back, and Share
  roles changes nothing at Drive.
- **A My Work syncing on Free when this arrived** is paused by its next pass, like a team that drops to Free. Cloud Sync
  and the My Work pill say so.
- **The server decides, from the team's tier now.** The index answers it beside whether the admin runs the team
  (`GET /app/teams/:id/drive?person=` → `included`), from the team's entitlement on the subscription client's minute
  cache: `true` with Pro off (every team keeps the mirror, as before Pro), `false` on Free, `null` while the
  subscription service can't say and nothing is remembered. No browser sends a tier, and no D1 row holds it: the
  pause below is read from the tier each time, and the team's object only notes that it paused
  (`paused_reason: plan`) so the first pass back reads the whole picture.
- **Connecting needs it.** A consent `state`, a connect and a rename of the folder (which writes to Drive) for a
  team on Free are refused `403 team_needs_pro`, before anyone leaves for Google; while the tier can't be learnt, a
  connect is `503 team_unavailable`.
- **A team that drops to Free is paused, never undone.** Each pass asks first (the same call as the admin check). On
  Free the pass stops before it reads a token, the picture or Drive: nothing more is written, and nothing in the
  folder is deleted, binned or moved. The connection, its sealed token, its rows and the folder are all kept, and the
  index's flag stays, so its change signals still arrive and are kept for later. The object keeps checking at the
  fallback interval (30 minutes), and on each signal, so it resumes by itself.
- **Back on Pro, it catches up.** The first pass that finds the tier back reads the whole picture again, so
  every change made while paused (made, saved, renamed, moved, trashed, restored, deleted for good) reaches Drive in
  that pass and the ones after it, as a first copy would. A Check now from the card does it at once.
- **While the tier can't be learnt** a running mirror carries on and a paused one stays paused: an outage of the
  subscription service changes nothing.
- **What admins see.** `DriveTeamConnectionAnswer` carries `included` (both when connected and not), and a connected
  mirror on Free answers `reason: 'plan'` with its status as it was. The card then shows the paused phase (below).
- **Two reasons at once:** a mirror paused for its plan that is also revoked at Google or
  whose admin left shows that pause instead (`needs_reconnect` wins), since an admin must act on it either way.

### The folder

- **Chosen by the admin, made by the service.** Connect asks for the folder's name (it starts as "<team name>
  (liveworkspace)", at most 100 characters), and the service makes that folder in the connecting admin's My Drive
  when the first pass runs, tagged `lwTeamRoot = <team id>` and `lwOrigin = <origin>` (never `lwRoot`, so a personal
  mirror never takes it for its own root). Under `drive.file` the service can see only folders it made, and
  Google's Picker, the one way to choose an existing folder, can't load under the site's CSP
  ([The UI](#the-ui)); so "picking" a place is moving the folder: it may be moved anywhere in that Drive and is
  tracked by id, as a person's root is.
- **Reconnecting finds it again:** a connect that has no folder yet first looks for one tagged for this team and
  this origin that the admin owns, and adopts the files in it (each tagged `lwTeam = <team id>`), so a reconnect
  never makes a second copy.
- **Rename Folder** on the team's card renames the folder in Drive at once (`PATCH /api/drive/team-connection`
  `{ teamId, folderName }`), and the team's audit log records it.
- **The folder deleted or binned in Drive:** each team pass first reads the folder (one call); gone or in the bin,
  the rows are forgotten and the next pass makes a fresh folder with the same name.
- Every file and folder the team's mirror writes carries `lwTeam = <team id>` beside the usual properties. A
  person's mirror never adopts a file so tagged, and a team's adopts only its own team's.

### One way

The team's mirror only writes to Drive: names, folders, the bin and content all go from liveworkspace to Drive, and
nothing done in Drive reaches liveworkspace. Personal sync takes names, folders and the bin both ways because each item
there has one owner acting on their own work; a team's items have many people and per-item roles, and acting on a
Drive-side change with the one connecting admin's authority would step around them. So Drive is kept a mirror: each
pass reads Drive's change feed (behind the same gate) only to see where a file now differs from what the mirror
wrote, and puts liveworkspace's state back. A file renamed, moved or binned in Drive takes its name, place and state
again; one whose contents were edited is written again; one deleted for good is made again. The folder may be moved
anywhere in that Drive, but its name is the one the team's card sets: a rename in Drive is put back. The team's mirror
opens no push channel, so these repairs come with the next pass: the index's change signal, or the fallback check
(30 minutes).

### When the connecting admin leaves or revokes access

The connection hangs on one admin's Google grant, so it stops when that admin can no longer act for the team:

- **No longer an admin** (they left the team, were removed, were made a member, or closed their account): each
  pass first asks the index whether the connecting admin still runs the team. If not, the mirror **pauses**
  (`needs_reconnect`, `reason: admin_left`), syncs nothing more, and runs no alarm until it is reconnected or
  disconnected. Nothing in Drive is deleted or moved: the folder and its files stay where they are, in that person's
  Drive. When accounts can't say, the pass fails as any failed pass does (`error`) and tries again.
- **Google access revoked or expired** (`invalid_grant`): the mirror pauses as a person's does (`needs_reconnect`,
  `reason: revoked`). The connecting admin sees **Reconnect**, which keeps the folder and the mirror; any other admin
  sees who must reconnect, and **Disconnect**.
- **Paused, every admin sees why**, with the warning glyph: "Syncing is paused. <name> is no longer an admin of this
  team. Disconnect, then connect your own Google Drive to carry on." or "Syncing is paused. Google Drive needs
  reconnecting by <name>." Files already in Drive stay.
- **Any admin may disconnect** it, whoever connected it, and then connect their own. Disconnecting forgets the
  sealed token and every row, clears the team's flag in the index, and leaves the Drive folder and files in place.
  It does not revoke the grant at Google: the same Google account may also carry the admin's own Cloud Sync, and a
  revoke ends every grant of the client for that account. The token is gone from liveworkspace, so nothing can use
  it; the admin can remove liveworkspace in their Google Account's third-party access if they wish.
- **Reconnecting** is for the connecting admin only (another admin disconnects first). The same Google account keeps
  the folder and the mirror; another Google account starts a fresh folder in that account's Drive (the old one
  stays where it is), with no Switch dialog: a team's mirror has no own-account history to protect.
- The team deleted: no one can reach its page, so no one sees the mirror; its next pass finds no admin and pauses.

### The team's card

On a team's page, People tab, a **Google Drive** side card for the team's admins only, under Invite Link (members
and anyone outside see nothing: no card, no menu row). The header's ⋯ menu has **Google Drive Sync** (admins), which
opens People with the card ringed. The card reads `GET /api/drive/team-connection?team=<id>` when People opens; a
deployment without Drive (`503 drive_not_configured`) draws no card at all.

- **Not on Pro** (`included: false`, not connected): the card is still there, never a missing control. Its
  title carries the outline Pro badge, and it reads "Mirror this team's files and folders into one Google Drive
  folder. Google Drive sync comes with Pro." with **Upgrade to Pro**, which opens the upgrade
  dialog with this team chosen (the pricing page where no dialog is mounted). No folder field and no
  Connect: the connect flow is never offered. The status reads "Pro".
- **Not connected:** "Mirror this team's files and folders into one Google Drive folder. One admin connects it for
  the whole team; members don't need Google." A **Folder name** field (prefilled "<team> (liveworkspace)") and
  **Connect Google Drive**. Pressing it goes to `/drive/connect?return=<this page>&team=<id>&folder=<name>`, the
  same wait screens as Cloud Sync's, whose last step reads **Back to the team**.
- **Connecting:** back from Google (`?drive=connected`), "Connecting…" until the connection shows, read every 5 s
  while the card is open (`DRIVE_ROW_REFRESH_MS`); a cancel at Google says "Connection cancelled. Connect whenever
  you're ready." calmly. A connect refused because another admin got there first says "Another admin connected
  Google Drive first." over their connection.
- **Already set up** (what any admin sees, the connecting one included): "Connected by <name>" ("by you" for them),
  the folder's quoted name as a link to it in Google Drive (new tab), and the sync status in the Cloud Sync row's
  words (Not synced yet, Syncing…, Copying 3 of 12…, Last synced 2 min ago), then **Rename Folder** and the neutral
  **Disconnect**. Disconnect asks first: "Disconnect Google Drive for <team>?", "The team's work stops syncing. The
  folder and files already in Google Drive stay where they are, and any admin can connect again.", **Disconnect** /
  **Cancel**.
- **Error:** a pass that failed reads "Can't reach Google Drive. Trying again automatically." with the warning glyph,
  the connection kept.
- **Paused:** the words above, with **Reconnect** for the connecting admin (revoked) and **Disconnect** for every
  admin.
- **Paused for the plan** (`reason: 'plan'`): the status "Paused", the outline Pro badge in the title, and "Syncing
  is paused because this space is on Free. The folder and files already in Google Drive stay, and
  syncing picks up where it left off once it has Pro." with **Upgrade to Pro** and **Disconnect**. Rename
  Folder waits for the upgrade.
- **Nothing moves within a phase** (the Cloud Sync row's rule): the card reserves its status line and buttons per
  phase (not connected, connected, paused); a problem line appears below and moves nothing above it. Light and dark,
  44 px touch targets, the field and buttons full width on a phone.

### Audit

The team's audit log ([team-audit-log.md](../004-index/team-audit-log.md)) records, in the batch that changes the
team's flag: `drive_connected` (the folder's name), `drive_disconnected` (who, and the folder's name), and
`drive_folder_changed` (from and to). A pause is no person's act and is not logged.

### The service's routes for a team

| Route                                                      | For                                                                                         |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `GET /api/drive/team-connection?team=<id>`                 | the team's connection: `DriveTeamConnectionAnswer` (admins)                                 |
| `PATCH /api/drive/team-connection`                         | `{ teamId, folderName }`: rename the folder (admins)                                        |
| `DELETE /api/drive/team-connection?team=<id>`              | disconnect (admins, whoever connected it)                                                   |
| `POST /api/drive/state` `{ returnTo, teamId, folderName }` | a consent `state` for the team (admins; `409 team_already_connected`, `403 team_needs_pro`) |
| `POST /api/drive/connect`                                  | as above; a state naming a team connects the team's object                                  |
| `POST /api/drive/check` `{ teamId }`                       | a pass now for the team (admins), at most every 30 s                                        |

`DriveTeamConnectionAnswer` is `{ connected: false, included }` or `{ connected: true, included, status, reason,
connectedBy: { id, name, you }, rootFolderName, rootFolderUrl, connectedAt, lastSyncedAt, syncing, progress, items }`,
`included` being whether the team's tier has the mirror ([Pro](#pro)) and `reason` `admin_left`,
`revoked`, `plan` or null. The consent `state` carries the team and the folder name, signed with the rest, so
a code can only connect the team it was asked for.

### The index's side

- **The team's flag.** `PUT /app/teams/:id/drive` `{ actorId, folderName }`, `PATCH` the same with `from`, and
  `DELETE` `{ actorId, folderName }`, with the service's key: the `drive_teams` row set or cleared and the audit row
  written in one batch (`204`). `GET /app/teams/:id/drive?person=<id>` answers `{ mirrored, admin, included }`,
  `admin` being whether that person runs the team now (accounts' answer), or null when accounts can't say, and
  `included` whether the team's tier has the mirror ([Pro](#pro)).
- **Acting for the team.** With `X-Index-App: drive`, `X-Index-Person: <connecting admin>` and `X-Index-Drive-Team:
<team id>`, the index lets the service read that team's items, folders and Trash (`GET` only: any other method
  answers `404`), every list narrowed to the team's scope and an item of anyone else's answering `404`. The service
  checks the admin is still one before each pass, so the index trusts the key as it does for a person's mirror.
- **The change signal** goes to a flagged team as it does to a flagged person: after any request that changed a
  team's item or folder (made, saved, renamed, moved, trashed, restored, purged, moved into or out of the team), one
  `POST /app/changes` `{ teamId, at, itemIds?, full? }` per team per request. One primary-key read of `drive_teams`
  picks out the flagged ones.

## The UI

What the browser draws, beyond what the sections above pin (`@liveworkspace/settings-ui` `cloud-sync/`,
`@liveworkspace/explorer` `drive/`, the site's `app/drive/*`; the browser client is `@liveworkspace/drive/client`).

- **One client.** `createDriveClient({ getToken })` calls this origin's `/api/drive` (liveworkspace.app's route,
  the router's proxy on an app's address) with the person's account token, and answers every call as a result, never
  a throw. A host makes one only for an account: a guest's page asks nothing.
- **The section appears** once `GET /api/drive/config` (asked each time Settings opens) says `enabled`. It sits in the
  Profile, after Sign-in Methods and before Your Account. Opening it, someone connected asks for a pass
  (`POST /check`) and reads `GET /connection`, and again once the pass is asked for; while a pass or a first copy runs
  (or the first pass of a connection just made hasn't reported) the row reads the connection every 5 s
  (`DRIVE_ROW_REFRESH_MS`), and only while it is open. A failing pass is the service's to retry: the row stops.
- **The way back.** Connect first rewrites this page's own history entry to name Settings on Cloud Sync
  (`?settings=<host's Profile>&section=cloud-sync`: `profile` on liveworkspace.app's Explorer, `account:account` in an
  editor), then goes to `<liveworkspace>/drive/connect?return=<that page>`. `/drive/connect` keeps the return page in
  the tab's `sessionStorage` against the state it was issued, so a cancel at Google (state, no code) still returns
  there. `/drive/connected` sends the browser back with `drive=connected` or `drive=cancelled` added; the row reads it
  once (Connecting… until the connection shows, or the calm cancel line) and takes it out of the address.
  `/drive/connect` refuses a return page that isn't liveworkspace's or an app's in this environment, or is one of the
  connect pages, and uses liveworkspace.app's Explorer on Cloud Sync instead; Open with's `/drive/open` is allowed,
  so Allow access comes back to the same file.
- **Disconnect** asks first, neutrally: "Disconnect Google Drive?", "Your work stops syncing to Google Drive. The files
  already there stay where they are, and you can connect again any time.", **Disconnect** / **Cancel** (the shared
  ConfirmDialog).
- **Switch Google Account?** treats a `409`, `410` or `404` (or `invalid_state`) from `/account-switch` as the 30
  minutes having passed: the dialog says the request timed out, with **Back to Cloud Sync**. Keep Current Account on
  a switch already gone simply returns.
- **Show folder** (the Picker) is not in the shared row: Google's Picker loads `apis.google.com`, which no page's
  CSP or Trusted Types policy allows. The notice line says what happened, and moving
  the item again, from either side, clears it.
- **The Explorer's marks** come from the service's answer joined with the items the Explorer already holds, so an
  item made since the last read shows Waiting at once ([above](#the-explorer-shows-each-items-sync)). Config first;
  marks and the connection (for the banner, the pass and Cloud Sync's status) only for someone connected; read once
  per Explorer mount, on window focus at most every 30 s (`DRIVE_MARKS_MIN_GAP_MS`), and once after each pass that is
  due while anything waits; no polling. One state (`DriveSyncProvider`) feeds the marks, the bottom bar's sync icon and
  My Work's pill. The host may pass `openCloudSync` to open Settings › Cloud Sync in place (the site does);
  without it the page goes to its own address with `?settings=profile&section=cloud-sync`. The notice ("Google Drive sync is paused.", **Reconnect**) is a warning in the toast
  stack, bottom centre ([Toasts](../016-notifications/toasts.md) "One place for everything that pops up"), and closes
  for the tab's session. The page Explorer and the editors' Explorer panel both take the host
  (`drive`); the site's Explorer passes it, and so does every editor's panel, for an account holder only (it draws
  only the name's mark).

## The service

`liveworkspace/apps/drive` (`liveworkspace-drive`, `-staging`), on liveworkspace.app's `/api/drive` route, and on each app's
own address through its router's workspace proxy (`/api/drive`, cookies dropped). The browser authenticates with an
account access token, verified offline against accounts' keys (issuer `<accounts>/api/auth`, any app API audience),
exactly as the index does, the keys fetched through its `ACCOUNTS` service binding with the public route as fallback
([index-service.md](../004-index/index-service.md#who-calls-it)).

| Route                                       | For                                                                         |
| ------------------------------------------- | --------------------------------------------------------------------------- |
| `GET /api/drive/config`                     | `{ enabled, connected }`, cheap: what the UI shows                          |
| `GET /api/drive/connection`                 | the connection summary and status for Cloud Sync                            |
| `POST /api/drive/state`                     | a signed consent `state` for a return page                                  |
| `POST /api/drive/connect`                   | `{ code, state }`: exchange and store; a pending switch for another account |
| `POST` / `DELETE /api/drive/account-switch` | confirm / cancel a pending switch                                           |
| `DELETE /api/drive/connection`              | disconnect                                                                  |
| `POST /api/drive/check`                     | run a pass now (Cloud Sync open), at most every 30 s                        |
| `GET /api/drive/marks`                      | each item's mark and notices, what is pending, and the pass's timing        |
| `POST /api/drive/picker-token`              | an access token for the Picker                                              |
| `POST /api/drive/adopt`                     | `{ folderId, itemId? }`: adopt a picked folder                              |
| `POST /api/drive/open`                      | `{ fileId }`: what Open with should do                                      |
| `POST /api/drive/import`                    | `{ fileId }`: import a copy, answering the new item's address               |
| `POST /api/drive/push`                      | Google's change notifications (channel token checked, no person token)      |
| `POST /app/changes`                         | the index's change signal (`DRIVE_KEY_INDEX`)                               |
| `DELETE /app/people/<id>`                   | accounts' account deletion (`DRIVE_KEY_ACCOUNTS`)                           |

**State.** One SQLite Durable Object per connected person (`DriveMirror`, by account id), and one per connected
team (by `team:<teamId>`, [A team's mirror](#a-teams-mirror)), holding
`drive_connection` (one row: sealed refresh token, root id, page token, status, Google account id, pending switch,
push channel id and expiry, back-off) and `drive_items` (`kind` `item` | `folder`, `app` for an item, the
liveworkspace id, the Drive file id, the last written name / parent / trashed / md5 / head revision, the `updatedAt`
last uploaded, the liveworkspace name it mirrors, the notice), and for a team `drive_team` (one row: the team, who
connected it and their name then, the folder's chosen name, why it paused). Its alarm runs passes. A D1-free
service: the index's `drive_mirrored` flag (below) and its team flag (`drive_teams`) are the only cross-person
records.

**As built** (where the service settles what the above leaves open):

- A guest, an API token or no token answers `401 unauthorised` (the wire's code). `config` answers a guest
  `connected: false`.
- `config` reads the index's flag (`GET /app/people/:id/drive`) and asks the person's object only when the index
  can't answer, so a page view never wakes an object.
- `POST /api/drive/account-switch` with nothing pending, or one past its deadline, answers `404 not_found`.
  `DELETE /app/people/<id>` for someone who never connected answers `404`, which accounts takes as done.
- `/api/drive/push` always answers a `POST` `200`, even for a channel token it didn't make (logged) and on a
  deployment without Drive configured (logged), so Google never backs off the address. A `sync` notification is
  ignored. Any other method is no notification and answers `404`.
- The push channel opens on connect, from the page token taken then. A failed flag write on connect is logged, and
  the fallback check covers it.
- Check now sets the next pass to write every changed item regardless of the per-item interval.
- An import lands in the person's root (`folderId: null`). An import door that refuses the envelope answers
  `400 invalid_request`, and one that finds it too big `413 file_too_large`. Any other door failure answers
  `502 google_failed`.
- An import downloads at most 32 MiB (`DRIVE_IMPORT_MAX_BYTES`, the apps' import door's own cap, index-app
  `IMPORT_MAX_BYTES`): a larger file is `413 file_too_large`, refused by its declared length or, without one, as soon
  as the bytes read pass the cap, so the service never holds more than that. /drive/open says the file is bigger than
  32 MB, the most an import can take.
- Open and import answer `502 google_failed` for any failure they have no named answer for: Google erroring once the
  client stops retrying, Google's token endpoint down, the index erroring, or a door timing out. Never a bare 500.
  The person's own mirror out of reach is no upstream's failure: any route answers it `503 storage_unavailable`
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

The service reaches the index through its `INDEX` service binding.

- **Acting as the person.** The index's ordinary person routes (`/api/index/…`, the same ones `@liveworkspace/index-client`
  calls), with `Authorization: Bearer <INDEX_KEY_DRIVE>`, `X-Index-App: drive` and `X-Index-Person: <account id>`.
  The index takes this as the person (`delegatedPersonOf`), with two differences from an app's delegate: lists are
  not forced to one app (an `app` filter, if given, still applies), and only the person's **personal** items are
  reachable, never a team's or one shared with them, by read or write (a team item answers `404`). Folders are the
  person's own tree, as for any caller. `X-Index-Teams` is ignored for this key; `X-Index-Drive-Team` makes it a team's mirror ([A team's mirror](#a-teams-mirror)). A guest id is refused (`403`).
- **The flag.** `PUT /app/people/:id/drive` and `DELETE /app/people/:id/drive` (same key) set and clear the person's
  `drive_mirrored` flag (`204`); `GET` answers `{ mirrored }`. Purging a person clears it.
- **The change signal.** After any write that changes a flagged person's personal item or folder, the index calls
  its `DRIVE` service binding, after the response (`waitUntil`):
  `POST /app/changes` `{ personId, at, itemIds?, full? }` with `Authorization: Bearer <DRIVE_KEY_INDEX>`. One call
  per person per write request, whatever it changed: an item made, renamed, moved (between folders, or into or out
  of a team), archived, trashed, restored, copied or purged; a folder made, renamed, moved or deleted; a summary
  push that raised an item's `updatedAt`. A pass reads what changed (Cadence, "The picture"), which a change that
  leaves `updatedAt` alone can't show, so `itemIds` names the items the request moved (between folders, into or
  out of a team, into Archived) or deleted for good while live, and `full: true` (with no ids) asks for a whole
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
  registers it in the index as `owner`'s personal item in `folderId`, and answers `201 { id }`. It refuses an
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
  with room for an uncounted token refresh). Each call to the object gets its own meter. Before each change or write
  the pass checks that the usual cost still fits (4 for a change, 6 for a write) and stops cleanly if not. A charge
  past the budget, such as a binned folder with many items, ends the pass as a batch to continue in the next alarm,
  not as a failure. Within that, a pass is also bounded by `DRIVE_PASS_MAX_WRITES` and `DRIVE_PASS_MAX_INBOUND`. A file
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

Every decision point logs a fingerprinted line, `drive:` and the step (`drive: pass person=… in=3 out=5`,
`drive: inbound-foreign-copy`, `drive: token invalid_grant`), and every route its outcome, so a failure is traceable
in `wrangler tail`. Addresses and names are never logged; ids are.

## Coming from livediagram's mirror

livediagram had its own mirror, run in the browser while a tab was open, for livediagram documents only. It was
switched off in both hosted environments before this service shipped (it ran browser-only, with no client secret,
and could tell someone who had never connected that sync was paused), and has since been removed: its code, routes,
settings row, Explorer marks and its PersonStore tables (dropped by a migration). Nothing is carried over: there are
no server rows to move, and its files (tagged `ldDocumentId`, under a root named `livediagram`) are left where they
are in the person's Drive. A person who used it connects here and gets a fresh `liveworkspace` root.

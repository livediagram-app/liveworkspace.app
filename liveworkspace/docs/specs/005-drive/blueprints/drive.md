# Google Drive sync: blueprint

Derived from [drive.md](../drive.md). The spec decides; this file only adds engineering precision, read from the
code. Defaults applied where the spec is silent are ledgered in [DEFAULTS.md](DEFAULTS.md) and cited as `DRVn`. Paths
are relative to the repository root.

Scope, by file:

| File                                                    | Role                                                                                                                                                                                                                       |
| ------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `liveworkspace/apps/drive/src/index.ts`                 | The Worker: `fetch` to `handle`; exports `DriveMirror`                                                                                                                                                                     |
| `liveworkspace/apps/drive/src/dispatch.ts`              | `/api/drive/<route>` (one segment) and `/app/…`; `routeDeps` (a space's object by `idFromName(mirrorObjectName(spaceId))`)                                                                                                 |
| `liveworkspace/apps/drive/src/env.ts`                   | `Env`, `appKey`, `appOrigin`, `environmentOf`, `publicOrigin`, `accountsUrl`, `audiences`, `driveConfigured`, `googleConfig`                                                                                               |
| `liveworkspace/apps/drive/src/auth.ts`                  | `callerOf` (an account access token's person and the spaces it names, with whether they run each), `carriesKey`                                                                                                            |
| `liveworkspace/apps/drive/src/http.ts`                  | `json` (`private, no-store`), `STATUS_OF`, `fail`, `readObject` (16 KiB)                                                                                                                                                   |
| `liveworkspace/apps/drive/src/routes.ts`                | The browser routes that span a person's spaces (`config`, `marks`, `open`, `import`) and `MirrorApi`                                                                                                                       |
| `liveworkspace/apps/drive/src/app-routes.ts`            | `handleApp`: the index's change signal, and accounts' `leaving`                                                                                                                                                            |
| `liveworkspace/apps/drive/src/consent.ts`               | `redirectUriOf`, `safeReturnTo`, `consentUrl`                                                                                                                                                                              |
| `liveworkspace/apps/drive/src/index-api.ts`             | `createIndexApi`: the index acting for a space; `everyPage`; `spaceStanding`, `spaceAccess`, `setSpaceMirrored`, `mirroredAmong`                                                                                           |
| `liveworkspace/apps/drive/src/app-doors.ts`             | Each app's export and import doors, `itemUrl`                                                                                                                                                                              |
| `liveworkspace/apps/drive/src/open.ts`                  | `resolveOpen`, `importCopy`                                                                                                                                                                                                |
| `liveworkspace/apps/drive/src/thumbnail.ts`             | `workerRasterise`                                                                                                                                                                                                          |
| `liveworkspace/apps/drive/src/log.ts`                   | `driveLog`, `driveWarn`, `errorKind`                                                                                                                                                                                       |
| `liveworkspace/apps/drive/src/mirror/durable-object.ts` | `DriveMirror`: RPC shell, `alarm`                                                                                                                                                                                          |
| `liveworkspace/apps/drive/src/mirror/mirror.ts`         | `Mirror`: every call; `settle` (the move, first in each); the `epoch` guard and the count of Google requests in flight                                                                                                     |
| `liveworkspace/apps/drive/src/mirror/connect.ts`        | `connect`: the one-connection claim, a first connect or a reconnect                                                                                                                                                        |
| `liveworkspace/apps/drive/src/mirror/team.ts`           | `spaceKey`, `spaceOfKey`, `mirrorObjectName`, `spaceGate`, `ensureRoot`, `readBack`, `adminAnswer`, `memberAnswer`, `pauseReason`, `renameFolder`, `endSync`                                                               |
| `liveworkspace/apps/drive/src/mirror/move.ts`           | A My Work sync made before syncs belonged to spaces: `relabel`, `needsMove`, `moveToSpace`, `clearLeftovers`                                                                                                               |
| `liveworkspace/apps/drive/src/team-routes.ts`           | One space's routes: `state`, `connect`, `team-connection`, `check`, `pause`; who runs it now (`spaceAccess`)                                                                                                               |
| `liveworkspace/apps/drive/src/mirror/tokens.ts`         | `TokenSource`, `NeedsReconnect`, `NotConnected`                                                                                                                                                                            |
| `liveworkspace/apps/drive/src/mirror/pass.ts`           | `runPass`, `nextPassAt`                                                                                                                                                                                                    |
| `liveworkspace/apps/drive/src/mirror/picture.ts`        | `pictureIndex`: the kept picture, read whole or as what changed; `DRIVE_PICTURE_*`                                                                                                                                         |
| `liveworkspace/apps/drive/src/mirror/pass-state.ts`     | `PassState`, `folderSubtree`                                                                                                                                                                                               |
| `liveworkspace/apps/drive/src/mirror/inbound.ts`        | `readChanges` (Drive's change feed), `adoptExisting`                                                                                                                                                                       |
| `liveworkspace/apps/drive/src/mirror/outbound.ts`       | `runOutbound`, `isRunFatal`                                                                                                                                                                                                |
| `liveworkspace/apps/drive/src/mirror/meter.ts`          | `SubrequestMeter`, `BudgetSpent`, `meteredFetch`, `meteredDoors`                                                                                                                                                           |
| `liveworkspace/apps/drive/src/mirror/answers.ts`        | `connectionAnswer`, `marksAnswer`, `pendingOf` (what the next pass will write)                                                                                                                                             |
| `liveworkspace/apps/drive/src/mirror/store-schema.ts`   | `SCHEMA`: its tables, with the columns kept for a rollback                                                                                                                                                                 |
| `liveworkspace/apps/drive/src/mirror/store.ts`          | `MirrorStore`: the object's SQLite                                                                                                                                                                                         |
| `packages/drive/src/constants.ts`                       | Every timing and size; `appProperties` keys; `isDriveId`; `driveRootName`                                                                                                                                                  |
| `packages/drive/src/formats.ts`                         | `APP_FILE_FORMATS`, `driveFileName`, `stripDriveName`, `formatOfMime`, `formatOfKind`                                                                                                                                      |
| `packages/drive/src/backoff.ts`                         | `backoffHit`, `writeIntervalMs`, `fallbackCheckMs`                                                                                                                                                                         |
| `packages/drive/src/wire.ts`                            | `DRIVE_API_PATH`, every answer type, `DriveErrorCode`                                                                                                                                                                      |
| `packages/drive/src/client.ts`                          | `createDriveClient` for the browser, the connect URL, `parseDriveOpenState`                                                                                                                                                |
| `packages/explorer/src/drive/*`                         | The Explorer's side: `useDriveMarks` (the one read), `sync-state.ts` (`driveStateOf`, `itemDriveState`, `nextReadIn`), `sync-summary.ts` (the icon's sums), the marks, `DriveSyncButton`, `DriveSyncPill`, `driveCardView` |
| `packages/explorer/src/teams/page/TeamDriveCard.tsx`    | The space's card, its words in `drive/team-drive-copy.ts`                                                                                                                                                                  |
| `liveworkspace/apps/accounts/src/teams/leaving.ts`      | What stops when a person leaves; its Drive step is `src/drive-leaving.ts`                                                                                                                                                  |
| `packages/drive/src/plan/*`                             | `buildSnapshot`, `planAdoption`, `planOutbound`: pure planners                                                                                                                                                             |
| `packages/drive/src/server/*`                           | Google OAuth, the Drive REST client, sealing, the consent `state`                                                                                                                                                          |

## Domain and naming

| Term       | Identifier                                                           | Meaning                                                                                                                                                                                                                                                         |
| ---------- | -------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Space      | `team:<spaceId>` (`spaceKey`); a My Work is `my_<accountId>`         | One `DriveMirror` by `mirrorObjectName(spaceId)`: the key, but a My Work's by its owner's account id (where it was before the move); the connection's `person_id` is the key (the sealing's associated data), `drive_team` names the space and who connected it |
| Connection | `drive_connection` row `id = 1`                                      | The sealed grant, the root, the page token, status, back-off, progress                                                                                                                                                                                          |
| Row        | `drive_items (kind, id)`; `rowKey(kind, id)` = `kind:id`             | The last Drive state known for one item or folder                                                                                                                                                                                                               |
| Root       | the folder tagged `lwTeamRoot = <spaceId>` and `lwOrigin = <origin>` | Named as its admin chose; a moved My Work's is the one tagged `lwRoot = <origin>`                                                                                                                                                                               |
| Status     | `DriveStatus`: `ok`, `needs_reconnect`, `error`                      | The connection's state                                                                                                                                                                                                                                          |
| Pause      | `DriveTeamPauseReason`: `admin_left`, `revoked`, `plan`, `admin`     | Why it stands still (`drive_team.paused_reason`)                                                                                                                                                                                                                |
| Stopped    | `DriveStoppedReason`: `left`, `closed`                               | Why the last sync ended by itself (`drive_stopped`)                                                                                                                                                                                                             |
| Pass       | `runPass`                                                            | One alarm: the gate, Drive read back, then outbound in a batch                                                                                                                                                                                                  |
| Mark       | `DriveMarkState`: `synced`, `syncing`, `waiting`, `failed`           | The Explorer's per-item sync mark                                                                                                                                                                                                                               |
| File       | `APP_FILE_FORMATS[app]`                                              | `.livediagram` (`application/vnd.livediagram+json`, kind `livediagram.document`), `.liveplanner` (`liveplanner.project`), `.livedocuments` (`livedocuments.document`), `.livedesign` (`livedesign.design`), `.livehuddle` (`livehuddle.document`)               |

`appProperties` keys: `lwItemId`, `lwApp`, `lwFolderId`, `lwOrigin`, `lwTeam`, `lwTeamRoot`, `lwRoot` (key plus value at most 124 bytes).
Scopes: `drive.file` and `drive.install`.

## Behaviour and state

### The connection's status

| From    | Event                                                                  | To                | Effect                                                                                                                |
| ------- | ---------------------------------------------------------------------- | ----------------- | --------------------------------------------------------------------------------------------------------------------- |
| none    | `connect` with a refresh token                                         | `ok`              | rows created; token primed; `drive_stopped` cleared; index flag set (`drive_connected`); alarm now                    |
| none    | `connect` without a refresh token                                      | none              | `no_refresh_token`                                                                                                    |
| any     | `connect` by the same admin, same Google account                       | `ok`              | the new sealed token; the pause cleared; started                                                                      |
| any     | `connect` by the same admin, another Google account                    | `ok`              | rows, root and page token cleared; a fresh folder there                                                               |
| any     | `connect` by another admin                                             | unchanged         | `team_already_connected`                                                                                              |
| any     | refresh `invalid_grant`, or a sealed token the key can't open          | `needs_reconnect` | `paused_reason: revoked`; syncing off, progress cleared; alarm deleted after the pass                                 |
| `ok`    | a pass fails (not a budget stop)                                       | `error`           | retry after the write interval                                                                                        |
| `error` | a pass completes                                                       | `ok`              |                                                                                                                       |
| any     | the gate: a member of the space now                                    | `needs_reconnect` | `paused_reason: admin_left`                                                                                           |
| any     | the gate: on Free                                                      | unchanged         | `paused_reason: plan`; asked again at the fallback check                                                              |
| any     | `pause(true)` / `pause(false)`                                         | unchanged         | `paused_reason: admin`, alarm deleted / cleared, the picture stale, alarm now                                         |
| any     | `disconnect`                                                           | none              | everything forgotten; flag cleared (`drive_disconnected`); no revoke                                                  |
| any     | `leaving` by whoever connected it, or the gate: no longer in the space | none              | the same, `drive_stopped` kept with the reason, `drive_stopped` in the audit log; revoked at Google for `closed` only |

`disconnect`, `leaving` and a connect to another Google account bump `epoch`; a pass begun earlier throws
`PassAborted` at its next row write or Google request. A pause does not: a file half written is finished and its row
recorded (else resuming would make a second one), and the pass stops between files.

### Leaving (`Mirror.leaving`)

`POST /app/people/<id>/leaving` asks each named space's object. One whose `drive_team.connected_by` (or a connect in
flight, `claim.by`) is someone else answers null and changes nothing. Else, in order: `epoch` bumps, so every request to
Google that hasn't started is refused (`guardedFetch`); `quiet()` waits for those that have; `endSync` clears the token
and every row before anything else is awaited, deletes the alarm, clears the index's flag; then it answers the folder's
name. `leaving` in the body (accounts' id for it) is kept in `drive_stopped` with the folder's name; asked again with the
same id while nothing has been connected since, it waits for `quiet()` and answers that name again (`stoppedBy`), with no
second audit row. Accounts ends the person's access only after the whole answer. A failed flag write is logged: a signal for a space
with no connection does nothing.

### The move (`mirror/move.ts`)

`Mirror.settle` runs first in every call and alarm. `needsMove` is a connection whose key is an account's (no `team:`).
`moveToSpace`: `relabel(tokenKey, sealed, accountId, 'team:my_<accountId>')` opens, seals again and opens that again; the
index is asked their name; then, if the connection is still the one read, `drive_team`, the key, the sealed token and the
pause (`revoked`, `plan` from the old `paused_reason`, or none) are written with nothing awaited between, which the object
commits as one. Calls made at once share one move (`Mirror.moving`). The index's flag is noted (`quiet`, no audit row);
`0046_drive_spaces.sql` has set it already. The next pass's `clearLeftovers` closes the old push channel and
forgets the token of an unanswered switch of Google account, revoking nothing. A token that won't open is kept as it was and the sync needs reconnecting.
`adoptExisting` and `ensureRoot` take a folder and files that name no space only for the owner of that My Work
(`namesNoSpaceIsOurs`). Undone by `relabel` the other way (`move.test.ts`).

### A pass (`runPass`), in order

1. No connection or `needs_reconnect`: stopped. Mark `syncing`; read `flushNext`.
2. `spaceGate`: `index.spaceStanding(spaceId, connectedBy)`, one metered call (none while an admin has it paused).
   `{ admin, member, included, mirrored }`: not in the space, `left` (`Mirror.alarm` ends the sync); in it and not an admin,
   `admin_left`; `admin` null throws (an `error` pass). `accessOf` (`index-api.ts`) reads an answer with no `member` (an
   index deployed before this service) as null unless it says `admin: true` of a space that is no My Work. `included` false pauses for the `plan` before a token, the picture
   or Drive is touched; true after that pause clears it and marks the picture stale, so the pass reads it whole and
   catches up; null keeps a pause and lets a running sync run. A missing flag or name is noted again.
3. `clearLeftovers` (above), then `tokens.get()` (cached until 1 min before expiry).
4. `ensureRoot`: the stored root, read (`getFile`); binned or gone, the rows and the root are cleared. Else the folder tagged
   for this space and origin that the admin owns, else one made in their My Drive named `drive_team.folder_name`.
5. `index.picture({ full })` (`picture.ts`, `full` on Check now or a fresh root): a whole read is every page of
   the space's items, folders and trash (`picturePage`, `LIST_LIMIT_MAX` a page), filtered to its live,
   unshared items of the five apps (`isAppName`: livehuddle, still held, is one of them). It reads a round of one page
   of each unfinished list at a time, at most `drivePicturePagesPerPass(budget)` (a quarter of the meter's budget, 200) pages a pass, each page staged at once (`drive_picture_next`, its list's cursor and done flag in
   `drive_picture_read` with the read's `startedAt`); past that it throws `BudgetSpent`, and the next pass resumes it,
   whatever its `full` (a read in progress always goes on first). A read finished in a later pass than it began is
   kept with `readAt = fullAt = startedAt`, then merged with `changedSince(startedAt - DRIVE_PICTURE_SLACK_MS)` as
   below; when that merge can't be trusted the kept picture is marked stale and the pass ends as `BudgetSpent`, so
   the next one reads whole again. Otherwise, with a kept picture whose whole read is under `DRIVE_PICTURE_FULL_MS` (10 min) old and
   not marked stale, `changedSince(readAt - DRIVE_PICTURE_SLACK_MS)`: the live items changed since (`since`), every
   folder and the whole Trash, merged over the kept picture: items now in the Trash leave the live list, changed ones
   replace theirs, each that left the Trash is `readItem` (live again, or gone), and so is each id the index's signal
   named (`drive_picture_rechecks`: moved, or deleted for good while live) and the read did not already bring (live
   and theirs: its new place; else it leaves the picture). Those read are dropped once the picture is kept (by id
   and signal time, so one signalled again meanwhile stays), and a whole read drops every id signalled before it
   began. More than `DRIVE_PICTURE_RECHECKS_MAX` (10) to read on their own, or a kept item's folder is gone: a whole
   read instead. Every
   picture read is kept (`drive_picture`, only the rows that differ written) with its `readAt` and `fullAt`
   (`drive_picture_state`); resuming marks it stale (`fullAt` 0) and drops a whole read
   in progress, so the next read is whole and starts afresh. `runPass` notes the
   read's progress (`pictureReadMark`) before it starts, so a pass that only moved a whole read on counts as moved on.
6. A fresh root: `adoptExisting` (files tagged `lwOrigin = origin`, `planAdoption`).
7. `readBack`: `getStartPageToken`; equal to the stored token (or none stored) is nothing new. Else `readChanges` page by
   page (`DRIVE_CHANGES_PAGE_SIZE` 1000), and each recorded file's row takes Drive's state: a file deleted for good drops
   its row, one whose contents were edited is marked unwritten, and the folder's own name is put back. Nothing is applied to
   liveworkspace. A `400`/`404` token restarts from now.
8. `noteSeen` each item's `updatedAt`.
9. `planOutbound(snapshot, { now, flush, writeIntervalMs })`; `runOutbound` up to `DRIVE_PASS_MAX_WRITES` (40), each
   op needing 6 subrequests of headroom. A move into a folder with no row yet (one this pass creates) is planned
   with `move: true`; each op resolves its Drive parent when it runs, after the folder creates.
10. Store progress, `status: 'ok'`, `lastPassAt`; when finished, `lastSyncedAt` and `flushNext: false`.

Failures (`failed`): `PassAborted` stops; `BudgetSpent` continues in 1 s; `NeedsReconnect` stops; a Drive rate limit
(`403 userRateLimitExceeded`, `429`) raises back-off; anything else is `error`, retried after the write interval.

### The next alarm (`nextPassAt`)

The soonest of: `lastPassAt` + the fallback check (30 min, doubled per back-off level up to 6 h); a failure's `retryAt`;
`now + 1 s` for more, or `now` + the write interval for more after `DRIVE_PASS_STALLS_MAX` (3) stalled passes in a row; the
plan's `nextDueAt`; never sooner than a second from now (`roomAlarmAt`, `@liveworkspace/api-kit/room-alarm`). An
earlier alarm already set stands. `signal` sets `now + 30 s` unless sooner is set, first keeping the signal's
`itemIds` (`addPictureRechecks`, at most `DRIVE_PICTURE_RECHECKS_MAX + 1` rows) or, for `full`, marking the kept
picture stale; `check`
sets `now` with `flushNext` unless syncing or a pass ended within 30 s.

A pass that ends with more to do is `stalled` when it moved nothing on: no row recorded or dropped (`PassState.writes`),
no file written, and the page token and the root as they were when it began. `Mirror` counts stalled
passes in a row in memory (`stalls`, reset by any other outcome, and by a fresh object).

### Outbound ops (`runOp`)

`create-folder`, `update-folder` (rename, move, untrash), `create-file` (envelope from the app's export door, a
thumbnail, `appProperties { lwItemId, lwApp, lwOrigin }`; deferred while its parent isn't mirrored), `update-file`
(rename, move, untrash, content; a `404` re-creates the file), `trash-file` (to Drive's bin; the row stays), and
`bin-folder` (row dropped). Content is written at most once per item per write interval (5 min, up to 30 min under
back-off), unless `flush`. A run-fatal error (abort, reconnect, budget, rate limit, auth, network, timeout) ends the
run; any other marks the item in `drive_failures` and carries on.

### Open with and import

The routes ask each space the person runs that has a sync (`syncedSpaces`, at most 20), and the best answer wins (`open`
or `import/copy` at once, then any `import`, then `not_ours`). A space's object answers only whoever connected it, else
`allow_access`. `resolveOpen`: no file reachable is `allow_access`; no app by `lwApp`, MIME or extension is `not_ours`; no `lwItemId`
is `import/shared`; another `lwOrigin` is `import/other_environment`; a row naming another file is `import/copy`; the
space's own live item with a URL is `open`, else `import/shared`. `importCopy` downloads at most 32 MiB, checks the
envelope's `kind`, and calls the app's import door with `{ owner, folderId: null, name, file }`.

### The wait screens (the site's `/drive/*` pages)

`lib/drive/progress.ts` holds each wait screen's steps (`connectSteps`, `openSteps`, `importSteps`), what each step
shows from where the screen is (`stepStates`: done, now, slow, fail, next, leaving) and `DRIVE_SLOW_STEP_MS`.
`components/drive/DriveProgress.tsx` draws one: `DriveStage` (the picture, laid out in pixels from the card's
measured width, an SVG of links under HTML discs and prisms) and `DriveSteps` (the checklist). Each page keeps a
`WaitAt` (`{ at, status }`) that moves only in a call's `.then`; `useSlow` flips `run` to `slow` after 8 s on the same
step and is reset by any move. `app/drive/drive-motion.css` (a content stylesheet in the motion budget) holds the
flowing dashes and the breathing ring, still under `prefers-reduced-motion`.

## Interfaces and contracts

Every answer is JSON with `Cache-Control: private, no-store`; errors are `{ error: DriveErrorCode }` with
`STATUS_OF`: `drive_not_configured` 503, `unauthorised` 401, `not_connected` 404, `needs_reconnect` 409,
`invalid_request` 400, `invalid_state` 400, `not_found` 404, `file_too_large` 413,
`team_already_connected` 409, `not_team_admin` 403, `team_needs_pro` 403, `team_unavailable` 503,
`google_failed` 502, `storage_unavailable` 503 (with `Retry-After: 5`), `internal_error` 500. Bodies over 16 KiB or not a
JSON object are `invalid_request`. `handle` (`dispatch.ts`) runs every request inside `guardRequest`; its route words
name an app door under Drive's path (`Delete.Drive.App.People`), never an id.

### Browser routes (`/api/drive/<route>`, an account access token)

| Route                          | Request                             | Answers                                                                                                                                                                                                                                                                                                               |
| ------------------------------ | ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET config`                   | token optional                      | `{ enabled, connected, clientId }` from the index's flags alone (`connected` true when it can't say); all off when not configured                                                                                                                                                                                     |
| `GET team-connection?team=`    |                                     | `DriveTeamConnectionAnswer`: an admin's (`{ connected: false, included, stopped? }` or the whole connection), a member's (`{ view: 'member', connected, paused, connectedBy }`), `403 not_team_admin` for anyone else                                                                                                 |
| `PATCH team-connection`        | `{ teamId, folderName }`            | the connection; `403 team_needs_pro`; `409 needs_reconnect`; `502`                                                                                                                                                                                                                                                    |
| `DELETE team-connection?team=` |                                     | `204`; `404 not_connected`                                                                                                                                                                                                                                                                                            |
| `POST pause`                   | `{ teamId, paused }`                | the connection; `404 not_connected`                                                                                                                                                                                                                                                                                   |
| `POST check`                   | `{ teamId }`                        | the connection; `404 not_connected`                                                                                                                                                                                                                                                                                   |
| `POST state`                   | `{ returnTo?, teamId, folderName }` | `{ state, redirectUri, authUrl }`; `403 not_team_admin`, `team_needs_pro`; `409 team_already_connected`; `503 team_unavailable`                                                                                                                                                                                       |
| `POST connect`                 | `{ code, state }`                   | `{ outcome: 'connected' \| 'no_refresh_token', returnTo }`; `400 invalid_state`; the refusals of `state`; `502`                                                                                                                                                                                                       |
| `GET marks`                    |                                     | `{ spaces: DriveSpaceSync[] }`, at most `DRIVE_MARKS_SPACES_MAX` (20): `{ space, connectedBy: { name, you }, paused, admin }`, `admin` (null for a member) with `status`, `reason` and the marks (`{ id, kind, state, uploadedAt }`, `syncing`, `nextPassAt`, `lastSyncedAt`, `pending`, `pendingTotal`, `pendingOf`) |
| `POST open`                    | `{ fileId, resourceKey? }`          | `DriveOpenAnswer`: `open`, `import` (`copy`, `shared`, `other_environment`), `not_ours`, `allow_access`                                                                                                                                                                                                               |
| `POST import`                  | `{ fileId, resourceKey? }`          | `{ app, itemId, url }`, made in the person's own space; `400`, `404`, `413`, `502`                                                                                                                                                                                                                                    |

A route but `config` answers `503` when not configured, then `401` without an account token.
Who runs a space is asked of the index on each of its own routes (`GET /app/teams/:id/drive?person=`). `marks` takes the
spaces from the token and asks the same (`spaceStanding`) for each synced one it calls them an admin of, My Work's owner
aside, before waking an object (`standingNow`): `503 team_unavailable` when any can't be learnt. `open` and `import` read
it from the token's spaces, and the object answers only whoever connected it.

### Service routes

| Route                                                                        | Caller   | Auth                        | Answers                                                                                                                                                                     |
| ---------------------------------------------------------------------------- | -------- | --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /app/changes` `{ teamId, at, itemIds?, full? }`                        | index    | `Bearer DRIVE_KEY_INDEX`    | `204` after `signal` (ids that aren't ids ignored); `400`; `401`                                                                                                            |
| `POST /app/people/:personId/leaving` `{ spaces, reason, actorId, leaving? }` | accounts | `Bearer DRIVE_KEY_ACCOUNTS` | `{ stopped: [{ space, folderName }] }` once each is stopped (at most 100 spaces), the same again for the same `leaving`; `400`; `401`; `503` when an object is out of reach |

### Calls out

- **Index** (`INDEX` binding, base `https://index/api/index`, else `INDEX_URL`): `Bearer INDEX_KEY_DRIVE`,
  `X-Index-App: drive`, `X-Index-Person: <who connected it>` and `X-Index-Drive-Team: <space>`; items, folders and trash,
  read only. `GET|PUT|PATCH|DELETE /app/teams/:id/drive` for the space's flag, its audit rows, who runs it and its plan;
  `GET /app/drive/spaces?ids=` for which spaces have one.
- **Apps** (`APP_ORIGIN_<APP>`, `Bearer DRIVE_KEY_<APP>`, 20 s): `GET /api/internal/items/:id/export?format=file`
  (`200` with an `ETag` version, `404` skipped), `?format=svg` (thumbnail), `POST /api/internal/items/import` (`201
{ id }`, `400`, `413`).
- **Google** (10 s per call): OAuth code exchange, refresh, revoke, the account id; Drive files, changes, and stop (an
  old channel's).

## Data and persistence

The object's SQLite (`new_sqlite_classes = ["DriveMirror"]`, migration `v1`), made on first write; reads check
`sqlite_master` first, so a signal for someone not connected writes nothing.

| Table                    | Key              | Columns                                                                                                                                                                                                                                                                          |
| ------------------------ | ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `drive_connection`       | `id = 1` (CHECK) | `person_id` (the space's key), `sealed_refresh`, `google_account`, `connected_at`, `status`, `root_id`, `root_name`, `page_token`, `backoff_level` (0), `backoff_error_at`, `last_pass_at`, `last_synced_at`, `syncing` (0), `progress_done`, `progress_total`, `flush_next` (0) |
| `drive_items`            | `(kind, id)`     | `app`, `drive_file_id` UNIQUE, `name`, `parent_id`, `trashed`, `md5`, `head_revision_id`, `local_name`, `mirrored_updated_at`, `content_written_at`, `seen_updated_at`                                                                                                           |
| `drive_failures`         | `id`             | `at`                                                                                                                                                                                                                                                                             |
| `drive_picture`          | `id`             | `app`, `name`, `folder_id`, `updated_at`, `created_at`, `trashed_at` (null: live): the last picture read                                                                                                                                                                         |
| `drive_picture_state`    | `id = 1` (CHECK) | `read_at`, `full_at` (0: stale, the next read is whole)                                                                                                                                                                                                                          |
| `drive_picture_read`     | `id = 1` (CHECK) | `started_at`, `items_cursor`, `items_done`, `folders_cursor`, `folders_done`, `trash_cursor`, `trash_done`: a whole read in progress (none: none)                                                                                                                                |
| `drive_picture_next`     | `list`, `id`     | `row` (the row as JSON): the pages a whole read in progress has read so far, by list (`items`, `folders`, `trash`)                                                                                                                                                               |
| `drive_picture_rechecks` | `id`             | `at` (when the signal came): an item the index's signal named, moved or deleted for good, which the next read takes in on its own (at most 11 rows)                                                                                                                              |
| `drive_team`             | `id = 1` (CHECK) | `team_id` (the space), `connected_by`, `connected_by_name`, `folder_name`, `paused_reason` (`admin_left` \| `revoked` \| `plan` \| `admin` \| null)                                                                                                                              |
| `drive_stopped`          | `id = 1` (CHECK) | `reason` (`left` \| `closed`): why the last sync ended, until one is connected; `leaving` (accounts' opaque id of the leaving that stopped it, or null) and `folder_name`, for a repeated ask                                                                                    |

`putRow` first deletes any other row naming the same Drive file. The alarm is the object's one alarm. The access token
lives only in memory. `drive_connection` also has `pending_*`, `channel_*` and `picker_*`, and `drive_items` `notice` and
`notice_parent_id`: written by the service before syncs belonged to spaces, kept on new objects for a rollback to it
(`store-schema.ts` says when they can go) and holding something only on an object made then, where `takeLeftovers` and
`earlierPlanPause` (`paused_reason`, on those objects alone) read them. Sealed tokens are `v1.<iv>.<ciphertext>`, AES-GCM under `DRIVE_TOKEN_KEY`, a 12-byte IV, the
space's key as additional data. The consent `state` is HMAC-SHA256 under an HKDF-derived key
(`liveworkspace drive state`); the state expires in 10 minutes and carries
`{ sub, redirectUri, returnTo, team: { teamId, folderName }, exp, nonce }`.

### One connection a space

- **The claim.** `connect` first, with no await before it: a `drive_team` row naming another admin, or a live in-memory
  claim (`{ by, until }`, until `now + DRIVE_STATE_TTL_MS`) by another, is `team_already_connected`; else the claim is
  taken, and released in a `finally`.
- **Tags.** `PassState.extraProperties` adds `lwTeam` to every file and folder a pass makes.
- **Pro at the routes.** `state`, `connect` and a rename refuse `team_needs_pro` when the index answers
  `included: false`; a connect is `team_unavailable` when it is null. A Check now on Free answers the connection and runs
  no pass. Pausing and disconnecting are always allowed.
- **Which reason shows** (`pauseReason`): needing a reconnect first, then an admin's pause, then the plan's, read from the
  tier now.
- **The index's side.** `driveIncluded(env)` (`apps/index/src/drive.ts`): the `confirmedEntitlement`'s `driveSync` of the
  space's payer (`p:<owner>` for a My Work not converted yet, else `t:<id>`), `true` with Pro off, `null` when `'unknown'`.

## Errors and edge cases

| Case                                       | Behaviour                                                                                   |
| ------------------------------------------ | ------------------------------------------------------------------------------------------- |
| `DRIVE_TOKEN_KEY` set but not 32 bytes     | not configured; `drive: key-invalid` once per isolate                                       |
| A key naming another space                 | refused, `space-mismatch`                                                                   |
| The index list longer than 100 pages       | the pass throws; nothing binned                                                             |
| Page token rejected                        | restart from now and adopt                                                                  |
| Root deleted in Drive                      | rows cleared; a new root next batch                                                         |
| A file deleted in Drive the mirror updates | re-created where it belongs                                                                 |
| Item moved into a team or purged           | its file to Drive's bin, row kept (the index can't tell which)                              |
| A pass past 800 subrequests                | stops cleanly, continues in 1 s; after 3 with no progress, in the write interval            |
| Index flag write fails                     | logged; the fallback check covers it                                                        |
| The mirror's Durable Object out of reach   | `503 storage_unavailable`, never `502 google_failed`; logged `[durable-object] unavailable` |
| Anything else a route throws               | `500 internal_error`, logged `api error route=<route words>`                                |
| Leaving while a pass writes                | the request in flight is waited for, no other starts, then the answer                       |
| Accounts can't reach the service           | `503 drive_unavailable`: the person is kept in, the account kept open                       |
| The index can't say who runs a space       | the pass fails before any write and tries again                                             |

## Security and trust

- Only account tokens reach a mirror (`claims.kind === 'account'`); each space's route asks
  the index who runs it now; service calls carry their own keys, compared in constant time.
- A root counts only when the person owns it (anyone can tag and share a folder). `returnTo` must be liveworkspace's
  or an app's origin in this environment, http(s), no userinfo, at most 2,048 characters.
- Refresh tokens are sealed at rest and bound to the space; consent always asks (`prompt=consent`), so a refresh
  token comes back. A grant is revoked only when its account closes: the same Google account may carry another space's sync.
- Logs carry ids and error kinds (name, status, reason, kind), never names, addresses or messages.

## Performance and limits

Per invocation: 800 subrequests (`DRIVE_PASS_SUBREQUEST_BUDGET`), counted before each request; `cpu_ms = 120000`. Per
pass: 40 writes. Thumbnails: 440 px long side, at most 2,000,000 bytes, resvg
loaded on first use. Uploads over 5 MiB go resumable. Marks: at most 20 spaces a read.

## Observability

Every line is `drive: <step>` with ids. `driveLog`: `route <name>`, `connect`, `disconnect`, `stopped`, `leaving`,
`paused`, `resumed`, `plan-paused`, `plan-resumed`, `moved-to-space` (space, items, root), `channel-stopped`, `revoke`,
`check`, `rename`, `root-found`, `root-created`, `pass`, `budget-spent`, `read-back`, `adopt-existing`, `outbound`,
`recreated`, `deferred`, `export-missing`, `open-with`, `open-with-imported`. `driveWarn`: `key-invalid`,
`space-mismatch`, `connect exchange-failed`, `flag-failed`, `admin-left`, `move token-unreadable`, `move-failed`,
`token unreadable`, `token invalid_grant`, `revoke-skipped token_unreadable`, `channel-stop-failed`, `root-missing`,
`rename-failed`, `backoff`, `pass-failed`, `pass-stalled`, `alarm-failed`, `page-token-rejected`, `adopt-ambiguous`,
`outbound-failed`, `thumbnail-failed`, `import-refused`, `import-download-failed`, `<route>-failed`.

## Testing

| Test                                                                            | Pins                                                                                                                                                                                                       |
| ------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/drive/src/routes.test.ts`                                                 | config off and on; every route by role (admin, member, someone out, a guest); connecting through the routes; pause; marks over several spaces; open and import; the index's and accounts' calls            |
| `apps/drive/src/mirror/move.test.ts`                                            | the move: same folder, same files, nothing uploaded or binned; done twice, cut short, called at once; its pauses; an unreadable token; what two-way sync left; undone                                      |
| `apps/drive/src/mirror/leaving.test.ts`                                         | nothing reaches a leaver's Drive after the answer: a pass half way, a request in flight, a queued alarm, a connect in flight; a member or a stranger leaving changes nothing; another admin connects after |
| `apps/drive/src/mirror/older-index.test.ts`                                     | an index deployed before this service: unknown, tried again, carrying on once the new one answers                                                                                                          |
| `apps/drive/src/mirror/rollback.test.ts`                                        | the earlier service's statements on a new object's tables                                                                                                                                                  |
| `apps/drive/src/mirror/mirror.test.ts`                                          | connecting, reconnecting, disconnecting, Check now, marks, Open with                                                                                                                                       |
| `apps/drive/src/mirror/team.test.ts`                                            | the one-connection rule, the folder, one way, the gate, pausing, Pro, rename                                                                                                                               |
| `apps/drive/src/mirror/{pass,budget,picture}.test.ts`                           | the first copy; outbound; cadence; the meter; stalls; the kept picture and whole reads over several passes                                                                                                 |
| `apps/drive/src/{consent,http,index-api,livehuddle}.test.ts`                    | `safeReturnTo`; the answers; the index's client; a Space's file                                                                                                                                            |
| `apps/index/src/drive.test.ts`                                                  | the service's reach in a space, the flags, who runs it, the change signal and the items it names                                                                                                           |
| `apps/accounts/src/leaving.test.ts`                                             | the order (stopped, then out), a refusal keeping them in, each way of leaving, the emails                                                                                                                  |
| `packages/drive/src/**/*.test.ts`                                               | the planners, sealing, state, the Drive and OAuth clients, back-off, the browser client, the cadence, formats and names                                                                                    |
| `packages/explorer/src/drive/*.test.ts*`, `teams/page/team-drive-card.test.tsx` | the marks, the icon, the pill and the card, by role and state                                                                                                                                              |
| `apps/site/lib/drive/*.test.ts`, `apps/site/components/drive/*.test.tsx`        | each wait screen's steps, slow after 8 s, the way back, every answer's screen                                                                                                                              |

## Constants and configuration

| Constant                                              | Value            | Used by                                |
| ----------------------------------------------------- | ---------------- | -------------------------------------- |
| `DRIVE_STATE_TTL_MS`                                  | 10 min           | consent `state`                        |
| `DRIVE_PASS_DEBOUNCE_MS`                              | 30 s             | `signal`                               |
| `DRIVE_ITEM_MIN_WRITE_INTERVAL_MS` / `_MAX_MS`        | 5 min / 30 min   | content writes                         |
| `DRIVE_FALLBACK_CHECK_MS`                             | 30 min           | the longest between passes             |
| `DRIVE_MARKS_SPACES_MAX`                              | 20               | `marks`, `open`, `import`              |
| `LEAVING_SPACES_MAX` (`app-routes.ts`)                | 100              | one `leaving` call                     |
| `TIMEOUT_MS` / `TRIES` (accounts' `drive-leaving.ts`) | 20 s / 2         | the call before someone leaves         |
| `DRIVE_FALLBACK_CHECK_MAX_MS`                         | 6 h              | back-off ceiling                       |
| `DRIVE_CHECK_MIN_GAP_MS`                              | 30 s             | `check`; a failed alarm's retry        |
| `DRIVE_PASS_MAX_WRITES`                               | 40               | outbound batch                         |
| `DRIVE_PASS_CONTINUE_MS`                              | 1 s              | the next batch                         |
| `DRIVE_PASS_STALLS_MAX`                               | 3                | stalled passes before slowing          |
| `DRIVE_PASS_SUBREQUEST_BUDGET`                        | 800              | `SubrequestMeter`                      |
| `DRIVE_CHANGES_PAGE_SIZE`                             | 1000             | `listChanges`                          |
| `DRIVE_BACKOFF_CALM_MS` / `_MAX_LEVEL`                | 1 h / 5          | back-off                               |
| `DRIVE_TOKEN_RENEW_BEFORE_MS`                         | 1 min            | `TokenSource`                          |
| `DRIVE_SLOW_STEP_MS`                                  | 8 s              | a wait screen's slow line              |
| `DRIVE_MULTIPART_MAX_BYTES`                           | 5 MiB            | uploads                                |
| `DRIVE_IMPORT_MAX_BYTES`                              | 32 MiB           | import                                 |
| `DRIVE_THUMBNAIL_PX` / `_MAX_BYTES`                   | 440 / 2,000,000  | thumbnails                             |
| `GOOGLE_CALL_TIMEOUT_MS`                              | 10 s             | Google calls                           |
| `DRIVE_LIST_PAGES_MAX`                                | 100              | `everyPage`                            |
| `drivePicturePagesPerPass` (`picture.ts`)             | budget / 4 (200) | pages of a whole read in one pass      |
| `DRIVE_PICTURE_FULL_MS` (`picture.ts`)                | 10 min           | the longest between whole reads        |
| `DRIVE_PICTURE_SLACK_MS` (`picture.ts`)               | 5 min            | a read of what changed looks back      |
| `DRIVE_PICTURE_RECHECKS_MAX` (`picture.ts`)           | 10               | items out of the Trash read one by one |
| `DRIVE_NAME_MAX` / `LOCAL_NAME_MAX`                   | 1024 / 200       | names                                  |
| `DOOR_TIMEOUT_MS` (`app-doors.ts`)                    | 20 s             | the apps' doors                        |
| `MAX_BODY_BYTES` (`http.ts`)                          | 16 KiB           | `readObject`                           |
| `OUTBOUND_OP_COST`                                    | 6                | the meter's headroom                   |
| `RETURN_MAX` (`consent.ts`)                           | 2048             | `returnTo`                             |

| Setting            | Production                                                                                                                                                | Staging                                |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| Name               | `liveworkspace-drive`                                                                                                                                     | `liveworkspace-drive-staging`          |
| Route              | `www.liveworkspace.app/api/drive*`, `liveworkspace.app/api/drive*`                                                                                        | `staging.liveworkspace.app/api/drive*` |
| `ENVIRONMENT`      | `production`                                                                                                                                              | `staging`                              |
| `GOOGLE_CLIENT_ID` | one OAuth client for both                                                                                                                                 | the same                               |
| `DRIVE_PUBLIC_URL` | `https://liveworkspace.app` (kept bare: it is stamped on every mirrored file and root folder)                                                             | `https://staging.liveworkspace.app`    |
| `ACCOUNTS_URL`     | `https://www.liveworkspace.app`                                                                                                                           | `https://staging.liveworkspace.app`    |
| `INDEX_AUDIENCES`  | the five apps' `/api` origins                                                                                                                             | their staging origins                  |
| `APP_ORIGIN_<APP>` | `https://www.livediagram.app`, `https://www.liveplanner.app`, `https://www.livedocuments.app`, `https://www.livedesign.app`, `https://www.livehuddle.app` | their staging origins                  |
| Service `INDEX`    | `liveworkspace-index`                                                                                                                                     | `liveworkspace-index-staging`          |
| Durable Object     | `DRIVE_MIRROR` → `DriveMirror`                                                                                                                            | the same                               |
| `[limits] cpu_ms`  | 120000                                                                                                                                                    | (top level)                            |
| Secrets            | `GOOGLE_CLIENT_SECRET`, `DRIVE_TOKEN_KEY`, `INDEX_KEY_DRIVE`, `DRIVE_KEY_INDEX`, `DRIVE_KEY_ACCOUNTS`, `DRIVE_KEY_<APP>`                                  | the same                               |

Locally (`.dev.vars.example`): `ENVIRONMENT=development`, `localhost:3000` for liveworkspace, the index on
`localhost:8793`, the five routers on 3100 to 3500, `dev-…` keys; the Google values blank (Drive off).

## Assets and external resources

Google OAuth and the Drive v3 API;
`@liveworkspace/render-png` for thumbnails; the `INDEX` binding and the apps' doors.

## Defaults ledger

- `DRV1`: the staging Worker inherits the top-level `[limits] cpu_ms`; wrangler does not repeat it per environment.

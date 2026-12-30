# Start a Call Here: blueprint

Derived from [item-calls.md](../item-calls.md). The spec decides; this file adds engineering precision. Nothing here is
a new Worker, queue or binding: the editors already reach the index, the index already calls each app's internal doors
with the app's key (livehuddle's template door, its new `call` door, every app's `source-changed` door), and
livehuddle's rooms already push to the index with its key. The index gains one D1 migration (`0031_item_calls.sql`),
a second for Calls Spaces (`0033_item_calls_spaces.sql`, below) and a third for Spaces made by Call
(`0036_item_calls_made.sql`, below).

## Flow

```
item's editor: Call ── the Start a Call popover (where: A New Meeting, A New Space or a Space)
   └─ Start Call ── window.open('', 'lw-call-<item>') (an empty tab, named) ──┐
   └─ POST /api/index/items/:item/calls {} ─▶ index (person, account)            │
        limiter `item-call:<person>`; loadItem(view) as the person (share code)  │
        a live call for the item? → answer it (started: false)                  │
        else livehuddle POST /api/internal/items/from-template                   │
             {owner, folderId: null, name: "<title> Call", template: team-pod}   │
             share_links row (participate) on the Space                          │
             livehuddle POST /api/internal/items/:space/call {callId}            │
             INSERT item_calls → 201 {call, started: true}                       │
   tab.location = call.link ◀────────────────────────────────────────────────────┘

livehuddle room: hello / tab-focus / close ── 1.5 s settle ─▶ PUT /app/items/:space/call-people {people, names}
   index: UPDATE item_calls (people, names ∪, live_at / ended_at) ─ count changed? ─▶ the item's app
   POST /api/internal/items/:item/source-changed {app: livehuddle, itemId: space, sheetIds: [], calls: true}
   the item's room broadcasts `source-changed`; each open editor reads GET /items/:item/calls again
```

## Wire (`@liveworkspace/index-client`, src/item-calls.ts)

| Shape             | Fields                                                                                                                                                                          |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ItemCall`        | `id`, `spaceId` (null once its Space is purged), `link` (the Space's Participant link, `''` with no Space), `people`, `names`, `startedAt`, `endedAt` (null while live), `live` |
| `ItemMeeting`     | `ItemCall` and `summary: {title, link} \| null`, `plan: {id, title, link} \| null`, `you` (the reader hosted it), `spaceGoes?: true` (deleting it moves its Space to the Trash) |
| `ItemCallsRead`   | `{live: ItemCall \| null, meetings: ItemMeeting[], canDelete?: boolean}` (the reader may delete its meetings; an older index sends none, read as no)                            |
| `ItemCallStart`   | `{call: ItemCall, started: boolean, fallback?: 'unavailable' \| 'busy'}` (the Calls Space was skipped, and why)                                                                 |
| `ItemCallAsk`     | `{space?: id}`: the start's body, the person's Calls Space when they chose one                                                                                                  |
| `SpaceCall`       | `{id, item: {app, id, title, link}, host: boolean, chosen: boolean (held in a Calls Space: End Call), live, names, startedAt, summary, summaryDefault: {id, title} \| null}`    |
| `CallPeoplePush`  | `{people: number, names: string[]}`: livehuddle's room's push                                                                                                                   |
| `CallSummaryAsk`  | `{knowledgebase: id, title, body, attempt?}`                                                                                                                                    |
| `CallInviteAsk`   | `{people: id[]}` (1 to `ITEM_CALL_INVITES_MAX`)                                                                                                                                 |
| `InboxCallInvite` | `{id, app, itemId, itemTitle, itemTeamId, byName, at, live}`, in `InboxResponse.calls`                                                                                          |

- `SourceChange` gains `calls?: true`; `app` may then be `livehuddle` and `sheetIds` and `cards` empty.
  `readSourceChange` takes it.
- `readItemCallAsk` (an empty or absent `space` is none; a malformed one is null, 400; `meeting: true` is a
  new-Meeting call, any other `meeting` or `meeting` with a `space` is null, 400), `readCallPeoplePush`,
  `readCallSummaryAsk`, `readCallInviteAsk` check a body; anything over a cap or of the wrong
  type is null. Names are trimmed, cut at 80 characters, blanks dropped, at most `ITEM_CALL_NAMES_MAX`.
- `itemCallTabName(itemId)` is `lw-call-<id>` (the call's tab); `itemTabName(itemId)` is `lw-item-<id>` (the item's).
- `@liveworkspace/index-client/browser` `call-tabs.ts`: `namedTab`, `isBlank`, `sendTab` (the opener cut; a share
  link (`?s=`) goes through its app's `/api/auth/silent?return=` first, `viaSilentSignIn`),
  `focusOrOpen(name, url)` and `nameItemTab(itemId)`, shared by the workbench, the Explorer's Inbox and livehuddle.
- Constants as the spec's Limits table, plus `ITEM_CALL_START_GRACE_MS` (120,000: a call nobody has joined yet still
  counts as the item's call, so two quick presses never make two), `ITEM_CALL_TEMPLATE` (`document-room`, Work Tracker 1427; the start sends `screen: {app, itemId, name}` with it), and
  `ITEM_CALL_NAME_SUFFIX` (" Call"). `CALL_SCREEN_APPS`: the apps whose items a Screen can show; `screen` is sent for
  those alone, as the door refuses any other.
- `call-rooms.ts` (Work Tracker 2073): `CALL_ROOMS` (`{kind, name, line, screen}`), `CALL_ROOM_SETTING` (`callRoom`),
  `CALL_ROOM_DEFAULT` (`team-pod`), `CALL_ROOM_FALLBACK` (`blank-session`), `callRoomOf(value)` (anything unknown is the
  default) and `readCallRoom(prefs)`. A new-Meeting ask always holds a `room`.
- `CALL_SPACE_SETTING` (`callSpace`, the `all` scope's key), `CALL_SPACES_LISTED` (200), `CALL_SPACE_LINK_DAYS` (7),
  `readCallSpaceSetting(prefs)` (a stored id, else null), `CALL_SPACE_MEETING` (`@meeting`, A New Meeting for Each
  Call: never an id, so `readCallSpaceSetting` reads it as null), `readCallPlace(prefs)` (a stored id; null for the
  stored `''`, A New Space for Each Call; else `CALL_SPACE_MEETING`, the default since Work Tracker 2032, for an unset
  key, `@meeting` or any other value), the `CallPlace` the popover and Settings hold, and `isCallPlaceChosen(prefs)`
  (true for a stored `''`, `@meeting` or id: the person picked it, which the popover's badge says).
- `IndexClient.startItemCall(itemId, share, place, attempt, room)`: `place` `CALL_SPACE_MEETING` sends
  `{meeting: true, room}`, an id
  `{space}`, null `{}`.
- `IndexClient.keepCallSpace(spaceId)` (`POST /items/:space/call/keep`, 204): the Space chosen as the Calls Space
  loses the made-by-Call mark.
- `IndexClient.endSpaceCall(spaceId, share?)` (`POST /items/:space/call/end`, 204): End Call.
- `IndexClient.deleteMeeting(itemId, meetingId, share?)` (`DELETE /items/:id/calls/:call`, 204): Delete Meeting.
- `IndexClient.startItemCall(itemId, share?, space?)` (sends `{space}` only when given), `IndexClient.itemCalls(itemId, share?)`, `IndexClient.spaceCall(spaceId,
share?)`, `IndexClient.sendCallSummary(spaceId, ask)`, `IndexClient.callInvitePeople(spaceId, share?)` (`GET
/items/:space/call/people`: `{teamId, people}`, who Invite may name), `IndexClient.inviteToCall(spaceId, ask)`;
  `IndexAppClient.callPeople(spaceId, push)`.

## The index (liveworkspace/apps/index)

```
src/item-calls.ts         POST|GET /items/:id/calls, GET /items/:space/call, POST /items/:space/call/summary,
                          POST /items/:space/call/invite
src/item-call-end.ts      POST /items/:space/call/end (End Call); `letGo`, `endedForGood`, `clearRoomMark`
src/item-call-delete.ts   DELETE /items/:id/calls/:call (Delete Meeting); `mayDeleteMeetings`
src/item-call-people.ts   PUT /app/items/:space/call-people (livehuddle's room), the signal to the item
src/item-call-reads.ts    rows to wire: ItemCall, ItemMeeting (with the reader's access to the page and the plan)
src/item-call-sweep.ts    the quarter-hourly run: ended calls' Spaces made by Call to the Trash; `keepMadeSpace`
src/items/trash.ts        an item into the Trash, as DELETE /items/:id and the sweep both do it
migrations/0031_item_calls.sql
migrations/0033_item_calls_spaces.sql   space_id no longer UNIQUE, `chosen`, INDEX (space_id, started_at DESC)
migrations/0036_item_calls_made.sql     space_id NULL (ON DELETE SET NULL), `made`, partial INDEX (ended_at) WHERE made = 1
```

### Tables

```
item_calls (id TEXT PK 'ic_'+20, item_id → items CASCADE, space_id NULL → items SET NULL, host_id,
            share_code → share_links SET NULL, people INT, names TEXT (JSON array), started_at, live_at NULL,
            ended_at NULL, summary_item_id → items SET NULL, summary_link, summary_title, plan_id → items SET NULL,
            updated_at, chosen INT 0|1 (held in the host's Calls Space), made INT 0|1 (its Space made by Call, to the
            Trash when the call ends))
  INDEX (item_id, started_at DESC)
  INDEX (space_id, started_at DESC)  -- a Space's call: its newest row
  INDEX (host_id)  -- the account purge
  INDEX (ended_at) WHERE made = 1  -- the sweep: only rows still marked, so it stays small
item_call_invites (id TEXT PK 'ci:'+sha256(call, person), call_id → item_calls CASCADE, person_id, by_name, at)
  INDEX (person_id, at DESC)
```

A call is **live** when `ended_at IS NULL AND (people > 0 OR started_at >= now - ITEM_CALL_START_GRACE_MS)`.

A Space's call is its newest row (`ORDER BY started_at DESC LIMIT 1`): a Space made for one item has one row, a Calls
Space one a call. `0033_item_calls_spaces.sql` rebuilds `item_calls` without the `UNIQUE` on `space_id` (SQLite can't
drop it in place), the way `0026_items_liveknowledge.sql` rebuilt `items`: `item_call_invites`, its one child, is
copied aside and dropped first, then made again and refilled, every row kept, all in D1's one transaction; every
existing row is `chosen = 0`. `item-calls-spaces-migration.test.ts` runs it over a database with rows in both tables.

`0036_item_calls_made.sql` rebuilds it once more the same way (SQLite can't change a foreign key in place): `space_id`
becomes nullable, `ON DELETE SET NULL`, so a meeting outlives its Space's purge; `made` is added, `0` on every
existing row (no backfill: a Space made before it is left alone); the partial index serves the sweep.
`item-calls-made-migration.test.ts` runs it over a database with rows in both tables.

### Routes

- `POST /items/:id/calls`: `sender` (an account in person, not a delegate); `overRunLimit('item-call:<person>')`;
  `loadItem(view)` with the caller (their share code counts); the item's app is not livehuddle (400
  `not_for_spaces`), not trashed or archived (404). The live call, if any, is answered with `started: false`. Else the
  Space is made through `callAppForJson(livehuddle, '/items/from-template', …, KIT_CREATE_TIMEOUT_MS)`, checked to be
  the person's and livehuddle's (`getItemRow`), linked (`share_links`, level `participate`, never expiring), marked
  (`callApp(livehuddle, POST, /items/:space/call, {callId})`, a failure logged: the call works, its count never moves),
  and inserted with `made = 1`. A failure to make the Space is 503 `call_unavailable`. `attempt?` in the body
  ([send-to.md](send-to.md) "One item an attempt") names the Space, so a start pressed again finds it; two tries at once
  share it, and the one that comes second takes back only its own link.
  With `space` in the body (`readItemCallAsk`, malformed 400), and no live call: the Space is `loadItem(edit,
{manage: true})` as the person with no share code, livehuddle's, not trashed or archived; anything else answers the
  default path with `fallback: 'unavailable'`. Its newest row live → the default path with `fallback: 'busy'`. Else
  one batch: every earlier row of the Space still open is ended and let go (`ended_at`, `people = 0`, `space_id =
NULL`); the call link is the Space's newest `participate` link that a call row names (`share_links` by `item_id`,
  `EXISTS` a row with that `share_code`, so it is found after its call let go), its `expires_at` moved to now +
  `CALL_SPACE_LINK_DAYS` (`expiry` `week`), else a new one so; every row of the Space loses `made`; the row is
  inserted with `chosen = 1`. Then the room is
  marked, as for a made Space. 201 `{call, started: true}`. Without `space`, nothing above runs: the default path is
  the same statements as before.
  With `meeting: true` (Work Tracker 1937): the default path, its template the ask's `room` with
  `opensAs: 'meeting'`, and `screen` where that room has one; the same row (`made = 1`), link and mark. The start's log line carries
  `meeting: true`. An index from before ignores `meeting` and makes A New Space.
- `item-call-room.ts` `makeCallRoom(env, room, asked)` makes it: the room under `CALL_ROOM_TIMEOUT_MS`, then on any
  failure but a 409 (the id is another's) `CALL_ROOM_FALLBACK` with the same `newId` and no `screen`, with one warning
  logged. The door answers the Space an id already made (`resumed`), so a late first answer is never a second Space.
- **Two presses at once** (`NO_LIVE_CALL`): the call's row is inserted only while the item still has no live call (and,
  in a Calls Space, the Space has none), asked in the `INSERT` itself. A press that lost writes nothing else: the Space
  made for it is purged, and it answers the other press's call, `200 {call, started: false}` (503 `call_unavailable`
  when that one is over already). In a Calls Space taken by another item's call meanwhile, it is `fallback: 'busy'`.
- **Through a public link** (`access.public`, the Community's): `POST /items/:id/calls` is 404, `GET /items/:id/calls`
  answers `{live: null, meetings: []}`, `GET /items/:space/call` `{call: null}`, `summary` and `end` 404, and `people`
  and `invite` 403 (a public link is `view`). None of a call's rows leave the index.
- `GET /items/:id/calls`: `loadItem(view)` with the caller (a guest with the link included); the newest
  `ITEM_CALLS_READ_MAX` rows; the summary's knowledgebase and the plan checked with the reader's own access (at most
  `ITEM_CALL_CHECKS_MAX` distinct items, each `loadItem(view)` with no share code), shown only where it opens.
- `DELETE /items/:id/calls/:call` (Delete Meeting, Work Tracker 2060): `loadItem(view)` with the caller, their share
  code included, then `edit` on the whole item, so an Editor through a link may, a guest too; a delegate and a one-tab link 403; a public link 404; the
  item in the Trash or Archived 404. `mayDeleteMeetings(loaded, person)` is that rule, and what the read's `canDelete`
  answers. The row is read by `id` and `item_id` (none: 404 `meeting_gone`, another item's meeting included); a live
  one is 409 `meeting_live`. Then:
  1. `trashEndedSpace` (item-call-sweep.ts, the sweep's own move for one call, its cutoff now rather than the grace
     ago): the Space made by Call to the Trash, if the row is still marked, has been live and is empty. Before the
     delete, as its checks read the row.
  2. `DELETE FROM item_calls WHERE id = ? AND item_id = ? AND NOT (<live>)`. Its invites cascade. No row deleted:
     409 `meeting_live` when it is still there, else 404 `meeting_gone`.
  3. In `waitUntil`: the item told (`tellItemCalls`, its `itemId` the Space's id, or the call's own once it has none),
     and, when the row was the Space's newest, the room's mark cleared (`clearRoomMark`). An older row of a Space now
     in another call clears nothing.

  No limiter: each delete takes a row that is there, and tidying a list of accidents is many in a row. No migration:
  `item_calls` and its cascade are as they were. Call minutes are the subscription service's and the room's
  (livehuddle `call-meter.ts`), which know no meeting, so none come back. Logged `[index] meeting deleted`.

- `GET /items/:space/call`: the Space's newest row first (one indexed read; none answers `{call: null}`), then
  `loadItem(view)` on the Space with the caller. A row `endedForGood` (below) is let go there and then and answers
  `{call: null}`. `chosen` is the row's `chosen = 1`. `summary` only for a reader who can open its whole
  knowledgebase (`openable`, as the item's read). `summaryDefault` only for the host: the knowledgebase connected to the
  item (`connections` either way, the target's app liveknowledge, not trashed), else the newest liveknowledge item in
  the item's team the host can edit.
- `GET /items/:space/call/people`: an account at `participate` or above on the Space (as invite) who reaches the
  item; `{teamId, people}` from `approvalCandidates`.
- `POST /items/:space/call/summary`: the host alone (`host_id`), limiter; the knowledgebase `loadItem(edit)` as the
  host through the cross-app step (`takeTargetedStep` in automation-steps.ts, factored out of `pushAutomationStep`)
  with a `kb_page` step `{target, title, body}` and an attempt's `newIds` ([write-up.md](write-up.md) "Pressed again"), rule `{id: 'call-summary', name: 'Meeting Summary'}`, from `{title:
<item title>, url: <the item's address>}`. On `ok`, the row keeps the page's link and title, and the item is told.
- `POST /items/:space/call/invite`: an account in the call's Space at `participate` or above (a Viewer of the Space
  `403`, Work Tracker 1458) who reaches the item; limiter; each
  person must reach the whole item (`checkNameable` from approval-people.ts); one `item_call_invites` row each
  (`INSERT OR IGNORE`, so asking twice writes nothing new), `by_name` the inviter's token name.
- `PUT /app/items/:space/call-people` (livehuddle's key only, the Space livehuddle's): `UPDATE … RETURNING item_id,
people_before`; names merged in order, first come, at most `ITEM_CALL_NAMES_MAX`; `people > 0` sets `live_at` and
  clears `ended_at`; `0` sets `ended_at` once the call has been live (`live_at`), and on a call nobody has joined
  yet (the room's first push, as it is marked) ends nothing, so the start's grace holds. When the count moved, the item's app is told through `source-changed`.
  The Space's newest row takes it. A `chosen` row that has been live (`live_at`) and ended more than
  `ITEM_CALL_START_GRACE_MS` ago (`endedForGood`) is let go and answers 404 `call_ended`: a Calls Space's later use is
  not that item's call, and the room drops its mark on a 404. No row (a Space no call holds, or let go) is 404 too.
- **Letting go** (`letGo(db, callId, spaceId, now)`, Work Tracker 1544): one `UPDATE item_calls SET space_id = NULL,
people = 0, ended_at = COALESCE(ended_at, now), updated_at = now WHERE id = ? AND space_id = ? AND chosen = 1`. The
  row keeps `share_code`, its summary and plan; `callOf` reads it as a meeting with no Space. Only `chosen` rows are
  ever let go: a Space made by Call keeps its row for the sweep.
- `POST /items/:space/call/end` (End Call): an account in person (a guest 401 or 403 `sign_in_required`, a delegate
  403); the Space's newest row (none 404); not `chosen` → 409 `not_calls_space`; the person is the host (`host_id`)
  or `loadItem(edit)` on the Space with the caller passes, else 403; `letGo`; then, in `waitUntil`, the item told
  (`tellItemCalls`) and the room's mark cleared (`clearRoomMark`: `callApp(livehuddle, POST, /items/:space/call,
{callId: null})`, a failure logged `[index] call mark not cleared`). 204. Logged `[index] call ended`.
- `POST /items/:space/call/keep` (Settings › Calls choosing the Space): an account in person, `loadItem(edit,
{manage: true})` on the Space with no share code (its owner or its team's), livehuddle's; `UPDATE item_calls SET made
= 0 WHERE space_id = ?`; 204. Anything else as `loadItem` answers it.
- The mark is lost, in the same batch as the change, by `PATCH /items/:id` changing the title, folder, team or owner,
  by `POST /items/:id/archive`, by `POST /items/:id/restore` and by a start in the Space as a Calls Space
  (`keepMadeSpace(db, id)`, one indexed `UPDATE item_calls SET made = 0 WHERE space_id = ? AND made = 1`, run for
  any item: a non-Space matches nothing).
- The sweep (`sweepMadeSpaces`, `item-call-sweep.ts`, in the `*/15` cron after the webhooks): `SELECT` at most
  `ITEM_CALL_SWEEP_MAX` (50) rows `made = 1 AND live_at IS NOT NULL AND ended_at < now - ITEM_CALL_START_GRACE_MS
AND people = 0`, the Space livehuddle's, out of the Trash and Archived, the row the Space's newest, oldest end first.
  Each: `UPDATE items SET trashed_at = now, trash_reason = 'deleted' WHERE id = ? AND trashed_at IS NULL AND
archived_at IS NULL AND EXISTS (<the same row, still made, still ended past the grace, still empty>) RETURNING
owner_id, team_id`; a row back means it moved, and then one batch writes the `trashed` event (no actor) and
  `keepMadeSpace`, and `afterTrashed` tells livehuddle (`tellStanding`, trashed), the knowledgebases reading it, and
  the owner's Drive mirror, as `DELETE /items/:id` does. Logged `[index] call spaces trashed` with the count. A
  rejoin between the read and the move leaves the `EXISTS` false: nothing moves.
- Reads: `callOf` answers `live` only for a row with a Space; `liveCallOf` reads `space_id IS NOT NULL`; `spaceLink`
  is `''` with no Space.
- Send to Plan's `sendToPlan` (plan-sends.ts): when the source is a call's Space (its newest row), each card's description gains the
  line back to the item, and the row keeps `plan_id`; the item is told.
- Inbox (`inbox.ts`): `calls`, the reader's invites of the last `ITEM_CALL_INVITE_DAYS`, joined to the call and its
  item, the item out of the Trash, each `live` as above.
- Purges: rows cascade with the item; the Space's purge sets `space_id` (and, with its link, `share_code`) to null; `account-purge.ts` deletes a closed account's invites
  (`person_id`) and writes `deleted` over its `host_id`.

## Settings › Calls (`@liveworkspace/settings-ui`)

- `callSpace` is in `ALL_SETTING_KEYS` and `ACCOUNT_KEYS` (`@liveworkspace/settings/account` `CALL_SPACE_KEY`), so an
  editor's write sends it to `all` and its own Settings never shows it twice. `AccountSection.set` takes any stored
  value (`StoredValue`); A New Space for Each Call writes `''` (an empty choice, not a deleted key, so it overwrites
  the copy each editor merges under the account's), which `readCallSpaceSetting` and `readItemCallAsk` read as no
  Space and `readCallPlace` as null, A New Space; an unset key reads as the default, A New Meeting (Work Tracker 2032).
  `''` is all Default wrote from Work Tracker 1409 on, so accounts that picked a new Space keep it, with no migration. `ownToggleSetter` passes a non-boolean to its fallback.
- `account-panels/calls/`: `CallSpacePanel` (its own chunk, `accountPanels`' `renderCalls`), drawn in the account's
  **Calls** category (tile `calls`, cyan, a camera) only when the host hands a `callSpaces` door:
  `{list(): Promise<Item[] | null>, token(): Promise<string | null>, keep?(id): Promise<void>}`. Choosing a Space
  calls `keep` (`IndexClient.keepCallSpace`, best effort, a failure ignored), so a Space made by Call that becomes the
  Calls Space is kept; A New Space and A New Meeting call nothing. The editors' host (workbench
  `settings-panel-host.tsx`) lists with its `indexClient`, liveworkspace.app's with the Explorer's client
  (`workspaceToken`); both `listItems({app: livehuddle, view: all, limit: CALL_SPACES_LISTED})`, kept to `access ===
edit` and no `sharedVia` (`choosableSpaces`). Each preview is `GET /api/previews/items/:id?v=&appearance=` on the
  page’s own origin with the bearer, asked once its card comes within 200px of view (one IntersectionObserver for the
  panel, disconnected when it goes), each version once, at most 3 at once, as blob URLs revoked when the panel goes.
- A stored id not among the listed (with fewer than `CALL_SPACES_LISTED` listed) is **Unavailable**;
  `CALL_SPACE_MEETING` never is (`isUnavailable`).
- `CallSpaceChoice.value` is `readCallPlace(all)`. The panel's first card, **A New Meeting for Each Call**
  (`data-call-space="meeting"`, a violet tile with the grid glyph, "Default."), writes `CALL_SPACE_MEETING` and calls
  no `keep`; the second, **A New Space for Each Call** (`data-call-space="new"`, cyan with the plus), writes `''`.
- `callRoom` is in `ALL_SETTING_KEYS` and `ACCOUNT_KEYS` (`CALL_ROOM_KEY`). `CallRoomPanel` (its own chunk,
  `renderCallRoom`) is a second row of the category, `CALL_ROOM_ROW`; both panels draw `Choice`. Its pictures are
  `spacePreview(kind)` from `@liveworkspace/template-previews/space-preview`, moved there from livehuddle's previews,
  which draw the same ones; the host's CSS imports `preview-art-tile.css`. `CallSpaceChoice.room` names it beside A New
  Meeting for Each Call.

## Every editor's Call

- Call opens the Start a Call popover (`StartCallPopover.tsx`, its own lazy chunk, preloaded when the pointer comes
  over Call or it takes focus). Its open state, its anchor and `starting` live in `call-chooser-store.ts` (a
  module-level store, as the calls' store is), so the corner card's Call and the phone's Apps drawer tile open the same
  one, which `ItemCallHost` mounts. It is `ResponsivePopover` (`@liveworkspace/ui`: anchored under Call from `sm` up, a
  phone sheet below) with the anchor, and the shared `Dialog` phone sheet with none (the Apps drawer's tile, a phone
  held sideways); `HeroDialogHeader` with `meetingHeroArt`; `Button` secondary Cancel and primary Start Call in a
  `<form>`, so Enter submits.
- The rows are `listCallSpaces()` (the Settings host's read, `listItems({app: livehuddle, view: all, limit:
CALL_SPACES_LISTED})`) kept with `choosableSpaces` and previewed with `useSpacePreviews`, both from
  `@liveworkspace/settings-ui/call-spaces`. The last list is kept for the page and shown at once on the next open,
  read again behind it. The rows run A New Meeting (`data-start-call-row="meeting"`), A New Space
  (`data-start-call-row="new"`), then the Spaces. The chosen row starts as `readCallPlace(workbench.readPreferences())`
  (A New Space for null or `isUnavailable`; A New Meeting for `CALL_SPACE_MEETING`), its badge "Your Choice" when
  `isCallPlaceChosen`, else "Default" on A New Meeting); a change is the popover's state alone, never a settings write.
- Start Call calls `startCall(source, indexClient, chosen)` inside its submit handler, so `window.open` runs in the
  press before any await (popup blockers); `chosen` is `CALL_SPACE_MEETING` for A New Meeting, null for A New Space, which the index starts as the default
  whatever the setting says. `fallback` answers an info toast (`callFallbackWords`), the call opening all the same.
- Join (the pill, the drawer's Join Call) opens the live call at once, as before: nothing to choose.

## livehuddle

- `packages/index-app`: the internal door `POST /api/internal/items/:id/call {callId}` calls the app's `call` handler
  (absent: 404); `{callId: null}` clears it (`itemCall(id, null)`). livehuddle's handler asks the Space's room to keep
  the call's id (`ctx.storage.put('item-call', id)`), or to drop it.
- The room (`document-room/room-item-call.ts`): after `noteAttendance` on a hello, a tab-focus and a close, when the
  room holds a call id, counts the distinct presence keys of its sockets and their names, and arms one
  `setTimeout(ITEM_CALL_SETTLE_MS)`; when it fires, pushes `{people, names}` if it differs from the last pushed. A
  push that fails is told again by the room's alarm until it is taken, though the room was evicted meanwhile, and a
  count above none is checked every quarter of an hour (an empty Space has no next change to carry it).
- The editor: [Calls from other apps](../../../../livehuddle/docs/specs/012-collaboration/blueprints/calls-from-items.md).

## Every editor

- `packages/workbench/src/components/item-call/`: `ItemCallButton` (the Call button, and the pill only while
  `people > 0`, drawn in `EditorCornerActions`' `call` slot), `item-call-store.ts` (one read on mount, again on each
  `source-changed` frame with `calls` and when the tab comes back into view, aborted on unmount; no timer),
  `ItemCallHost.tsx` (names the open item to the store, names the tab, publishes the Meetings Tools row through the
  Tools door with a `view`, so Meetings is a Tools screen), `MeetingsScreen.tsx` (lazy, its chunk loaded on Meetings'
  first open behind `SkeletonRows`: the list grouped by day with `meetingDay`, the live call pinned, a meeting opened
  in place through `ToolViewContext.nest`, the Spaces' names from one `listCallSpaces()` read for an account, pages of
  `MEETINGS_PAGE` (50) rows added as a sentinel nears the scroller's foot, and the Start New Meeting footer, which runs
  `useItemCallAction()` with the button as the popover's anchor), `meeting-words.ts` (`meetingWhen`, `meetingDay`,
  `meetingTime`, `meetingLength`, `meetingWho`, `liveFor`) and livehuddle's Open Item draws an item's app by its logo
  (`livehuddle/apps/editor/components/item-call/ItemAppMark.tsx`).
- `MeetingDelete.tsx`: Delete Meeting in an opened meeting's foot, shown while the read says `canDelete` and the meeting
  is not live, so a call going live again takes the button and its question away. A `ConfirmPopover` beside the button,
  then `deleteMeeting` (item-call-store.ts): the index's 204 or `meeting_gone` drops the meeting from the store at once
  and reads the calls again; anything else throws and changes nothing. `MeetingsScreen` goes back to the list whenever
  the open meeting leaves the read, focus on the row that followed it (the one before it at the end, the list itself
  with none left); one this reader didn't delete says so in a toast, unless newer meetings pushed it past the read's cap.
- Each app passes `call={<ItemCallButton />}` to its corner card and mounts `ItemCallHost` beside `SendToPlanHost`.
  The button and host are the only call code in the item's tab; Meetings' screen loads on its first open.
- The item's tab names itself `itemTabName(itemId)` while the host is mounted, so Open Item in the call finds it.
- The Explorer's Inbox: a `CallInvite` entry under the `calls` filter (`k:<id>` key), its pane `CallInvitePane.tsx`
  (`itemCalls(itemId)` once on open; Join Call is `focusOrOpen(itemCallTabName(itemId), link)`), and a `call` notice.

## Tests

- Spaces made by Call (index, `item-call-sweep.test.ts`): a made Space whose call ended past the grace goes to the
  Trash with its event and its standing told; within the grace, never live, rejoined, a Calls Space, an unmarked
  Space (made before the mark), and a made Space renamed, moved, archived, restored, chosen (keep) or started in as a
  Calls Space are kept; a rejoin between the read and the move keeps it; a purged Space leaves the meeting with its
  summary and plan, and the next Call makes a new Space; keep is the owner's or team's alone.

- Deleting (index, `item-call-delete.test.ts`, Work Tracker 2060): the owner, a teammate, an Editor link's account and
  its guest delete a meeting somebody else started; a Participant, a Viewer, a one-tab Editor, a stranger, nobody, a
  delegate and the Community are refused, nothing written; a live call, one in its start's grace and one rejoined
  mid-delete stay; only that meeting's row and invites go, every other row of the index the same before and after; the
  summary's knowledgebase and the plan stay; a Space made by Call goes to the Trash and one kept, never joined or
  chosen stays; the room's mark is cleared for the Space's newest call alone; the item's editors are told.

- Ending (index, `item-call-end.test.ts`, Work Tracker 1544): End Call by the host and by a Space Editor lets go,
  tells the item and clears the room's mark; a Participant of the Space, a Viewer, a guest and a made-by-Call Space
  refused, nothing written; the grace path (`GET /items/:space/call` and the room's push past the grace) lets go and
  answers none / 404; within the grace nothing is let go; after letting go the item's Meetings keep the meeting with
  no link, and a call from another item in the same Space shows only it, its link reused.
- Calls Space (index): unset is the default path, statement for statement; set starts in the Space with `chosen` and a
  week's link, reused and extended by the next; a live call about the item joined, not restarted; a deleted, trashed,
  archived, someone else's or link-only Space falls back `unavailable`; a Space in another live call falls back
  `busy`; a guest still refused; the room's push after the grace ignored; the migration keeps every row.
- Calls Space (settings-ui, workbench): the picker's states (loading, empty, list, chosen, unavailable, error) and
  writes; A New Space writes `''`, and a stale local Space under it reads as A New Space; unset reads as A New Meeting; the button sends the setting and toasts a fallback.
- index: start (a new call; the live call joined; a guest refused; a Space refused; the template door failing),
  read (a guest with the link; summary and plan hidden from a reader who can't open them), call-people (names merged
  and capped, the count's moves told once, a second app refused), summary (the host alone; a knowledgebase the host
  can't edit refused), invite (someone who can't reach the item refused before any row), Send to Plan's line back,
  Inbox `calls`, purge.
- index-client: each reader's caps and wrong types; `readSourceChange` with `calls`.
- livehuddle: the room's push settles and pushes once, only for a call; the door, its `{callId: null}` clearing; a
  404 push drops the mark.
- workbench: the button's states (idle, live, guest, failure); Call opens the popover and starts nothing; the popover
  preselects the setting (unset as A New Meeting marked Default, `''` as A New Space marked Your Choice, a Space, Unavailable), a pick for this call writes no setting, A New Space sends
  null over a set Space, Cancel, Escape and a press outside start nothing, Enter starts, the Spaces' loading, empty
  and error states, the phone tile opens it with no anchor; Join and Start open the named tab, Meetings' screen
  (the live call pinned with Join, the day groups, a row opening the meeting and Back and Escape returning, the
  Spaces' names, paging, the skeleton, the empty state, Start New Meeting opening the popover above it and Join Call), the store re-reads on a `calls` signal and on nothing else;
  Delete Meeting (`meeting-delete.test.tsx`: who sees it, the question, the return to the list and the count, a failure,
  a call gone live again, a meeting somebody else deleted).
- Every app: its corner card holds the button (a render test).

# Archived: blueprint

Derived from [one-explorer-contracts.md "Items"](../one-explorer-contracts.md#items) ("Archived" and "Grants") and
[one-explorer.md "Archived"](../one-explorer.md#archived). The spec decides; this file only adds engineering
precision, read from the code. Defaults are cited as `IDXn` from [DEFAULTS.md](DEFAULTS.md). Paths are relative to
the repository root.

Scope, by file:

| File                                                                                                                       | Role                                                                                                    |
| -------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `liveworkspace/apps/index/src/archive.ts`                                                                                  | `POST /items/:id/archive`, `archiveStatements`, `isArchived`, `archivedRefusal`                         |
| `liveworkspace/apps/index/src/auth.ts`                                                                                     | `archiveScopeOf`, `privateArchiveScope`, `archivesOf`, `withArchives`                                   |
| `liveworkspace/apps/index/src/my-work.ts`                                                                                  | `isOwnersAlone`, `spaceIdOf`                                                                            |
| `packages/api-schema/src/archive-rules.ts`                                                                                 | who may archive, see and bring back                                                                     |
| `liveworkspace/apps/index/src/lists.ts`                                                                                    | `view=archived`; Search's and the Trash's own scopes                                                    |
| `liveworkspace/apps/index/src/items/item-routes.ts`, `liveworkspace/apps/index/src/items/opens.ts`                         | the move out (`PATCH`), the refusals on grant and copy (`item-routes.ts`) and open (`opens.ts`)         |
| `liveworkspace/apps/index/migrations/0015_archived.sql`                                                                    | `items.archived_at`                                                                                     |
| `packages/index-client/src/client.ts`                                                                                      | `archiveItem`                                                                                           |
| `packages/explorer/src/explorer/ArchivePane.tsx`                                                                           | a space's Archive, and Offline's                                                                        |
| `packages/explorer/src/explorer/space-tabs/`                                                                               | the Archive tab, in the Vault folder (`SpaceTabs.tsx`, `RowFolder.tsx`, `useArchiveTabCount`)           |
| `packages/explorer/src/explorer/ShelfIntro.tsx`                                                                            | Archived's band and the Trash's (`ArchivedIntro`, `ShelfIntro`): what each keeps, the way out, how many |
| `packages/explorer/src/dialogs/PlacementBrowser.tsx`                                                                       | the Archived space (`ARCHIVED_PLACEMENT`)                                                               |
| `packages/workbench/src/components/chrome/ArchivedCard.tsx`, `packages/workbench/src/hooks/persistence/useArchivedFile.ts` | the editors' archived card, and who may bring the file back                                             |

## Domain and naming

| Term                  | Identifier                                     | Meaning                                                               |
| --------------------- | ---------------------------------------------- | --------------------------------------------------------------------- |
| Archived              | `items.archived_at`, `archivedAt`              | Put away in its space's Archive since then; null for every other item |
| Archive scope         | `a:t:<team>`, `a:p:<owner>` (`archiveScopeOf`) | A space's Archive: in no scope a live list reads                      |
| Private archive scope | `a:<owner>` (`privateArchiveScope`)            | From before spaces had an Archive; emptied into the two above         |
| With Archives         | `withArchives(person, scopes)`                 | Spaces and their Archives: what Search, the Trash and the export read |
| Archived view         | `view=archived`                                | `archivesOf` the spaces asked, not in the Trash                       |
| Refusal               | `409 archived`                                 | Grant, open, copy, Hide from Recent, share, share password            |

A person's own space is a team here: its Archive is `a:t:my_<id>`, and converting an account moves `a:p:<id>` and
`a:<id>` there.

`archived_at IS NOT NULL` and a scope that starts `a:` always hold together: the archive and the bring back each write
both in one statement. No id holds a `:`, so the three kinds of archive scope can never be taken for each other.

### Which Archive

| `items.scope` | `team_id` | Whose                         | How it got there                                                              | Who reaches it (`spaceIdOf`, `directAccess`) |
| ------------- | --------- | ----------------------------- | ----------------------------------------------------------------------------- | -------------------------------------------- |
| `a:t:<team>`  | the team  | the team's Archive            | archived in the team                                                          | everyone in the team                         |
| `a:p:<owner>` | null      | the Archive of their My Work  | archived in a My Work not converted yet                                       | its owner and everyone in their My Work      |
| `a:<owner>`   | null      | theirs alone, in that Archive | archived before each space had one (`archivedAlone`), until the cron moves it | its owner alone                              |

`auth.ts` makes them (`archiveScopeOf`, `privateArchiveScope`) and `archivesOf(person, scopes)` names the ones a read
of those spaces takes in: each space's, and `a:<person>` beside `p:<person>` only. `isOwnersAlone` (`my-work.ts`) is the
one place a row is told to be its owner's alone; a row read without its scope counts as that, so a query that forgets it
can only show too little.

**The third form is emptied** (`openPrivateArchives`, `own-spaces.ts`), on the frequent cron: each row becomes `a:p:<owner>`,
200 a batch, and then its owner's space's own where they are converted, with an undo row so that a put-back gives it back.
Nothing writes the form any more. The reads below stay until none is left.

**No migration** was needed for it. The third form is exactly what every file archived before this is already, so none is moved: a file
from My Work is in My Work's Archive, one from a team in the Archive of its maker's My Work, and neither shows to anyone
it did not show to before. These counts, read only, are the same before and after the deploy (the first; the others start
at 0, and `astray` stays 0):

```sql
SELECT SUM(scope = 'a:' || owner_id) AS makers_alone, SUM(scope LIKE 'a:p:%') AS my_work,
  SUM(scope LIKE 'a:t:%') AS team,
  SUM(scope <> 'a:' || owner_id AND scope NOT LIKE 'a:p:%' AND scope NOT LIKE 'a:t:%') AS astray
FROM items WHERE archived_at IS NOT NULL;
```

**Rolling back.** An index from before reads only `a:<owner>`: files archived since are in no list there, lost to nobody
(each opens its archived card by its address, and `PATCH {folderId: null}` brings it back), and shown to nobody new. To list
them there, for as long as it runs, give each to its maker as it would have:
`UPDATE items SET scope = 'a:' || owner_id, team_id = NULL WHERE archived_at IS NOT NULL AND scope <> 'a:' || owner_id;`

## Behaviour and state

| From          | Event                                       | To       | Effect                                                     |
| ------------- | ------------------------------------------- | -------- | ---------------------------------------------------------- |
| live          | `POST /items/:id/archive` (`mayArchive`)    | archived | `archiveStatements`, one batch; `{item}`                   |
| archived      | `POST /items/:id/archive`                   | archived | nothing written; `{item}`                                  |
| archived      | `PATCH {title}`                             | archived | renamed; `renamed` event; keeps its archive scope          |
| archived      | `PATCH {folderId?, teamId?}` (either named) | live     | `archived_at` null, its scope the space's own; `moved`     |
| live          | `PATCH ?from=archived` (an unarchive door)  | live     | `409 not_archived`; nothing moves                          |
| archived      | `DELETE /items/:id`                         | trashed  | keeps `archived_at` and its archive scope; `trashed` event |
| trashed + arc | `POST /items/:id/restore`                   | archived | back in its Archive                                        |
| trashed       | `POST /items/:id/archive`                   | trashed  | `409 trashed`                                              |

### `archiveStatements` (in order, one batch)

Every statement after the first asks that `archived_at` is this archive's moment, so an item moved to someone else, out
of its space or to the Trash since it was read keeps its links, Inbox and History: the first writes nothing, no step
after the batch runs, and the item is read again and decided afresh, 3 times at most (`503 storage_unavailable`).

1. `UPDATE items SET archived_at = now, scope = 'a:' || scope, folder_id = NULL WHERE id = ? AND owner_id = <as read>
AND scope = <as read> AND archived_at IS NULL AND trashed_at IS NULL`. `team_id` and `owner_id` stay.
2. Events: its History stays, read by whoever is in its space ([events.md](events.md)).
   (An old `favourited` event stays too; History never shows one.)
3. The `moved` event, `detail {folderName: 'Archived', teamId, fromTeamId, archived: '1'}`, in its team's audit log
   (`auditTeams [team]`), which reads "moved … to the Archive".
4. `DELETE` from `share_links`, `share_passwords`, `shared_with`.
5. `DELETE` from `opens`, `use_days` for the item (every person).
6. `DELETE` from `collab_thread_people`, `collab_threads`,
   `collab_actions`, `collab_forms`, `collab_suggestions`, `item_updates` (cascading to `item_update_people`) and `automation_notices` (a rule's Notify and
   a card's move), and the `item_call_invites` of the item's calls. The Inbox's reads of the last three leave an
   archived item out as well, so one written as the item was put away is not listed.
7. After the standing call of step 8 is answered (or dropped), the app hears `POST /items/:id/revoke {codes}` with the
   deleted links' codes (`waitUntil`), so the link visitors' sessions end with the archive's 4010, not the revoke's
   close; its space's Drive mirror is touched, naming it.
8. After the batch, the app hears `POST /items/:id/standing {archived: true, trashed: false, at}` (`waitUntil`,
   `tellStanding` in `standing.ts`; [one-explorer-contracts.md](../one-explorer-contracts.md) "Where an item stands"),
   so its own clock (liveplanner's time rules) stops. A call that fails is tried once more about a second later, in the
   same `waitUntil` (`STANDING_RETRY_MS`), then logged and dropped.

### Who may

`@liveworkspace/api-schema` `archive-rules.ts`, one rule each: `mayArchive`, `mayBringBack` (level `edit`, not through a
link) and `maySeeArchived` (not through a link). The index asks them of the access `loadItem` worked out; the Explorer of
the item it holds (`canArchiveItem`, `canBringBackItem`: the menus, Change Folder's Archived, the Archive's rows); the MCP's
and CLI's words are `WHO_ARCHIVES`. `loadItem(edit, manage)` goes first: a link is `403 forbidden`, a stranger `404`. A
delegate (an app acting for a person) may archive its own app's items; the Drive mirror and the data export never do.

### Bringing one back

`updateItem` treats an archived row as being in its space and in no folder: naming `folderId` (null: the top) or `teamId`
brings it back, with the same membership and folder checks as any move. `scope` becomes `scopeOf(owner, team)`;
`archived_at` null; a `moved` event with `unarchived: '1'`, in its team's audit log. Naming neither keeps the archive
scope whatever the title. The app is told `POST /items/:id/standing {archived: false, trashed, at}` (`trashed` as the row
has it), so its clock starts again. At the unarchive door (`?from=archived`) `unarchiveTo` reads the body:
`teamId: null` or none is the item's own space, or the caller's own beside a folder of it; `personal` is their own space.

### What comes back

Bringing one back puts back no row. An app that hears the item is live sends what the item holds again.

| Cleared by the archive                                           | Once it is back                                                                             |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `share_links`, `share_passwords`, `share_sign_in`, `shared_with` | never: link visitors' access is gone for good                                               |
| `opens`, `use_days`                                              | never: Recent and Most Used start fresh                                                     |
| `collab_forms` (a form's code)                                   | sent again by the plan (Work Tracker 2091): the same link works                             |
| `collab_form_reads`                                              | kept for everyone, so what each had read is not new again                                   |
| `collab_threads`, `collab_thread_people`, `collab_actions`       | sent again by the item's app (Work Tracker 2093). Listed only for people who reach the item |
| `collab_suggestions`                                             | sent again by liveknowledge with the page's threads                                         |
| `item_updates`, `automation_notices`, `item_call_invites`        | never: news and invitations of their moment                                                 |

How an app sends them again, at every newer word that the item is live (a standing call, a grant signed since, or the
room's own ask), whatever it kept before, since the word that it was archived may itself have been lost:

- `ItemStandingKeeper.apply` (`@liveworkspace/automations/room`) calls `owe` before it keeps the word, so one that fails
  is heard again. `newRoomStanding` binds it to `oweTabsAgain` (`@liveworkspace/index-app` `outbox.ts`): one `tab` key for
  each tab of the item, a waiting or parked one replaced, and `flushAt` now. No tab is read until the drain, which
  reads one at a time, 50 a drain (`DRAIN_TABS`), with the outbox's usual retries. livehuddle (`collab: false`) owes none.
- liveplanner's `owePushes` (`plan-standing.ts`) does the same for its cards, tabs and forms.
- A lost word: while put away, the room's alarm asks `POST /app/item-scopes` (`askIfBack`, run by `runRoomAutomations`),
  at most once an hour (`STANDING_ASK_GAP_MS`), in practice once a day, with the upkeep. `away: false` is taken as a
  standing from just before the ask, so an archive that lands meanwhile wins; no answer changes nothing.
- Nothing is told twice: the push is the tab's rows alone (no summary or edit), each event's id is made from what it
  says ([events.md](events.md)), and the comment triggers read a tab first seen since as no news (`CollabWatch`).

### Lists

- `view=archived`: `items INDEXED BY items_live[_app]`, `scope IN archivesOf(<the spaces asked>)`, `trashed_at IS NULL`,
  the app and lens filters, keyset-paged by `updated_at, id`.
- `view=search`: the owned source reads `withArchives` of the spaces asked, so each space's Archive is walked with it; a
  `team` filter, that space and its Archive. `space`'s `mine` and `team:<id>` match a space with its Archive, and `shared`
  neither.
- `view=trash` and `DELETE /trash`: `withArchives` of the space.
- Every other view: unchanged. Their scopes never begin `a:`, and the rows Recent, Most Used, Shared
  and the Inbox start from are deleted by the archive, and refused (`409 archived`) while it lasts.
- The data export reads `withArchives` of the one space it exports. The Drive mirror (`person.drive`) reads the space's own
  scope alone, and `loadItem` answers it `404` for an archived item, so one leaves the mirror as a trashed one does (IDX44).

### The tab

`GET /space-dash` counts the space's Archive in the batch it already runs (`buildArchivedCountQuery`, `archive-count.ts`: `items_live`, the
space's archive scopes, stopped one past `SPACE_DASH_ARCHIVED_CAP`, 20). The Explorer keeps it for the page beside the
Trash's (`packages/explorer/src/data/archive-count.ts`), moves it as it archives, brings back, trashes and restores, and
takes the open Archive's own list as the exact number. The tab shows while it is above 0. An index that sends none leaves
the tab hidden; so a page opened on Files asks once for the Dashboard's answer, as it does for the Trash, and never twice.

### Other paths

- `sweepEmpty` adds `archived_at IS NULL` (IDX43).
- Guest merge: all of it goes to the Archive of the account's own space (`a:p:<account>`).
- A deleted team (`deleted-teams.ts`): what was in `a:t:<team>` goes to its makers' own spaces' Archives (`a:p:<maker>`), still archived; the cron
  walks the `a:t:` scopes as it does the `t:` ones, for a team that holds nothing else.
- A closed account's files in a team's Archive stay with the team, their owner anonymised, as its live ones do.
- A folder moved to another space takes nothing archived with it: an archived item is in no folder.
- Collab push (`collab-push.ts`) for an archived item answers `204` and writes nothing. So does a form push and a form
  read (`collab-forms.ts`), which ask it in the write itself (`NOT_ARCHIVED`), so one that crosses the archive never
  puts a form's code back.
- Connected tabs: an archived host or target opens as missing (a trashed target's tab leaves its hosts instead:
  [connected-tabs.md](../connected-tabs.md#when-the-file-goes-to-the-trash)).
- `GET /items/:id`, `POST /items/lookup`: unchanged; `archivedAt` is on the item.
- Open sessions (Work Tracker 1242): each app's `standing` handler (`routes/internal-items.ts`) closes the item's
  room on `archived && !trashed`: `closeArchivedSessions` (`@liveworkspace/api-kit/room-access-client`) posts
  `{match: 'archived'}` to the room's `/close-sessions`, which matches every socket (`sessionMatchesAccessClose`) and
  closes it with `accessCloseCode` → `[4010, 'item-archived']` (`ITEM_ARCHIVED_CLOSE`,
  `@liveworkspace/api-schema/room-wire`). liveplanner closes in its room's `takeStanding`, only on a fresh standing.
  The editors' room clients treat 4010 as final (like 4004): no reconnect, `onItemArchived`, and the editor calls
  `leaveArchivedElsewhere(app, item, inItsSpace)`: its owner and a team's member to `?archived=<id>&title=<name>`, anyone else to
  `?ended=archived` (the site's `arrivalNotice`). In an embed (Work Tracker 2121) `putAwayAnswer(how, embed)` answers
  `unavailable` for `archived` and `trashed` alike: `useOpenFilePutAway({ app, embed, trashed })`
  (`@liveworkspace/workbench/hooks/persistence/useOpenFilePutAway`) holds it, each editor stops its room
  (`enabled`), ends a workbench session as `trashed`, and its page draws NotFound's `dead-link` card, `embed`, before any
  other status. A refused join asks the load again (`joinRefusedBecauseTrashed`), and in an embed a link that opens
  nothing, or `409 archived`, counts as put away. The MCP viewer stops with "This <noun> was archived."; each CLI's
  room stream asks for a ticket again at once, saying nothing, and ends on the api's `409 archived` refusal (a ticket
  means the item is back, and the stream goes on).

- A token's cached grant (Work Tracker 1323, [one-explorer-contracts.md](../one-explorer-contracts.md) "Where an
  item stands"): each app's room keeps `{putAway, trashed, at}` from the standing call
  (`ItemStandingKeeper` in `@liveworkspace/automations/room`, liveplanner's `PlanStanding`), and its `route` door
  takes the grant (`takeGrantStanding`) and asks `refusal(grant)` (`putAwayRefusal` in `@liveworkspace/index-client` `standing.ts`) before it answers: a grant
  signed before `at` while the item is put away is answered `409 archived` (or, trashed, the request goes on with the
  grant marked `trashed`, so the app's own trashed answer is given), with `X-Item-Put-Away` (`ITEM_PUT_AWAY_HEADER`)
  set by `putAwayAnswer` (`@liveworkspace/index-app`). Each api's worker passes the room's answer to
  `forgetPutAwayGrant`, which drops the caller's cached grant (`IndexService.forgetGrant`) when the header is there.
  The room-ticket door asks the room the same (the room's `takeGrantStanding` RPC, which takes the grant first and answers the refusal; `standingRefusal` in each api's room client) for a grant the worker fetched (no
  `X-Index-Grant` sent), so a CLI stream that asks for a ticket after 4010 meets `409 archived` and ends.

## Interfaces and contracts

- `Item.archivedAt: number | null` (optional on the type, always sent by the index); `ITEM_VIEWS` gains `archived`;
  `INDEX_ERRORS` gains `archived`, `trashed` (and `not_owner`, which only an index from before sends). `Item.archivedAlone`:
  its owner's alone. `SpaceDash.archived`: how many the space's Archive holds.
- `IndexClient.archiveItem(id) → {item}`; `updateItem` is the bring back, and `updateItem(id, to, {fromArchived: true})`
  the apps' unarchive door's (`INDEX_ERRORS` `not_archived`).
- The editors: `grants.refusal(id) === 'archived'` turns the not-found card into the archived card
  (`NotFound archived`, drawn by `ArchivedCard`): `useArchivedFile` asks `getItem` and `canBringBackItem` whether to offer Bring Back, and brings it back with `updateItem(id, {folderId: null})`, or `bringBackThisBrowserItem` for one archived in this browser alone, then loads the address again.
- `@liveworkspace/index-app` `requestGrant`'s refusal `archived` reaches each app's API as `409 archived`, and its
  MCP and CLI say it is archived and how to bring it back.

## Data and persistence

| Table   | Column        | Index                                                      | Written by        |
| ------- | ------------- | ---------------------------------------------------------- | ----------------- |
| `items` | `archived_at` | none: Archived is read by scope through `items_live[_app]` | archive, move out |

No new index: every live list is driven by scope, and an archive scope is a scope of its own, so the partial indexes
(`WHERE trashed_at IS NULL`) serve the Archived view unchanged and every other list never meets an archived row.

## Errors and edge cases

| Case                                     | Behaviour                                                         |
| ---------------------------------------- | ----------------------------------------------------------------- |
| A link editor archives                   | `403 forbidden`                                                   |
| A folder id                              | `404` (no item has it)                                            |
| Archiving an item in the Trash           | `409 trashed`                                                     |
| Someone removed from its space opens it  | `404`: not in the space any more, no link                         |
| A teammate opens it                      | `409 archived`; its card offers Bring Back to one who may edit it |
| An open session when it is archived      | every session ends at once (4010); the owner's lands on Archived  |
| A Hide from Recent or open sent for it   | `409 archived`; nothing written                                   |
| Moved out into a team the owner has left | `403 not_team_member`                                             |

## Security and trust

The archive only removes reach (its links): everyone in the space reached the item before and does after. What was its
maker's alone joins their space's Archive, for everyone in that space; until then the Archive marks it. `409 archived` is answered only after `loadItem`, so it never tells a stranger
an item exists.

## Performance and limits

The archive is one D1 batch of about 20 statements, each by primary key or by an `item_id` index. The lists' plans
are unchanged except Search's and the Trash's, which walk one more scope range a space, and the Archived view,
one `items_live` range a space: pinned by `lists.test.ts` "query plans".

## Testing

| Test                                                                  | Pins                                                                                                                                                                                                                            |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `liveworkspace/apps/index/src/archive.test.ts`                        | the archive, its deletions, the refusals, previews, lists, move out, Trash, team, roles, published forms and who reaches the item before, during and after                                                                      |
| `liveworkspace/apps/index/src/space-archive.test.ts`                  | each space's Archive by role and door (a member, someone removed, a link's visitor, a stranger), a file from before it in a shared My Work, the older door, the audit log, a deleted team, a moved folder, the merge, the plans |
| `packages/explorer/src/explorer/space-tabs/archive-tab.test.tsx`      | the tab's rule, Bring Back, what only its owner sees, every space's at once, the addresses                                                                                                                                      |
| `liveworkspace/apps/index/src/write-races.test.ts`                    | an item moved or trashed as it is archived keeps its links                                                                                                                                                                      |
| `<product>/apps/api/src/*-room/room-back.test.ts` (five apps)         | through the real room: the rows come back with no edit, nothing else is sent, no rule starts, a lost word heals                                                                                                                 |
| `packages/automations/src/room/app/standing.test.ts`                  | when rows are owed, and when the index is asked                                                                                                                                                                                 |
| `liveworkspace/apps/index/src/lists.test.ts`                          | the Archived, Search and Trash plans                                                                                                                                                                                            |
| `liveworkspace/apps/index/src/standing.test.ts`                       | the app told on archive and move out, once, a failed call retried once, then dropped                                                                                                                                            |
| `packages/explorer/src/explorer/archived.test.tsx`                    | the sidebar row, the view and empty state, the menu, the dialog, Change Folder's space, `?move=`                                                                                                                                |
| `packages/api-kit/src/room-access.test.ts`                            | `archived` matches every session, and its close code is 4010, no other match's                                                                                                                                                  |
| `packages/workbench/src/lib/archived.test.ts`                         | `leaveArchivedElsewhere`: the owner's handoff and toast address, anyone else's `?ended=archived`; `putAwayAnswer`                                                                                                               |
| `packages/workbench/src/hooks/persistence/useOpenFilePutAway.test.ts` | an embed stays, archived or deleted; the full editor leaves as before                                                                                                                                                           |
| each editor's `embed-put-away.test.tsx`                               | the embed's card, no file name in the page or its title, no control, the room off; the full editor unchanged                                                                                                                    |
| each app's `routes/internal-items.test.ts`                            | archived closes with 4010; trashed, a move and a restore never do                                                                                                                                                               |
| each editor's room client test                                        | 4010 stops the connector, calls `onItemArchived` once, never reconnects                                                                                                                                                         |
| each CLI's `room/room-stream.test.ts`                                 | 4010 asks for a ticket at once, saying nothing; the archived refusal ends it, a ticket goes on                                                                                                                                  |
| `packages/mcp-kit/src/app-viewer-live.test.ts`                        | 4010 stops the live view for good: "This document was archived."                                                                                                                                                                |
| `packages/index-client/src/standing.test.ts`                          | `putAwayRefusal`: only a grant signed before a put-away standing, archived or trashed                                                                                                                                           |
| `packages/index-app/src/request.test.ts`                              | `forgetPutAwayGrant` drops the cached grant on the room's put-away answer, and only then                                                                                                                                        |
| `livediagram/apps/api/src/routes/archived-token-access.test.ts`       | a token archives through the api, its next read and write are 409, a move out reads again, the Trash 410                                                                                                                        |

## Constants and configuration

None. The archive keeps no timer: an archived item stays archived until somebody in its space brings it back.

## Defaults ledger

- `IDX42`: Shared with me rows go with the share links: they only record a link a person opened, and reach nothing
  once the link is gone.
- `IDX43`: the daily empty clean-up passes archived items by.
- `IDX44`: the Drive mirror leaves archived documents out; the data export keeps them.
- `IDX45`: an archived item in the Trash is restored to its Archive.
- `IDX46`: the Archived view takes no lens; Search finds archived documents.
- `IDX47`: Duplicate, Share and Hide from Recent are refused while archived; Rename and Delete are not.

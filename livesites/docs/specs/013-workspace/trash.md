# Trash

Status: shipped, on liveworkspace's index and the shared Explorer
([`@liveworkspace/explorer`](../../../../packages/explorer/README.md)).

## What

Deleting a site moves it to the **Trash** for **7 days on Free or 30 on Pro**; after that it is
purged for good. The Trash is a quiet backstop, not a feature to manage:
a delete asks nothing first, offers an Undo, and nothing nags
about where the site went. Someone who deleted the wrong thing can undo it
on the spot, or go and fetch it back.

### Deleting

A site delete asks nothing first, the same everywhere (the Explorer, the editor, the Explorer panel, the team
library): it only moves the site to the Trash, so a question would guard nothing that is lost.

- **“Roadmap” deleted** shows once the delete has landed, naming the site
  ([Toasts](../004-interface-design/toasts.md#naming-what-it-acted-on); "Design deleted" when it has no name), with
  **Undo** (`apps/live/lib/site-delete-undo.ts`, `trashOpenSite`, binding the shared `../packages/workbench/src/lib/open-item-delete-undo.ts`). Undo restores it from the Trash exactly as
  Restore does (`Trash·Restored`, typed by the Trash it was in), closes the toast and says **“Roadmap” restored**; a
  restore that fails says "Could not restore “Roadmap”. It is in the Trash, in the Explorer." The toast stays up for the
  answer time (10 seconds, paused while hovered or focused) and then goes, leaving the Trash; the "Show
  notifications" preference silences it like any other.
- From a list (the Explorer, the editor's Explorer panel, `/new`), the row leaves at once, and Undo puts it back where it
  was. A delete that fails puts the row back and says "Could not delete “Roadmap”. Try again." (logged
  `[explorer] delete-failed, row restored`).
- Deleting the design open in the editor takes the editor to the Explorer at the folder it was in (Work Tracker 1896, [undo-not-confirm.md "Where the open item's delete lands"](../../../../liveworkspace/docs/specs/022-interface-design/undo-not-confirm.md#where-the-open-items-delete-lands)), at its address with `&trashed=<id>&title=<name>`, which offers the same toast on arrival:
  the delete, with the site's name, is handed over in `sessionStorage` for 30 seconds (`handOffDeleteUndo`, `takeDeleteUndo`,
  `useDeleteUndoHandoff`).
- Moving the site open in the editor to Archived (from the Explorer panel's menus or Change Folder's Archived)
  takes the editor to the Explorer too, since an archived site is closed: the Explorer says "Moved “<name>” to
  Archived." once on arrival, with no Undo (`leaveArchivedItem`, [one-explorer.md "Archiving the open item"](../../../../liveworkspace/docs/specs/004-index/one-explorer.md#archived)). Archiving any other site keeps the editor open.
- A team site deleted from the team library goes to the team's Trash, and its Undo restores it there.

Every delete of a whole site goes to the Trash: the Explorer, the editor,
the team library, the public API with a token, and the MCP server. So does a
design left empty for 30 days, moved there by the daily
[empty site clean-up](empty-site-cleanup.md). The rule is
the same for guests and signed-in users. Tabs are not trashed; deleting a tab
is unchanged.

Three things bypass it:

- **Take Offline** ([Offline Mode](../006-site/offline-mode.md)) is a move,
  not a delete: the site leaves the server because it now lives in this
  browser, so there is nothing to restore.
- **Account deletion** is a full, immediate hard delete of everything the
  account holds, its Trash included.
- **Delete permanently**, from the Trash, or through the documented
  `?permanent=true` on the REST API's delete. The MCP server has no permanent
  delete: an AI tool can bin a site, never destroy one.

## Where things live

| Design                                 | Its Trash                         | Who may see, restore and purge           |
| -------------------------------------- | --------------------------------- | ---------------------------------------- |
| Personal (guest or account)            | The owner's personal Trash        | The owner                                |
| Team library                           | The team's Trash                  | Any joined member (the delete authority) |
| Offline Mode (IndexedDB, this browser) | A local Trash in the same browser | Whoever uses this browser                |

The authority to restore or purge is exactly the authority to delete today:
the owner, or a joined member of the site's team
([Team shared sites](team-shared-sites.md)). A share-link visitor can
never delete, so never sees a Trash entry for it.

## The Trash view

One view lists everything the person can restore, grouped:

- **Your sites**: the personal Trash.
- **One group per team** the person has joined, named after the team.
- **Offline only**: the local Trash of offline sites, labelled as such.

Each row shows the site's name, when it was deleted, and how many days are
left before it is purged. A site the clean-up moved says so instead: "Moved
here {d MMM} because it was empty". Each row offers **Restore** and **Delete
permanently**; each group offers **Empty Trash**. Delete permanently and Empty
Trash are always confirmed. Restore is not: it destroys nothing.

"Days left" counts whole days until the purge is due, rounded down, so it never says more time than is left
([Days left in the Trash](../../../../liveworkspace/docs/specs/004-index/one-explorer.md#days-left-in-the-trash)). A site
deleted a moment ago shows under 7 on Free or under 30 on Pro, and one due within the day says so. A site
past its 30 days but not yet swept reads "Removed at the next clean-up".

The Trash is reached from the **Trash** row last in the Explorer sidebar's **More** group, after **Library** (the Image gallery,
the other things that hold your stuff rather than
being it; [Explorer structure](explorer-structure.md)), for everyone, guests and deployments
without accounts included. It is not in the account menu or in Settings: it was Settings-only at first, then both,
and Settings' row was removed once the sidebar is where people look, since a deleted site's first question is "where
did it go". The row is selected while the Trash is open. The view itself
lives at `/explorer/trash`.

Empty Trash empties **one group**: your sites, one team's, or this
browser's. Emptying a team's Trash is said to be for the whole team in its
confirmation; nothing empties more than one group at once.

## Restore

Restoring returns the site exactly as it was: its tabs, its share
links, its stars, its history and its place. It goes back to the folder it was
in, or to that folder's parent when the folder has since been deleted (the delete moved it up,
[Folders: Deleting a folder](folders.md#deleting-a-folder)); a team site goes
back to its team library the same way. The site keeps its id, so every link
to it works again. A site that was live on the web when it was trashed is live
again at once, on the same build and address
([Publishing](../040-publishing/publishing.md) "A site in the Trash").

A team that was deleted while one of its sites was in its Trash returned the
design to its owner, the same way deleting a team returns every live team
design ([Team shared sites](team-shared-sites.md)): the trashed site
lands in the owner's personal Trash.

## While a site is in the Trash

A trashed site is gone from everywhere a live one shows up:

- every site list: the Explorer (all sections, Recent, Search results, folders),
  the team library, **Shared with you**, search, the
  **Timeline**, and the **Inbox**;
- the tab picker that links a tab into another site.

Nothing about it is lost: its stars, share links, history, Timeline events and
images stay where they are and come back on restore. Images it references stay
referenced until the purge, so the media service's sweep of unused images never
reaps them from under a restorable design ([Images](../009-elements/images.md)).

Everything that would read or change it answers with a clear **deleted** state
rather than a generic error:

- **Share links** stop resolving. A visitor sees that the site was deleted,
  not a "link not found". On restore the same links work again, subject to
  their own expiry ([Share-link expiry](share-link-expiry.md)), but for a Community
  post's, which goes with its post ([Community](../025-community/community.md)).
- **The realtime room** refuses new joins, and ends every open session the
  moment the site is trashed, telling each one it was deleted. An editor that
  loaded just before the delete and joins just after is refused, not told, so
  it asks the api why: the same load answers `site_trashed`, and the editor
  shows the deleted card.
- **Edits and saves** are rejected with a named error, `site_trashed`, so an
  editor left open on another device stops and says why instead of failing
  silently.
- **Opening it by URL** shows the deleted state, a card saying the site was
  deleted. Someone with the authority to restore it (the site is in their
  own Trash) is offered **Restore** on that card, with the days it has left;
  a share-link visitor only learns that it was deleted, and that the link
  works again if it is restored. The same card replaces an editor that was
  open when the site was trashed.
- **Its published site** goes offline: its address and any custom domain answer
  "This site isn't published", the address held for the site meanwhile
  ([Publishing](../040-publishing/publishing.md) "A site in the Trash").

Who learns that a site is trashed, rather than simply not found: anyone who
could have opened it (its owner, a joined team member, a share-link holder).
Anyone else gets the same not-found they would for an id that never existed,
so the state leaks nothing.

## Tabs shared with other sites

A tab put into another site with **Add to Design** is in both
([Tab ↔ design many-to-many](../006-site/tab-site-many-to-many.md)): each
design keeps its own copy, and the copies stay in step. Trashing a site does
not touch its tabs, which stay in step while it waits in the Trash; purging it
removes its copies and tells the other sites it left, so theirs carry on.

### Open editors

A trash made anywhere (the editor, the Explorer, the REST API, MCP) is the index's: it tells the app where the item
now stands (`POST /api/internal/items/:id/standing`, one-explorer-contracts.md "Where an item stands") off the trash's
own path. On `trashed: true` the api posts `{op: {kind: 'site-trashed'}}` to the site's room (`tellTrashed`,
`@liveworkspace/api-kit/room-access-client`), which sends it from `system` to every session and closes each socket,
as for any `site-trashed` op. Open editors and MCP views show the trashed state at once. The notice is fire-and-forget (a
room that cannot be reached is logged, and its sessions end at their next grant renewal), and the room keeps nothing
of it, so a restore reopens as before.

An archive made anywhere else while the site is open (another tab, the Explorer, MCP `archive_site`, the CLI) ends its
sessions the same way (Work Tracker 1242; [one-explorer.md](../../../../liveworkspace/docs/specs/004-index/one-explorer.md#archived)
"Archived from elsewhere while open"). On `archived: true` (and not trashed) the api closes every socket in the room
with `4010` (`ITEM_ARCHIVED_CLOSE`, reason `item-archived`) through its `/close-sessions` door (`{match: 'archived'}`),
sending nothing first: an archived site opens for nobody. Each editor stops without reconnecting and leaves for
the Explorer (`leaveArchivedElsewhere`): its owner's and a team member's with "Moved “<name>” to Archived.", anyone else's with "That
design was archived, so it is closed. If you’re in its space, it’s in the space’s Archive." An MCP live view says "This site was archived." and the CLI's room stream ends.
An embed never leaves: archived or deleted, it stays and says **No Longer Shared** ([Embeds](embeds.md#what-renders)). A move between folders, a move out of Archived and a restore close nothing.

## The purge

liveworkspace's index purges every site whose purge date has passed, on its daily cron (04:23 UTC). It removes the site's index rows
(its filing, share links, stars, Timeline events, comment and action rows) and
asks the api to drop the content (`DELETE /api/internal/items/:id`, with
`INDEX_KEY`; `apps/api/src/routes/internal-items.ts`): the site's Durable
Object drops its storage, tabs, changesets and collaboration ledger included
([API](../015-api/api.md) "Purging a room"), and the api deletes its snapshot
from R2. The index keeps a tombstone until the api confirms, and retries a
missed one, so a purge that fails once still lands
([one-explorer-contracts.md](../../../../liveworkspace/docs/specs/004-index/one-explorer-contracts.md) "Purging").

A purge is therefore due 7 or 30 days after deletion (below) and happens at the index's next
daily run after that; a site can sit in the Trash for up to a day beyond its date.

**How long (Work Tracker 1582).** The Trash keeps a deleted site for as long as its space's tier does: **7
days on Free, 30 days on Pro**, and 30 days for everyone while Pro is off
([one-explorer-contracts.md](../../../../liveworkspace/docs/specs/004-index/one-explorer-contracts.md) "How long the Trash keeps an item"). Each space's Trash follows that space's own tier,
a person's [own space](../../../../liveworkspace/docs/specs/003-accounts/own-space.md) as much as a team, whoever
deleted the site. The purge date is set when the site goes in and is only ever
moved later: upgrading moves what is already in the Trash out to 30 days, downgrading shortens nothing already there,
and sites that were in the Trash before this kept their 30 days. A tier that cannot be learnt counts as 30 days.
The Offline Mode Trash in this browser keeps its 30 days on every tier.

Delete permanently and Empty Trash run the same purge, immediately, for the
sites they name.

## The local Trash (Offline Mode)

An offline site lives only in this browser, so its Trash does too. Deleting
one marks its IndexedDB record as trashed with the time; the record keeps
everything it had. The local Trash keeps the 30-day rule on every tier (nothing in this browser knows a tier), applied
whenever the app runs rather than by a server cron: listing sites, or
opening the Trash, purges any local record past its 30 days first. A browser that is not opened for months
keeps its trashed records until it is.

## The API

`DELETE /api/sites/:id` moves the site to the Trash and answers `204`.
`DELETE /api/sites/:id?permanent=true` deletes it for good. Both keep the
delete authority they have today.

The Trash has its own resource:

- `GET /api/trash`: what the caller may restore, personal and every joined
  team's, each row naming its team and its `reason` (`deleted` or `empty`).
- `POST /api/trash/:id/restore`: restore one.
- `DELETE /api/trash/:id`: purge one.

Each is the index's operation, passed on with the caller's grant. Empty Trash is
the shared Explorer's, straight to the index (`DELETE /trash`, `?team=<id>` for
a team's); the api has no route for it.

An API token reaches the Trash like it reaches everything else
([Public API and API tokens](../015-api/public-api-and-tokens.md)); a
read-only token may list but not restore or purge.

The MCP server ([MCP server](../015-api/mcp-server.md)) goes to the Trash only:
`delete_site` moves a site there and has no permanent option, so an AI
tool can bin a site but never destroy one. `list_trash` and
`restore_site` are the way back, with the REST Trash's authority. The
permanent delete stays with the person and the REST API.

## One operation each

Trashing, restoring and purging are the index's operations, each with its own guard (only a live site is
trashed, only a trashed one restored or purged), so a caller uses them directly without re-checking state
([one-explorer-contracts.md](../../../../liveworkspace/docs/specs/004-index/one-explorer-contracts.md) "Items"). The api reaches
them for API clients in `apps/api/src/routes/trash.ts`, and a purge tells the site's Durable Object to drop its
content.

## Telemetry

One category, `Trash` ([Telemetry](../017-telemetry/telemetry.md)): `Opened`
(`Settings`), and `Restored` / `Deleted` (for good) / `Cleared` (Empty
Trash), each typed by the Trash it happened in: `Personal`, `Team` or
`Local`. The delete itself stays `Document·Deleted`. Whether anyone ever comes
back for a deleted site is the question these answer; no names are sent.

## Decided trade-offs

- **A stamp, not a move.** Trashing stamps the site's index item
  (`trashedAt`, `trashReason`). Nothing moves: its content stays in its Durable
  Object and its share links, stars and history stay in the index, which is
  what makes restore exact.
- **Fail closed.** The index grants nothing on a trashed item but its Trash
  operations, so a door nobody remembered answers not-found rather than serving
  a deleted site. Only the doors that owe a person the deleted state look
  further.
- **No "deleted by".** The Trash does not record who binned a site. It would
  be one more owner id to erase on account deletion, and nothing in the view
  needs it. It records only why, the item's `trashReason`: `deleted` for a delete,
  `empty` for the [clean-up](empty-site-cleanup.md).
- **Timeline history is hidden, not swept.** A hard delete sweeps a site's
  Timeline events; trashing hides them, so a restored design comes back with
  its history. The purge sweeps them.
- **A teammate's Take Offline goes to the team Trash.** Only the owner's Take
  Offline bypasses the Trash. When a teammate takes a team site into their
  own browser it leaves the owner and the team for good, which from their side
  is a deletion, the same reading the Timeline already gives it.
- **The image gallery still counts a trashed site as using its images.** It
  does reference them until the purge, and deleting such an image would break
  the site the moment it is restored.
- **Milestones count trashed sites.** The design-count milestone email
  counts what an owner created, so binning and restoring never re-earns one.

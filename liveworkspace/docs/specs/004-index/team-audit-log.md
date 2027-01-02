# The team audit log

What a team's admins can look back on: who joined, left or changed role, who shared a team document publicly or
made or revoked its share links, which documents came into the team, left it or were deleted, and who added or
removed connections (once webhooks) on the team's documents (Work Tracker #160), and who asked for, gave or withheld approval of
them ([approvals.md](approvals.md), Work Tracker 937). It answers "who shared this?", "who joined?" and "who made that
connection?" for a team that relies on the product.

It is the index's: one log for every app (platform first, [platform.md](../001-platform-scope/platform.md)), next to
the event log it is written with. The event log ([one-explorer-contracts.md "The event log"](one-explorer-contracts.md#the-event-log))
keeps 30 days; the audit log is a separate, append-only record kept for a year, so it can't be cut short by the
event log's sweep or a purge.

## What it records

Team-level events only, never what happens inside a document: an edit, a comment or a card moved is the item's
History and the app's (liveplanner's no-activity-log rule for content stands). A row records names and ids, never content.

| Kind                            | When                                                                                                                                                                                                                                                                                           | From      |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- |
| `team_invite_sent`              | An admin invites an address                                                                                                                                                                                                                                                                    | accounts  |
| `team_joined`                   | An invitation is accepted, or someone joins by the link                                                                                                                                                                                                                                        | accounts  |
| `team_declined`                 | An invitation is turned down                                                                                                                                                                                                                                                                   | accounts  |
| `team_role_changed`             | A member is made an admin, or an admin a member                                                                                                                                                                                                                                                | accounts  |
| `team_member_removed`           | An admin removes a member, or a member leaves (`left`)                                                                                                                                                                                                                                         | accounts  |
| `team_renamed`                  | The team's name changes                                                                                                                                                                                                                                                                        | accounts  |
| `team_ai_key_changed`           | An admin sets, replaces, re-models or removes the team's AI key (`change`, `provider`; never any of the key)                                                                                                                                                                                   | accounts  |
| `organisation_changed`          | An organisation's change (`change`: a team created, renamed, deleted, added or moved out, an admin added or removed, a request accepted or refused, renamed, merged, billing changed), logged under the organisation's id ([organisations.md](../003-accounts/organisations.md#the-audit-log)) | accounts  |
| `shared`                        | A share link is made on a team document (`level`; `public` for a Community post's, so it was published). A person's own space logs these two for a public link as well                                                                                                                         | the index |
| `unshared`                      | A team document's share link is deleted, or all of them (`public` for a Community post's, so the post was removed: by nobody when its document was put away or restored)                                                                                                                       | the index |
| `moved`                         | A document moves into the team, out of it, or between teams (`fromTeamId`, `teamId`)                                                                                                                                                                                                           | the index |
| `trashed`                       | A team document goes to the team Trash (a teammate's Take Offline included)                                                                                                                                                                                                                    | the index |
| `restored`                      | A team document comes back from the Trash                                                                                                                                                                                                                                                      | the index |
| `deleted`                       | A team document is deleted for good: Delete Forever, Empty Trash, or its owner's Take Offline (`reason: offline`)                                                                                                                                                                              | the index |
| `approval_requested`            | Someone asks for approval of a team document (`approvers`, `due`)                                                                                                                                                                                                                              | the index |
| `approval_approved`             | An approver approves it (`complete` on the last)                                                                                                                                                                                                                                               | the index |
| `approval_changes_requested`    | An approver asks for changes (`note`)                                                                                                                                                                                                                                                          | the index |
| `approval_cancelled`            | An approval request is cancelled, or replaced (`replaced`)                                                                                                                                                                                                                                     | the index |
| `setting_changed`               | A setting of a team document is changed by a person or their agent (`setting`, `to`, `from`, `agent`, `via`)                                                                                                                                                                                   | the app   |
| `webhook_added`                 | Someone adds a connection to a team document (`kind`, `host`); the stored type keeps its name                                                                                                                                                                                                  | the index |
| `webhook_removed`               | Someone deletes a connection from a team document (`kind`, `host`)                                                                                                                                                                                                                             | the index |
| `drive_connected`               | An admin connects the space's Google Drive sync (`folder`; [drive.md](../005-drive/drive.md#audit))                                                                                                                                                                                            | the index |
| `drive_disconnected`            | An admin disconnects it, whoever connected it (`folder`)                                                                                                                                                                                                                                       | the index |
| `drive_folder_changed`          | An admin renames the space's Drive folder (`from`, `folder`)                                                                                                                                                                                                                                   | the index |
| `drive_paused`, `drive_resumed` | An admin pauses the sync, or resumes it (`folder`)                                                                                                                                                                                                                                             | the index |
| `drive_stopped`                 | It stopped because whoever connected it left, was removed or closed their account (`folder`, `reason`: `left`, `closed`)                                                                                                                                                                       | the index |

Left out, as decided on the card: API tokens and OAuth apps belong to an account, not a team, and the index
keeps no event of them (team-scoped tokens are a separate idea). Also left out: `team_deleted` (the team is gone,
so nobody can read its log), a move between folders of the same team, a share link's level or tab changed or extended,
a withdrawn invitation (none of these is an event either), and the Trash's own 30-day purge (no person did it;
the `trashed` row already says who sent it there).

Each row: the team, its kind, the app (the document's; `liveworkspace` for a team's own and a connection's), who did it
(their id, and the name accounts sent for a team event), whom a team event is about (`personId`), the document's id
and its name then, the event's detail, and when. An invitation (`team_invite_sent`) is about an address, not an
account: accounts sends no `personId` for it, and the read never names one for it either (rows written before that
change may still hold the invited account's id, which the read ignores), so the row says the address the admin
typed and never who holds it. A row of a document that is later deleted keeps its id and name.

## How it is written

- In the same D1 batch as the change and its event, so a change is never logged without happening, nor
  happens without being logged. A row is copied from the event the batch writes (its id, kind, app, actor,
  title, detail and time), so the two never disagree; connections and Delete Forever, which have no event, write
  theirs beside the connection's or the item's own statements, and the Google Drive sync's beside the space's
  flag (`drive_teams`).
- A document event is logged for the team the document is in. A `moved` is logged for the team it left and the team it
  went to (both, when it moves between teams), and not at all when no team is involved.
- A team event from accounts (`POST /internal/events`) is logged for the team its detail names (`teamId`).
- Append-only: a row is never updated by a later event. An event sent again (accounts resends until the index
  takes it), or one that moves its time on, adds nothing: a row is one per team and event id.
- One statement per event or per batch of events, whatever the count, with an indexed lookup, so logging never slows
  the action being logged.

## How long it is kept

A year (`TEAM_AUDIT_RETENTION_MS`, 365 days) from when it happened, then deleted by the index's daily run (its own
`team audit` step), the oldest first: 500 rows a statement, repeated while a statement takes a full 500, for at most
200 statements or a minute, whichever comes first. That is up to 100,000 rows a day, twenty times the most a day has
logged, so every row past the year goes the night it lapses; a backlog bigger than that (the log down for days) goes
over the next nights, and the step logs that some are left.

## Privacy

- Closing an account anonymises its rows as it does the event log's ([one-explorer-contracts.md "Closing an account"](one-explorer-contracts.md#closing-an-account)):
  where they acted, the actor becomes `deleted` with no name; where a team event is about them, the person becomes
  `deleted` and their name or address goes from the detail. A team that closed with the account (one they ran alone)
  loses its whole log.
- A deleted team's rows are not readable by anyone (it has no admins) and go with the year like every row.
- Guests can't be team members, so no row names a guest; a guest merge has nothing to rewrite here.

## Who reads it

A team's admins only, checked against accounts on each read (an organisation's log, under its id, its admins only:
accounts' answer names the organisations a person runs, beside their teams); a member, someone outside the
team, a guest, an app or the Drive mirror acting for someone is refused (`403 not_team_admin`), and when accounts
can't say who runs the team the read is refused too (`503 team_audit_unavailable`), never answered from a token's
hour-old claim.

`GET /team-audit?team=<id>` answers the team's log, newest first, a page at a time:

- **Filters**, each optional and combinable: `person` (who did it), `kind` (one of the kinds above), `from` and `to`
  (milliseconds; `from` inclusive, `to` exclusive).
- **Pages**: `limit` rows (50 by default, at most 100) and `nextCursor` for the next page, or null at the end.
- **Each row**: its id, kind and app; who did it (`actor`: their id and name) and whom a team event is about
  (`subject`); the document's id and its name then; the event's detail; and when. An invitation's row has no
  `subject` and no `detail.personId` (its `detail.memberName`, the address typed, says whom), in the JSON and the
  CSV alike.
- **Names come from accounts** on each read, as the person is named now, members who have left included (they still
  have an account). A name accounts doesn't know falls back to the one accounts sent with the event; a closed
  account's rows read `deleted` with no name, as everywhere else.

`GET /team-audit?team=<id>&format=csv` is the same read as a CSV file (the same filters), for a spreadsheet: one row
per event, newest first, with the time (UTC, ISO 8601), kind, app, who did it, whom it is about, the document and the
detail, each with its id. One file holds at most 10,000 rows; when more match, the response says where the next file
starts (`X-Next-Cursor`, passed back as `cursor`), so a year of a busy team is a few files, or a narrower date range.
A cell a spreadsheet would run as a formula is opened with an apostrophe.

## The Audit Log on a team's page

A team's admins read the log in the Explorer, on the team's page (`/explorer/team?id=<id>&tab=audit`, in every app),
in its **Audit Log** tab, in the tab row's **Admin** folder. A member never sees the tab, and its address opens People for them: it is drawn only when
accounts says the reader is an admin, and the read would refuse them anyway.

- **Read when its tab opens**: nothing is read until then. A note heads it: "Only admins see the Audit Log: who
  joined, left or changed role, what was shared, moved or deleted, and every approval and connection. Kept for a
  year."
- **One toolbar row** above the list, no card of its own (Work Tracker 2029, Thomas's pick: Direction A, One Toolbar
  Row): **Person**, **Event**, then the dates as "From [day] to [day]" with **one Clear** for both, and **Clear
  Filters** at the row's end while any is set. Each control is sized to what it holds, its name inside its box
  ("Person Everyone", "Event All Events"): Person is at most 14rem wide and cuts a long name with an ellipsis, Event
  at most 13rem, and each date box is a fixed 8.75rem that always shows a whole date, empty or set, at every width
  (the box no longer keeps room for a Clear of its own). A set filter is tinted in the brand's colour, light and
  dark, so what is on is plain at a glance. Each change reads the first page again. Where the pane is narrower than
  42rem (a narrow window, a phone) the fields fold behind a **Filters** button with a count of the filters set
  (Clear Filters beside it while any is), and a line under the row says in words what is on ("Ann Lee, Share Link
  Made, 1 Dec 2026 to 29 Dec 2026"). Filters opens a popover under it, and on a phone a bottom sheet (the shared
  `ResponsivePopover`): Person and Event full width, From and To side by side, **Clear Dates**, then **Clear All**
  and **Done**; each change applies at once, as on the row.
  - **Person**: who did it: Everyone, the team's joined members by name, then anyone else the loaded rows name, such
    as a member who has left. **Event**: All Events, or one kind by its label, grouped People, the host app's own
    items in its word (Canvases, Plans, Documents, Designs, Spaces) and Connections. **From** and **To**: whole days
    in the reader's time zone, both included (To is sent as the next day's midnight). There is no filter by whom an
    event is about (`IDX32`). A From after To is turned round, never refused. A day not on the calendar (2026-02-31)
    bounds nothing, never rolling into the next month.
  - **Help and Export CSV sit at the right end of the tab bar** from `lg`, as the Files list's controls do ([The
    toolbar](one-explorer.md#the-toolbar)): Help is the Explorer's Help button (the help glyph and "Help"), Export
    CSV a secondary button with the download glyph. Below `lg` they stand at the toolbar row's right end, Help as a
    bordered glyph button ("Help: the Audit Log" to assistive technology). An organisation's Audit Log tab draws the
    same bar, its tab bar holding the same slot.
  - **No count in the bar.** The list's foot says in words how much it shows: "Showing the newest 50 events" while
    older ones remain (with **Show Older Events** beside it), and once the list is whole "All 24 events these
    filters match", or "All 24 events from the last year" with no filter set ("The one event ..." for one). No
    total is counted on the server: a large team's year would be slow to count.
- **Each row**: its id, kind and app; who did it (`actor`: their id and name) and whom a team event is about
  (`subject`); the document's id and its name then; the event's detail; and when. An invitation's row has no
  `subject` and no `detail.personId` (its `detail.memberName`, the address typed, says whom), in the JSON and the
  CSV alike.
- **Names come from accounts** on each read, as the person is named now, members who have left included (they still
  have an account). A name accounts doesn't know falls back to the one accounts sent with the event; a closed
  account's rows read `deleted` with no name, as everywhere else.

`GET /team-audit?team=<id>&format=csv` is the same read as a CSV file (the same filters), for a spreadsheet: one row
per event, newest first, with the time (UTC, ISO 8601), kind, app, who did it, whom it is about, the document and the
detail, each with its id. One file holds at most 10,000 rows; when more match, the response says where the next file
starts (`X-Next-Cursor`, passed back as `cursor`), so a year of a busy team is a few files, or a narrower date range.
A cell a spreadsheet would run as a formula is opened with an apostrophe.

## The Audit Log on a team's page

A team's admins read the log in the Explorer, on the team's page (`/explorer/team?id=<id>&tab=audit`, in every app),
in its **Audit Log** tab, in the tab row's **Admin** folder. A member never sees the tab, and its address opens People for them: it is drawn only when
accounts says the reader is an admin, and the read would refuse them anyway.

- **Read when its tab opens**: nothing is read until then. A note heads it: "Only admins see the Audit Log: who
  joined, left or changed role, what was shared, moved or deleted, and every approval and connection. Kept for a
  year."
- **Filters**, in one card above the list with the count ("24 events"), Help and **Export CSV**, each reading the first page again (on a phone the four fields fold behind a **Filters** button, "Filters On" while any is set): **Person** (who did it: Everyone, the team's joined
  members by name, then anyone else the loaded rows name, such as a member who has left), **Event** (All Events, or
  one kind by its label, grouped People, the host app's own items in its word (Canvases, Plans, Documents, Designs,
  Spaces) and Connections), and **From** and **To** (whole days in the reader's
  time zone, both included: To is sent as the next day's midnight). **Clear Filters** shows while any is set. There is
  no filter by whom an event is about (`IDX32`). A From after To is turned round, never refused. A day not on the
  calendar (2026-02-31) bounds nothing, never rolling into the next month.
- **Each row**: the disc of who did it (their picture or initials, as on People; the kind's glyph for a closed
  account or no one); one line saying who did what ("Ann Lee made a share link on Roadmap", "Ann Lee
  removed Bo Chen", "Ann Lee added the connection hooks.slack.com", "Ann Lee sent the invitation again to Kai" for a
  resent one); then a pill for what it touched (Members, Sharing, Files, Approvals, Connections, AI Key, Settings; the kind's
  label, such as "Connection Added", as its tooltip), the detail that matters
  (the link's level, into or out of the team, the connection's kind, a renamed team's old name, Take Offline), the app
  (its mark and name; a team's own and a connection's read liveworkspace) and the time. Rows sit under day bands
  (the reader's date) in one card, newest first; a row's time carries the UTC time as its tooltip. A closed account reads
  "Deleted account"; a person with no name reads "Someone".
- **A file's name opens the file** (Work Tracker 2028). In a row about one of the team's documents (shared,
  unshared, moved, trashed, restored, deleted, the four approval kinds and a setting changed), the bold name is a
  link to the document in its own app, by its id (`itemHref`, as every Explorer row opens it), so a document renamed
  or moved since still opens from its older rows, and the name the row shows stays the one it had then. It is an
  ordinary link: hover and keyboard focus show it, Enter opens it, and it opens in a new tab like any other. Which
  names link is read once a page arrives, in one `POST /items/lookup` for the page's documents (never one read per
  row): the lookup answers only what the reader could open themselves (`GET /items/:id`'s rule), so a row never gives
  access to a document. A document the lookup leaves out (deleted for good, moved somewhere the reader can't reach,
  or no longer theirs to open) stays plain text, and its row adds **No longer available** beside its pill (its
  tooltip: "It was deleted for good, or you can no longer open it"), except a `deleted` row, whose line says so
  already. A document in the Trash stays plain text too, with **In the Trash** beside its pill (none on its own
  `trashed` row), since it opens only once restored. A row with no document id (older rows, a team's own event, a
  connection's, whose bold word is the address) stays plain text, and so does every name while its lookup is
  pending or if it fails.
- **Pages**: 50 rows, then **Show Older Events** in the list's foot for the next page. One that fails keeps the rows
  and says so, with Try again, in the foot's place.
- **Export CSV** saves every row the filters match as one file, `<team>-audit-log-<YYYY-MM-DD>.csv`: it reads the
  CSV a file at a time (10,000 rows), follows `X-Next-Cursor` to the next, and joins them under one header, with a
  byte-order mark. At most 20 files (200,000 rows) are joined; past that, the file holds the newest 200,000 and a
  toast asks for a narrower date range. While it runs the button reads "Exporting…" and can't be pressed again; a
  failure is a toast, and nothing is saved. **The button is off when the list is empty** (nothing yet, or a filter
  that matches nothing: its tooltip says "Nothing to export"), so it never saves a header-only file.
  **Where the browser has the File System Access API** (`showSaveFilePicker`), the save picker opens straight from
  the click, before any read, and the file is written a CSV file (10,000 rows) at a time, so the largest export never
  holds its 200,000 rows (about 40 MB of text) in memory; closing the picker cancels quietly, and a failure drops
  the half-written file. Elsewhere the files are joined and saved as one download, as before.
- **States**: three placeholder rows while the first page loads, the toolbar already there and working; empty, "No audit events yet" ("Who joins or leaves,
  shares, moves or deletes the team's documents, and the team's connections show here for a year.", with no filters
  and no Export CSV to offer, Help still in its place); nothing matching,
  "No events match" with Clear Filters; refused (`403 not_team_admin`, an admin who has just stepped down), "Only the
  team's admins can see its audit log."; anything else (`503 team_audit_unavailable` included), "Couldn't load the
  audit log" with Try again.
- **The help article** is each app's Teams › Audit Log (`collaboration/teams/audit-log`).

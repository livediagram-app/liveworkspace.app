# Reading and acting in the Inbox

The Inbox ([one-explorer-contracts.md "Inbox"](one-explorer-contracts.md#inbox)) lists what waits on someone across
every app. Two things made it hard to use (Work Tracker 1466, Work Tracker 1472): comments an AI wrote through the MCP
filled it and read as the person's own, and a row of another app could only be opened there, never answered where it
was read. This spec sets how a row reads, how it opens and is acted on in place in every app, how read and unread
stay in step across apps, and how AI comments reach it. Built once in the shared Explorer (`packages/explorer`), so
the Explorer page (liveworkspace.app's and each app's) and every editor's panel behave the same.

## A row says what happened, who, where and when

Each row is four short lines, after a dot that marks it unread:

1. **Who** and **what happened**, in one phrase, and its age: **Priya mentioned you**, **Bo replied**, **Ana
   assigned you a card**, **Claude** (AI) **needs your response**, **6 new responses**, then "12m", "3h", "2d" or the
   date (the full date in its tooltip).
2. **What it is**: the card's number and title, the thread's title or element, the action, the form's heading, the
   page (and the card's status chip, as before).
3. **The words**: the latest comment's first line in quotes for a thread, an action's or a card's note, a
   suggestion's reason, a rule's notice. Absent when there are none.
4. **Where**: the app's Living Prism, the **app's name** (livediagram, liveplanner, ...) and the item, then the tab
   (› Board). The teal **Offline** pill for an item only this browser holds. An action or card with a due day says it
   after the reason, as its editor does ("To do · Due tomorrow", "Due Thu 3 Dec", the year when it is another), in
   the reader's own zone, red once past; one without a due day says nothing more.

An **unread** row has the brand dot before its lead and its who and title semibold; a read row has neither. The
reason's icon is kept beside the phrase so it never rests on words alone. A row an AI wrote last reads the
assistant's name with the violet **AI** chip, on the violet sparkle tile in place of a face (below, "AI comments").

The list keeps its date dividers (Today, Earlier This Week, Older), its filter dropdown and its keys.

## Opening a row: the thread in place

Choosing a row (a click, a tap, j/k or the arrows) shows it in the reading pane: beside the list on a page 768 px
or wider, in the list's place on a phone and in every editor's panel, under the shared back bar. The pane shows the
**whole thread** for a thread row, every comment oldest first, read from the owning app: an element's thread from
`GET /api/<items>/:id/comments?status=all`, a Plan card's thread from `GET /api/projects/:id/threads?item=<card id>`
(the threads on that one card). An AI's comment in the thread reads the assistant's name, the **AI** chip and
"for <person>" (the person whose token it wrote with: **for You** when that is the reader). A read that fails keeps
the row's latest comment, as before. A comment's web addresses are links in the pane and plain text in the row
([Links in written text](../022-interface-design/linked-text.md)).

## A Plan card's row: the whole card, in place

A row about a Plan card (one of a card's threads, a card assigned to the reader, a card moved, a card coming due) is
read best on the card itself, in its own layout, with everything on it (Work Tracker 1862). So for these rows the
reading pane **is the card**: liveplanner's own card panel, the component a board opens, never a copy, live and
editable as the reader's role allows. The Inbox draws no picture of it and no copy of its thread under it.

### The strip

A strip 56 px tall sits across the top of the pane, over the card:

- **Why you're here**, in one line: the reason's icon and its sentence (**claude-code asked for your response** with
  the AI chip, **Priya moved this to Selected for Development**, **Ana assigned this to you**, **Due tomorrow**),
  then its age.
- **Where**, under it: the plan's name › the board's name (› Board when the card sits on no board's tab).
- **1 of N**, the row's place in the list as it is filtered now, with **Previous (K)** and **Next (J)**.
- **Snooze (H)**, **Done (E)** (the strip's one filled button) and **Open in liveplanner** (↗, an icon button with
  its name as a tooltip; ↵ too).

Everything else (the card's type, number, status, title, tabs and Details) is the card's own, drawn by liveplanner.

### Where it opens, and what it marks

The pane opens the card where the row points, a **focus** worked out from the row with no extra request:

| The row                                     | Focus                                      | What the card does                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ------------------------------------------- | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| One of the card's threads                   | `thread` (its id, from the row's element)  | Opens on the tab holding the thread's Comments field, unhides it from Resolved when it is resolved, scrolls to it and rings it amber with a **From your Inbox** tag. Its reply box takes the keyboard on **R**, already **Replying to** it. A resolved thread reads quieter, with **Reopen**; nothing waits on the reader, so **Done** clears it. On a layout that keeps the conversation elsewhere (Work and Conversation, Card Story), the mark lands where that layout keeps the thread. |
| A card assigned to the reader               | `field` (the person field that names them) | Opens on the tab holding that field (Details when it has none), rings it with **Assigned to you**.                                                                                                                                                                                                                                                                                                                                                                                          |
| A card coming due, or past due              | `due`                                      | Rings the Due field with **Due** and its day.                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| A card moved by someone else (a new notice) | `status` (from, to)                        | Rings the status track's new box and dashes the one it left, with **Priya moved it here from Under Review · 3m ago**.                                                                                                                                                                                                                                                                                                                                                                       |

The ring and its tag are the card's own (liveplanner draws them, so each layout puts them where it keeps that part),
and they stay until the reader moves to another row. Every other part of the card works as it does on the board.

### Status-move notices

A card moved to another status by someone else now reaches **the person it is assigned to** as an Inbox row:
**Priya moved your card**, the card's number and title, **Moved from Under Review**. liveplanner already tells the
index each move (who, from, to, when: `card-moves`); the index keeps one notice per assignee who is not the mover,
for 30 days, read with the rest of the Inbox (`cardNotices`, [one-explorer-contracts.md "Inbox"](one-explorer-contracts.md#inbox)).
They are rows like any other: read and unread, Done and Snooze, counted in the badge while unread, under the
**All** filter.

The Inbox names the states as the plan's boards name them (**Moved from Under Review**, **Ben moved this to
Doing**), never by a state's id: liveplanner sends each move's names beside its ids (`fromName`, `toName`), and the
card's status track marks the move by the ids. A notice from before names, or a state no board shows, is said
plainly: **Ben moved this card**, **Moved**. Every card layout that shows the card's status marks the move: the status
track (Command Center, Work and Conversation), the time bar (Card Story) and the hero's status (Bento Hero).

### Live, editable, and only what the role allows

- **The card is the plan's, live.** It joins the plan's room as the board does, so a change anyone makes shows at
  once and a change made here reaches everyone. The reader's role on the plan decides what they can do, as on the
  board: an Editor and a Participant edit the card and reply; a **Viewer** sees the whole card marked **View Only**,
  nothing edits, and the thread says **You can view this plan but not reply or resolve.**
- **The keys stay the Inbox's.** While no field of the card has the keyboard, J, K, E, H, R, ↵ and Escape reach the
  Inbox. Inside a field they are the field's; Escape leaves the field and gives the keys back.

### How the card gets here

The Inbox never draws a card: it asks the page's host for the item's own view (`InboxHost.itemView(target, focus,
on)`, `@liveworkspace/explorer`). A host without one keeps the reading pane as it was before (the picture and the
thread, below), so an app that has no such view loses nothing.

- **Everywhere but the open plan, a frame.** On liveworkspace.app, on every app's Explorer page and in every editor's
  Explorer panel, the view is a frame of liveplanner's **card page** (`/embed/card?d=<plan>&card=<card>`,
  [liveplanner workbench-embeds.md "The card page"](../../../../liveplanner/docs/specs/013-workspace/workbench-embeds.md#the-card-page)).
  It signs in with a **card ticket**, the live embed ticket asked for one card
  ([workbench.md "Live embed tickets"](../011-workbench/workbench.md#live-embed-tickets)): asked with the reader's own
  token, bound to this page's origin, single use and a minute long, at the reader's own level on that plan and never
  more. Frame and page talk by `postMessage`, each checking the other's origin and window: the page sends the card
  and its focus (`inbox:focus`); the frame says when the card is drawn (`card:ready`), when it can't be
  (`card:gone`, with why), when the reader acted in it (`card:acted`) and which Inbox key was pressed inside it
  (`card:keys`).
- **In liveplanner, the open plan in place.** In the editor's Explorer panel, a row on the plan open in the editor
  draws the card from the editor's own plan, with no frame.
- **Lazily.** The frame's code and the card load only when a card's row is shown; the Inbox's first paint waits for
  neither. One frame is kept while the rows shown are on the same plan: J and K on that plan swap the card in place.

### States

- **Loading.** The strip draws at once from the row; under it a quiet skeleton of the card holds its place until the
  card is drawn, so nothing moves.
- **Deleted, or no access.** The card is in its plan's Trash, the plan is, or the reader can no longer open it: the
  pane says which (**This card was deleted**, **You no longer have access to this plan**), keeps what the row holds
  (its type, number, title, status and the latest comment), and offers Done and Open. A failure to reach liveplanner
  says **Couldn't load this card** with **Try Again**: so does a ticket that couldn't be had or renewed for a passing
  reason (an expired sign-in, an outage, no network). Only the server's refusal of the plan says no access.
- **View only**, **resolved thread**: above.

### On a phone

The pane is a full sheet over the list: the strip is one row (Back to the Inbox, 1 of N, Done), the reason and
place under it, then the card in its phone layout, its targets 44 px. The reply box sits at the sheet's foot,
already Replying to the thread.

### Where the card can't be shown here: the picture

A host with no card view (an Offline plan's row, a page with no way to ask for a ticket, a guest on another app's
address) keeps the pane as before: the verbs, the picture and the thread. The picture is the card as liveplanner
draws a Detailed card (Work Tracker 1611): its type chip, number and priority; its title; the opening of its
description; up to four of the fields its type's Detailed face shows; its labels; its status and who has it, read
from `GET /api/projects/:id/items/:card/preview`
([items.md "In the Inbox"](../../../../liveplanner/docs/specs/026-plan/items.md#where-it-shows)) and kept for the
visit, in a frame of one fixed height (15rem; 13rem in the panel and on a phone). When it can't be read the frame
shows the item's thumbnail. Other apps' rows keep the item's thumbnail.

## Acting in place, in every app, for every app's threads

The pane's verbs:

- **Reply** (r): a field under the thread and **Send** (⌘↵). The reply joins the thread at once. On a Plan card's
  row the reply box is the card's own, on the thread.
- **Resolve**: the thread is resolved in its app; the row leaves the list and the pane moves to the next row. On a
  Plan card's row it is the thread's own Resolve, on the card.
- **Done** (e): the row leaves the Inbox and the pane moves to the next one. Its work is not done in its app by it;
  the row comes back when it changes (a new comment, the card handed over again). Kept by the index for the person,
  on every device ("Done and Snooze", below).
- **Snooze** (h): the row leaves the Inbox until 9:00 tomorrow, the reader's time, then comes back where its time
  puts it.
- **Mark Unread** / **Mark Read** (u): an icon button at the end of the pane's place line, with its name as a
  tooltip; the row's read state, below.
- **Open in <app>** (↵): always there, opening the row at its place in its app, as before.

On a Plan card's row the strip holds Snooze, Done and Open; on any other row Done and Snooze are icon buttons at the
end of the pane's place line, beside Mark Unread, with their keys in their tooltips. Mark Done on an action, which
completes it in its app, stays a button of its own.

Reply and Resolve work on **every app's threads from every page with the Inbox**: liveworkspace.app, each app's
Explorer page and each editor's panel. On liveworkspace.app the page's workspace token is already addressed to
every app's API. On an app's own address, and in its editors, the page asks accounts for one through its own
bearer: `GET /api/workspace/account/workspace-token` (the app's router forwards it to accounts'
`/api/account/workspace-token`, [accounts.md "liveworkspace.app's own token"](../003-accounts/accounts.md#liveworkspaceapps-own-token)),
kept until a minute before it runs out and asked once for every app's rows. With it the pane calls the owning app's
comment routes as the person, exactly as liveworkspace.app does. A signed-out reader, a guest (who has no account
to trade for a token) and a page whose ask fails offer no Reply or Resolve on another app's rows (Open in the app stays).

### Share roles

The owning app decides, as for any comment: a **Participant** or an **Editor** of the item replies and resolves; a
**Viewer** does neither (each product's comment routes answer 403). The pane reads the reader's level on the item
from the index (`GET /items/:id`, `item.access`, already read for its thumbnail) and offers Reply and Resolve only
at `participate` or above; for a Viewer it says **You can view this <kind> but not reply or resolve.** under the
verbs, and Open in the app stays. A refusal the pane could not foresee (a role changed since) says **Couldn't send
your reply.** or **Couldn't resolve this thread.**, as before. A verb that finishes after the
person chose another row touches neither that row nor their choice; a reply that fails then says so in a toast, and its
row shows its words again.

## Done and Snooze, kept by the index

Done and Snooze are the person's, kept by the index beside read state (`PUT /inbox/read` `done`, `undone`,
`snooze`, `unsnooze`; `GET /inbox` `read.done` and `read.snoozed`, [blueprints/inbox.md "Read state"](blueprints/inbox.md#read-state)),
so a row cleared in one app is cleared in every app and on every device.

- **Done** keeps the row's time: the row is hidden while its time is no later than that, and lists again (unread)
  once it changes.
- **Snooze** keeps a time at most 30 days ahead: the row is hidden until then, and lists again as it was.
- A row done or snoozed is neither listed nor counted in the badge. Mark All Read leaves both as they are.
- The change shows at once and is sent in the background, as read state is; a guest's are the page's alone.

## Read and unread, kept by the index

Read state is the person's, kept by the index (`inbox_reads`, `inbox_read_marks`, [blueprints/inbox.md "Read
state"](blueprints/inbox.md#read-state)), so a row read in livediagram reads as read in liveplanner, on
liveworkspace.app and on another device, at the next read of the Inbox (at most 30 seconds on an open page, at once
on coming back to the tab).

- A row is **read** when the person has chosen it and it has been shown in the pane for 1 second (the first row the
  page shows on its own as it opens is not read by that), or acted on there (Reply, Resolve, Open in the app), and
  **unread again when it changes**: a new comment, a card handed over again (its time moves past the time it was read
  at). A thread whose latest comment is the reader's own (not their assistant's) is read: their reply, here or in the
  app, has nothing new for them.
- **Mark Unread** (u) in the pane makes it unread until it is read again; **Mark Read** undoes that.
- **Mark All Read**: a glyph button (a double tick, tooltip **Mark All Read**) in the Inbox's header row, beside the
  filter, on the page and in the panel; disabled while nothing is unread. Every row listed or not becomes read; what
  arrives after is unread.
- Each change shows at once (the page holds it until the next read agrees) and is sent to the index in the
  background, one after another in the order made (a Done then its Undo, or Mark Unread then Mark Read, land as made);
  a failed send keeps the change on this page and is tried again with the next change.
- **The count** ([inbox-notices.md "The count"](inbox-notices.md#the-count)) is the rows that wait on the reader and
  are unread: Mark All Read clears the badge, and new work raises it again. A thread whose latest comment is the
  reader's own reads as read, so it is never counted: a mention they answered in the app leaves the badge as it
  leaves the list's dot (`ownLatestComment`).
- A guest's read state is the page's alone (the index keeps none for a guest).
- An index from before read state answers none: every row reads unread, and the count is as it was.

`GET /inbox` answers `read: { before, at }` for an account: `before` the time of their last Mark All Read (0 for
never) and `at` the time each listed row was read at (`0`: marked unread), by row key (`inboxRowKey`,
`@liveworkspace/index-client`). A row is read when `at[key] >= its time`, or, with no entry, when `before >= its time`.

`PUT /inbox/read` `{ read?: [{ key, at }] (≤ 200), unread?: [key] (≤ 200), all?: true }`, an account's alone (a guest
or an app `403`), writes them in one batch: `all` first (the mark moves to now, and every row entry of theirs goes),
then each read (`at` kept as the row's time it was read at, never moved back) and each unread (`at` 0). `204`; a key
over 300 characters, a bad time or too many `400 invalid_read`. The person's entries are kept to the newest 1,000.

## AI comments

A comment an agent writes through an API token (the MCP's tools, the CLI, a script) is stamped by its app with
`ai: true` and the assistant's name, `agent` (the MCP's client name, `X-<App>-Agent`; else the token's name; else
**MCP**, **CLI** or **API Token**, `itemAgentOf`), and stays the person's comment (`authorId` theirs).
Whichever door it comes through: a comment route, or a new comment inside an agent's changeset (a whole-tab
`replace` that carries a thread), stamped the same way by `agentCommentStampOf` (`@liveworkspace/index-app`), and the
owner's new-comment email says **Generated by AI** for both.

- **It makes no Inbox entry by default.** A thread whose every comment is an AI's, none asking for a response, is
  listed in nobody's Inbox (`aiState` `quiet`, below); it is still pushed, so History and the event log keep it. An
  AI's reply in a thread people wrote in keeps the thread listed as it was, its latest comment marked AI.
- **An AI can ask for a response.** A comment created with `needsResponse: true` (the MCP's `change_threads` and
  `change_plan_threads` start and reply ops, the comment routes' body; only an agent's comment keeps it) asks the
  people the thread reaches (the item's owner, those in it and those mentioned) to answer or act. While no person
  has written in the thread since, its row is listed with **Needs your response** (the speech bubble icon, counted in
  the badge, a mention's weight), marked AI with the assistant's name. A person's reply ends it.
- **It never reads as mine.** A row whose latest comment is an AI's names the assistant (**Claude** with the AI chip
  on the violet sparkle tile), never "You", and the pane's comment says **for You** or **for Priya**.
- **Every app's own thread says the same.** A card's, an element's, a Sheet cell's or a page's thread in each app
  names an AI's comment by the assistant (its initial on the disc), then the **AI** chip, **for Priya** (the token's
  person) and, when flagged, **Asks for a response**: one `AiCommentMarks` (`@liveworkspace/ui/ai-comment-marks`),
  which the Inbox's chip and ask badge are too. An agent's comment from before the name was kept still shows
  **Generated by AI**. liveknowledge's page-foot threads keep the name but take no `needsResponse`, since they make no
  Inbox row to ask from. The byline wraps on a narrow panel rather than cut the name. A card thread an assistant
  starts is titled and previewed by the assistant ("Claude: ..."), and a closed tile's disc is its.
- **The arrival notice names it too.** A row arriving while a file is open ([inbox-notices.md](inbox-notices.md)) reads **Claude asked for your response** for an
  ask and **Claude commented** for a note, never the token's person; a mention still names who mentioned you, the assistant when an AI's comment did. Opening a file names no one: its notice only counts the unread rows
  ([inbox-notices.md "On opening a file"](inbox-notices.md#on-opening-a-file)).
- **So does every list of comments.** Comments Here, Waiting on Me, Activity and History, each app's Collaborate
  panel, a card's feed and a canvas thread sign it with the assistant by one rule ([one-explorer.md "Who and what a row
  says"](one-explorer.md#who-and-what-a-row-says)), and never fold it into its person's own run of comments. The
  Inbox's own row and pane do too: a mention an assistant wrote reads **Claude mentioned you**, with the AI chip.
- Old clients keep working: a comment without `needsResponse` simply makes no entry, and a push from an app before
  this change carries no `aiState` (read as before).

A thread's push says it (`CollabThreadInput`, [one-explorer-contracts.md "What an item pushes"](one-explorer-contracts.md#what-an-item-pushes)):
`latestAgent` (the latest comment's `agent` when it is an AI's, else absent) and `aiState`: `quiet` when every comment
is an AI's and none asks, `ask` when an AI comment with `needsResponse` is newer than every person's comment, else
absent. Worked out once, by `threadAiState` (`@liveworkspace/model-core/comment-ai`), for every app's threads.

## Telemetry

Through the host's `onTelemetry` (`Activity`): `Changed` `Read`, `Unread` and `ReadAll` for the read verbs, `Changed`
`Done` and `Snooze` for those two, as `Activity·Added` (`Reply`) and `Activity·Resolved` (`Thread`) are for the
others.

## Not in scope

- A mention inside a card's field: a card's fields take no mentions (only its comments do), so no such notice
  exists; the pane's `field` focus is ready for one.
- Choosing when a snooze ends (it is always 9:00 tomorrow), and a list of what is done or snoozed.
- Reply and Resolve on an Offline row (only its editor reaches that store).
- Read state for the editor's Inbox notices, which keep their own seen rows per browser ([inbox-notices.md](inbox-notices.md)).

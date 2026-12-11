# The sidebar's views: Pages, For You and Recent

Status: **being built** ([blueprint](blueprints/page-tree.md) "The views"). Asked for by the owner on 2026-12-09:
"design me a better sidebar for liveknowledge, something less basic and boring, more effective and brilliant", then,
of the three directions, the one called For You: "flesh it out more", "replace for everyone", "make sure the detail
and consideration is amazing, and work great on mobile too".

The left sidebar answers three questions, one view each: **where is it** (Pages, the page tree of [Knowledgebases and
pages](knowledgebases-and-pages.md) "The page tree"), **what needs me** (For You) and **what changed** (Recent).
They share the sidebar's head (the knowledgebase's name and its menu, Search) and its foot (New Page, Hide Pages).

## The switch

- Under the head, a row of three tabs: **Pages**, **For You**, **Recent** (Pages first: owner 2026-12-11, Work Tracker
  1692, "make pages the first one in the list"), equal widths (on a sidebar too narrow for that, For You keeps room for its whole name and count and the other two share the rest), on a slate track; the chosen
  one is a white (dark: slate-800) pill with a hairline shadow. It is a real tab list for the keyboard
  (WAI-ARIA tabs, automatic activation): one Tab stop, Left and Right move between the tabs and show each, Home and
  End the first and the last. Each view is a `tabpanel` named by its tab.
- **For You carries a count** of the things waiting on the person (below, "The count"): a brand pill, white figures,
  optically centred, the same width from 1 to 99 (then 99+) so a new item never shifts the label. Seen, not read: the
  tab's name says the count ("For You, 3 waiting"). None waiting, no pill.
- **Which view opens:** the one last chosen, kept in this browser per knowledgebase. A knowledgebase never opened here
  opens on Pages, so a new reader sees its structure first. The view never changes by itself: something new arriving
  raises the count, never switches the view.
- **Who sees which views:** the switch shows only where there is more than one view.
  - For You needs a signed-in person and the knowledgebase's room: a guest, an Offline knowledgebase and an embed have
    no For You.
  - Recent needs the whole knowledgebase: a link confined to one page has no Recent (and so no switch).
  - A Viewer has all three; their For You holds only what a Viewer can act on (below).
- Search moves into the head beside the name (the rail's compact Search: the magnifier, then the same search dialog
  Cmd or Ctrl K opens), so the switch costs the sidebar no height.

## For You

The things waiting on the person, most pressing first, each a row with what it is, why it is here and one action.

### Its groups, in order

1. **Waiting on You**
   - **Approval requested:** a page Pending Approval that the person may decide (approval.md: an Editor or
     Participant signed in, not the one who asked). "Sam asked for your approval". Action **Review**: opens the
     page, its Page Health approval form showing.
   - **Suggested edits:** a page with agents' edits waiting, for an Editor ([Insights](insights.md) "Edits suggested
     by agents"). "2 edits suggested by agents". Action **Review**: opens the page, its Suggested Edits showing.
   - **Unanswered questions:** questions asked of the knowledgebase that no page answers, for an Editor or a
     Participant ([Insights](insights.md) "Questions nobody could answer"), the five asked most. "Asked 3 times".
     Action **Write**: a new top-level page titled with the question, opened with the caret at the end of its title.
2. **Due for Review:** the person's own pages whose review is due ([Verification](verification.md)), most overdue
   first. "Due 4 days ago", "Due today". Action **Verify**: verifies it where it stands, as the meta row's Verify does,
   and the row leaves with a toast ("Verified “On-call Runbook”."). None under a Review Period of Never.
3. **Required Reading:** the pages the person is asked to read and has not confirmed
   ([Required Reading](required-reading.md)), oldest request first, with the group's progress ("3 of 5 read", a bar).
   "Asked 3 days ago". Action **Read**: opens the page.
4. **Watching:** the pages the person watches that others changed in the last 14 days ([Watching](watching.md)),
   newest first, one row a page: "Mo and 2 others edited it", "Moved", "Approved". Folded by default; its header
   shows how many are new since the person last opened the group. Action **Open**. It never adds to the count.
5. **Jump Back In:** the three pages this browser opened last here (search-and-ask.md "Search"'s recent pages), not
   the open one. Plain rows, no action button.

A group with nothing in it is not drawn; Required Reading keeps its header and bar while it has pages asked of the
person, read or not, so progress shows. Each group's header folds it (a chevron, `aria-expanded`); folding is kept in
this browser per knowledgebase.

### A row

- A 22 px tile in the group's tint with the group's glyph (approval: a tick in a circle, sky; suggested edits: a pen,
  violet; question: a question mark, rose; due: a clock, amber; reading: an open book, lime; watching: an eye,
  slate), the title (one line, cut with an ellipsis, whole in a tooltip when cut), and the reason under it in
  slate-600 (dark: slate-400).
- Pressing the row (anywhere but its buttons) opens the page; a question's row starts its Write.
- **With a mouse,** the action button and **Snooze** (a clock) show at the row's right while it is pointed at or holds
  the focus, fading in over 150 ms, laid over the row's end: at rest the title and reason have the row's whole width,
  and while the buttons show the text fades out under them, so nothing moves.
- **On a touch screen** the action is a button always shown, 44 px tall, and Snooze is in the row's **…** (a 44 px
  square), the only other control.
- **Snooze** hides the row until next Monday at 09:00 (this browser's time), kept in this browser per knowledgebase,
  and says so in a toast with **Undo** ("Snoozed “Expenses” until Monday."). A snooze is of that one occurrence: a
  page that comes due again, a new approval request or a new suggestion shows again at once.
- Rows leave and arrive with the add-and-remove motion (fade and height, 150 ms; at once with reduced motion), and the
  list never jumps under the pointer: a row acted on leaves only after its toast shows.

### The count

Approval requests, suggested edits (an Editor's), unanswered questions (an Editor's or Participant's), own pages due
and unread Required Reading, less what is snoozed. Watching and Jump Back In never count. It is the same figure on
the tab, on the rail's For You button and on a phone's Pages button.

### All caught up

With nothing waiting, For You leads with a quiet card: a brand tick, "You're all caught up", and when the person's
next review comes due ("Your next review is due in 6 days") or, with none, "Nothing is waiting on you.". Watching and
Jump Back In follow it.

### A Viewer

A Viewer can neither decide, verify nor write: their For You holds Required Reading, Watching and Jump Back In.

## Pages

The page tree as it is. Under the switch there is **no Pages heading**: the chosen tab already says Pages (owner
2026-12-11, Work Tracker 1692: "it feels really pointless that it says pages as a title"). Where there is no switch (an
Offline knowledgebase, a link confined to one page, an embed) the tree keeps its Pages heading.

Between the switch and the tree, one row holds the **quick filters** at its left and Filter by Label at its right
(page-surface.md "The label filter"); with neither, the row is not drawn. The quick filters are two toggle chips:

- **Due** (pages whose review is due; not under a Review Period of Never) and **Waiting** (Pending Approval or with
  suggested edits), each with its count and hidden at 0.
- Pressing one turns it on (pressing the other moves to it); pressing the one that is on turns it off, showing every
  page again. There is no **All** chip and no **Mine** chip (owner 2026-12-11: "badges that say like all and mine. I
  don't like them. I want them gone.").
- A filter keeps the pages it names and the pages above them, as the label filter does, and the two together keep
  only what both keep. The choice is this browser's and is not kept past the session (module state, never stored),
  so nothing saved names Mine; a filter whose pages are gone reads as none.

## Recent

What changed in the knowledgebase, newest first, from its activity log (below), 30 days of it.

- Grouped under **Today**, **Yesterday**, **This Week** and **Earlier**.
- A row: who (a person's disc in their colour with their two initials, as their avatar shows them, an agent's rounded square in violet with its initial), the page's
  title, and what happened in words ("Edited", "Edited 4 times", "Verified", "Moved", "Moved to the Trash",
  "Approved", "Rejected", "Suggested 2 edits"), then the time ("10m", "3h", "Mon", "4 Nov").
  The person's own rows name them "You".
- Filters: **Everyone**, **People**, **Agents**, **Me**; this browser's choice for the session.
- Pressing a row opens its page; a page now in the Trash reads struck through with "In the Trash" (unless the row is the move itself, which says so) and opens nothing;
  a page deleted for good drops out of the log.
- It loads 40 rows, and **Show More** at its foot the next 40. It refreshes when it is shown, when the window takes
  the focus and every minute while shown; new rows arrive at the top without moving what is under the pointer.
- Empty: "Nothing has changed here in the last 30 days." Under a filter: "Nothing from agents in the last 30 days."

## The rail and the peek

Folded to its rail, the rail gains **For You** (a bell, with the count) under Show Pages. Pressing it opens the
sidebar on For You; resting a mouse on it slides For You out over the page (the peek), and resting on the rest of the
rail slides out the view last chosen. The peek's foot holds Keep Pages Open as today.

## On a phone

The Pages sheet holds the same three views: the head (the knowledgebase's menu, Search), the switch at 44 px, then
the view. Rows are 56 px with their action always shown (above, "A row"); choosing a page or acting on one that opens
a page closes the sheet. The top row's Pages button carries the count. The sheet opens on the view last chosen.

## The activity log

Recent reads the knowledgebase's own log, kept in its Durable Object (`page_activity`), never in D1.

- A row is written where a change to a page is already noted for watchers (watching.md "What a watcher hears of":
  saved, a version restored, moved, deleted, approved, rejected; never a review coming due, which nobody did), and where a page is verified or agents suggest edits on it,
  whether or not anybody watches.
- A person's saves of one page within an hour fold into one row with a count, as the Inbox's updates do. Who is kept
  as their id, their name at the time and whether they were an agent (an agent's name).
- Kept 30 days and at most 2,000 rows; a page deleted for good takes its rows with it.

## The api

- `GET /api/documents/:id/activity?before=<at>&limit=<n>` (every role, the whole knowledgebase only): the log's rows,
  newest first, `limit` at most 100 (default 40), with `more` when older ones exist. Each row: `tab`, `title`, `kind`,
  `count`, `at`, `actor` (`{ name, agent }`, the name the change was made under), `mine` (the caller's own) and
  `trashed`. No person's id is sent.
- `GET /api/documents/:id/for-you` (a signed-in person, the whole knowledgebase only; `private, no-store`): what the
  room alone knows of For You. `reading` (the Required Reading pages asked of the caller, each with `readAt` once
  read, and `askedAt`), `watching` (the caller's watched pages changed by others in 14 days: `tab`, `title`, `kinds`,
  `actors`, `latestAt`), `suggestions` (an Editor's: `tab`, `title`, `count`) and `questions` (an Editor's or
  Participant's: `key`, `question`, `asked`, `lastAt`, five at most). Approvals and due pages are worked out in the
  editor from the page list it already holds, so they are live as fields change.

## Share roles

|         | Editor     | Participant        | Viewer                                   | Guest / link visitor                  |
| ------- | ---------- | ------------------ | ---------------------------------------- | ------------------------------------- |
| For You | everything | no suggested edits | Required Reading, Watching, Jump Back In | none                                  |
| Pages   | yes        | yes                | yes                                      | yes                                   |
| Recent  | yes        | yes                | yes                                      | yes (not a link confined to one page) |

## Telemetry

Closed-vocabulary tokens: `UI Changed SidebarViewForYou`, `SidebarViewPages`, `SidebarViewRecent`; `UI Used
ForYou<Kind><Action>` (ForYouDueVerify, ForYouApprovalReview, ForYouQuestionWrite, ForYouReadingSnooze,
ForYouWatchingUndo, ForYou<Kind>Row for a row pressed); `UI Used RecentFilter<Everyone|People|Agents|Me>`,
`RecentOpen`, `RecentShowMore`; `UI Used PagesFilter<Due|Waiting>`, and `PagesFilterAll` when the one on is turned off; `Tab Created FromForYou`.

## Offline

An Offline knowledgebase keeps the page tree alone, as before: no switch.

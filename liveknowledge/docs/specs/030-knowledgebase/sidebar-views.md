# The sidebar's views: Pages and Recent

Status: **being built** ([blueprint](blueprints/page-tree.md) "The views"). Asked for by the owner on 2026-12-09:
"design me a better sidebar for liveknowledge, something less basic and boring, more effective and brilliant".

The left sidebar answers two questions, one view each: **where is it** (Pages, the page tree of [Knowledgebases and
pages](knowledgebases-and-pages.md) "The page tree") and **what changed** (Recent). They share the sidebar's head (the
knowledgebase's name and its menu, Search) and its foot (New Page, Hide Pages).

**No For You** (owner 2026-12-16, Work Tracker 1893: "We've got pages, for you and recent. But I really [hate] the for
you section, and I want that gone."). It was a third view of what waited on the person. It is gone from liveknowledge
alone: "that's just in live knowledge... because we do use that terminology in other apps. I don't want to lose it
everywhere." liveplanner's For You widget and Start Planning suggestions, the Explorer's and the browser extension's
For You are unchanged. What it gathered still shows where it lives:

- **Approval requested:** the Pages view's **Waiting** quick filter, the page's meta row and Page Health, Home's
  **Waiting for Your Approval** ([Approval](approval.md) "Where it shows").
- **Suggested edits:** the tree row's count and the **Waiting** quick filter, the page itself, Insights.
- **Unanswered questions:** Insights' **Questions Nobody Could Answer**.
- **Due for Review:** the tree row's Due pill and the **Due** quick filter, the meta row's Verify, the review emails.
- **Required Reading:** the banner on the page, Page Info, the reminder email.
- **Watching:** the Inbox ([Watching](watching.md) "In the Inbox").
- **Jump Back In:** the Search dialog's recent pages.

## The switch

- Under the head, a row of two tabs: **Pages**, **Recent** (Pages first: owner 2026-12-11, Work Tracker 1692, "make
  pages the first one in the list"), equal widths, on a slate track; the chosen one is a white (dark: slate-800) pill
  with a hairline shadow. It is a real tab list for the keyboard (WAI-ARIA tabs, automatic activation): one Tab stop,
  Left and Right move between the tabs and show each, Home and End the first and the last. Each view is a `tabpanel`
  named by its tab.
- **Which view opens:** the one last chosen, kept in this browser per knowledgebase. A knowledgebase never opened here
  opens on Pages, so a new reader sees its structure first. A kept choice this session does not have (For You, kept
  before it was removed; Recent on a link confined to one page) opens on Pages, with no error and never an empty
  sidebar. The view never changes by itself.
- **Who sees which views:** the switch shows only where there is more than one view. Recent needs the whole
  knowledgebase and its room: a link confined to one page, an Offline knowledgebase and an embed have no Recent (and
  so no switch). Every role, a guest's too, has both.
- Search moves into the head beside the name (the rail's compact Search: the magnifier, then the same search dialog
  Cmd or Ctrl K opens), so the switch costs the sidebar no height.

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
- A row: who, on the same disc as the page header's makers ([Page surface](page-surface.md) "Who made the page"): a
  person by their two initials on their colour (their own preference, else the one Automatic picks from their name),
  an agent as the sparkle on its owner's colour and named for them, "Claude for Ada" (Work Tracker 1900); an agent
  whose owner nobody can name keeps the brand tint and its own name. Then the page's
  title, and what happened in words ("Edited", "Edited 4 times", "Verified", "Moved", "Moved to the Trash",
  "Approved", "Rejected", "Suggested 2 edits"), then the time ("10m", "3h", "Mon", "4 Nov").
  The person's own rows name them "You".
- Filters: **Everyone**, **People**, **Agents**, **Me**; this browser's choice for the session.
- Pressing a row opens its page; a page now in the Trash reads struck through with "In the Trash" (unless the row is the move itself, which says so) and opens nothing;
  a page deleted for good drops out of the log.
- It loads 40 rows, and **Show More** at its foot the next 40. It refreshes when it is shown, when the window takes
  the focus and every minute while shown; new rows arrive at the top without moving what is under the pointer.
  When more is new than one read holds, the list starts over from the newest, so no change between the two is missed.
- Until a first read succeeds it says "Recent could not load. It tries again in a minute.", never that nothing changed;
  a Show More that fails says so in a toast.
- Empty: "Nothing has changed here in the last 30 days." Under a filter: "Nothing from agents in the last 30 days."

## The rail and the peek

Folded to its rail, the rail holds Show Pages, Search, New Page and the Trash. Resting a mouse on the rail slides the
view last chosen out over the page (the peek). The peek's foot holds Keep Pages Open as today. It slides back once the
pointer has left it, but not while a menu opened from it is open or a name is being typed in it.

## On a phone

Owner 2026-12-28 (Work Tracker 2020): "Hide the pages and recent buttons in mobile just use pages for mobile". The
Pages sheet has **no switch and no Recent**: it always shows Pages, under the head (the knowledgebase's menu, Search
with Filter by Label at its right-hand end). The view last chosen on a desktop is kept as it was: a phone never reads
it to show Recent and never writes it, so someone who left a desktop on Recent still gets Pages on their phone, and
Recent again on the desktop. Choosing a page closes the sheet. The top row's Pages button carries no count.

## The activity log

Recent reads the knowledgebase's own log, kept in its Durable Object (`page_activity`), never in D1.

- A row is written where a change to a page is already noted for watchers (watching.md "What a watcher hears of":
  saved, a version restored, moved, deleted, approved, rejected; never a review coming due, which nobody did), and where a page is verified or agents suggest edits on it,
  whether or not anybody watches.
- A person's saves of one page within an hour fold into one row with a count, as the Inbox's updates do. Who is kept
  as their id, their name at the time and whether they were an agent (an agent's name). A page an agent moves to the
  Trash is the agent's row, under the person it acts for, as its saves are: never "You".
- Kept 30 days and at most 2,000 rows; a page deleted for good takes its rows with it. A closed account's
  rows stay, as Deleted account's.

## The api

- `GET /api/documents/:id/activity?before=<at>&beforeId=<id>&limit=<n>` (every role, the whole knowledgebase only): the log's rows,
  newest first, from under the row `before` and `beforeId` name (a page deleted with its subpages notes them all at one
  moment, so the time alone skips rows), `limit` at most 100 (default 40), with `more` when older ones exist. Each row: `tab`, `title`, `kind`,
  `count`, `at`, `actor` (`{ name, agent, owner?, color? }`: the name the change was made under; for an agent, `owner`
  is the name of the person it acted for; `color` is the person's colour preference, an agent's its owner's, where
  they set one), `mine` (the caller's own) and `trashed`. No person's id is sent. The names and colours come from one
  batched profiles read for the page of rows (40 people at most), never a read per row.
- `GET /api/documents/:id/for-you`, which fed For You alone, is removed with it (Work Tracker 1893): it answers 404.

## Share roles

|        | Editor | Participant | Viewer | Guest / link visitor                  |
| ------ | ------ | ----------- | ------ | ------------------------------------- |
| Pages  | yes    | yes         | yes    | yes                                   |
| Recent | yes    | yes         | yes    | yes (not a link confined to one page) |

## Telemetry

Closed-vocabulary tokens: `UI Changed SidebarViewPages`, `SidebarViewRecent`; `UI Used
RecentFilter<Everyone|People|Agents|Me>`, `RecentOpen`, `RecentShowMore`; `UI Used PagesFilter<Due|Waiting>`, and
`PagesFilterAll` when the one on is turned off.

## Offline

An Offline knowledgebase keeps the page tree alone, as before: no switch.

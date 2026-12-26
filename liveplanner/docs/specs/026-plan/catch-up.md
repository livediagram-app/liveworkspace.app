# Catch Up

liveplanner can say what happened on a plan while someone was away. Each card keeps its own
[history](items.md#history) and the Inbox notifies only what is aimed at the reader (mentions, comments on their
threads, assignments: liveworkspace's [inbox-notices.md](../../../../liveworkspace/docs/specs/004-index/inbox-notices.md)
"What notifies"), so nothing answered "what happened on this board since Tuesday?". **Catch Up** is a tool in the
footer's Tools, in **Collaborate** (liveworkspace's
[footer-tools-menu.md](../../../../liveworkspace/docs/specs/004-index/footer-tools-menu.md)), that summarises what
other people changed on the plan since the reader last looked. Thomas, 2026-12-18 (Work Tracker 1932): built for his
review, to decide whether to keep it.

## Domain language

| Term           | Meaning                                                                                                                            | Not                  |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------- | -------------------- |
| **catch up**   | The tool, and what it shows: the cards others changed in a range, grouped, with a summary line                                     | feed, digest, log    |
| **last visit** | When this person last closed this plan on this device, or pressed Mark All Seen                                                    | last seen, last open |
| **range**      | From the Since picker's start to now: the last visit, yesterday's start, or seven days ago                                         | window               |
| **group**      | One of the six kinds of change a card is listed under: Finished, New, Moved Back or Blocked, Now Overdue, Discussed, Other Changes | section, bucket      |

## What it reads

- **The cards' own history**, read across the plan for the range: one read, `GET /projects/:id/catch-up?since=<ms>`
  (below), answering every kept history entry since then by someone other than the reader, newest first. Nothing new is
  stored: it is the history each card already keeps ([History](items.md#history)), read plan-wide as the flow charts
  read its moves.
- **The comments** of the card threads the editor already holds ([Comments](items.md#comments)): a comment counts when
  it was written in the range by someone other than the reader, on a thread of a card the reader can see.
- **The cards** as the editor holds them: their number, title, status, due date and assignee, and the plan's boards
  for which statuses are Done and in what order the columns run.
- **The reader's own changes are left out**: their own history entries (the read drops them on the server, by the
  author's hashed id) and their own comments.
- **A Viewer** uses it as anyone: it only reads. A link confined to one tab reads only the history of cards its tab
  shows (the read filters the entries by the link's scope, as a card's own history read does), and the editor lists
  only cards it holds, so Catch Up never names a card the reader's share does not let them see.
- **Offline**: a plan kept Offline keeps no history. The tool says **Catch Up Needs a Cloud Plan** and "Catch Up reads
  the plan's history, which plans kept Offline don't keep." No badge.

## The range

- **Since**, a picker at the top: **Last Visit** (the default), **Yesterday** (from the start of yesterday, the
  reader's own midnight) and **Last 7 Days**.
- **Last visit** is kept per person per plan on this device (local storage, `liveplanner:catch-up:v1`, keyed by the
  person's hashed id and the plan's id). It is set when the plan is closed (the page hidden for good or another plan
  opened in its place) and when **Mark All Seen** is pressed, **never when the plan opens**, so the badge survives a
  reload.
- **No last visit yet** (a first visit on this device): Last Visit reads the last 7 days, the summary line saying
  "First visit on this device: the last 7 days." No badge.
- A last visit older than **30 days** reads the last 30 days (the most the read covers), the line saying "Since 30 days
  ago".
- **Mark All Seen** (a quiet button at the summary line's end, on Last Visit only, shown while there is anything to
  see) moves the last visit to now: the range empties, the badge goes, and a polite live region says "All caught up".
  The device's now may run a little ahead of the server's; a range starting after the server's now reads as empty,
  never as an error.

## The summary line

One line above the groups, in plain words, counting the range:

- "Since Tuesday: 9 cards finished, 4 new, 3 moved back, 2 now overdue, 12 comments". The start reads as a time today
  ("Since 09:14", in the reader's own clock), "Since yesterday", a weekday within the week ("Since Tuesday"), else a date ("Since 3 Dec").
  Last 7 Days reads "In the last 7 days:".
- Each part is a group's card count (Finished, New, Moved Back or Blocked as "moved back", Now Overdue), and the
  comments are every comment counted in the range. A part at 0 is left out; "1 card finished", "1 comment".
- Nothing in the range: "Nothing new since Tuesday." with the shared compact empty state under it (a check glyph,
  **All Caught Up**, "Changes others make to this plan show here.").

## The groups

Every card changed in the range is listed once, under the first group it belongs to, in this order:

1. **Finished**: moved into a Done status (a [done column](plan-board.md#done-columns)) from one that is not, and still
   in a Done status.
2. **New**: created in the range.
3. **Moved Back or Blocked**: moved to an earlier column (below), or flagged ([Flags](items.md#flags)).
4. **Now Overdue**: its due date fell in the range (after the range's start, before today) and it is not in a Done
   status, not archived and not in the Trash. Not a change anybody made, so the reader's own cards count too.
5. **Discussed**: a comment counted in the range.
6. **Other Changes**: anything else (a forward move, a field set, archived, trashed, a type changed), **collapsed**
   under its heading with its count until opened.

- **Earlier column**: a move whose new status is in an earlier phase than the old (Not Started before In Progress
  before Done, the phases the plan views read: [plan-views.md](plan-views.md#what-a-plan-view-reads)), or in the same
  phase and to the left of it on the first board that shows both.
- **A group with no card is left out.** Each group is a heading with its count ("Finished · 9"), then its rows, newest
  first.
- **A row** is one card: its number ("WI-12"), its title (one line, cut), and under them who and when: the person of the
  newest change that put it in the group ("Sam", "Automation", "2 people" when several), and how long ago ("2h ago",
  "Yesterday", "3 Dec", a date in the person's own date style as a card's dates read, "Dec 3" in the US). A short note says what happened: "Moved to Done", "In To Do",
  "Review → Doing" or "Flagged", "Due 12 Dec", "3 comments", or the change ("Set Priority", "Archived"). An Overdue row's
  who is its assignee, none when unassigned.
- **Pressing a row opens the card** (its panel, as anywhere: [plan-board.md](plan-board.md) "Open an item") and leaves
  Tools open behind it on a desktop; on a phone Tools closes first.
- A card deleted for good since is left out; a card in the Trash is listed under Other Changes (even one made, flagged
  or discussed in the range, which then counts as none of those) and opens as a trashed card does.

## The badge

- Catch Up's icon wears the shared count badge (footer-tools-menu.md "Marks on an icon") of the cards changed since
  the last visit: every card the Last Visit range lists, across the six groups. None at 0, none on a first visit,
  "99+" past 99, spoken "12 cards changed".
- Worked out once per plan open from one read since the last visit, after the plan's cards have loaded, and again after
  Mark All Seen (to 0). It puts no dot on the Tools button.

## AI summary

- **Optional.** With AI on and signed in, a **Summarise with AI** button sits above the groups while the range has
  anything in it. Pressed, it asks for two sentences on what mattered most (finishes, things moved back or overdue, the
  busiest discussions) and shows them in a quiet panel marked **Generated by AI**. Nothing is asked until it is pressed, and it is asked again only when pressed again.
- **Hidden** under No AI ([ai-keys.md](../../../../liveworkspace/docs/specs/003-accounts/ai-keys.md) "No AI") and when
  signed out (a guest included).
- **What is sent**: the range's counts and, for up to 12 cards (the first rows of each group, in group order), the
  card's id and group. The api reads those cards' numbers and titles itself, only cards the caller can read, so no
  free text from the browser reaches the model. Which AI answers is Ask's rule (the key that applies, else built-in AI
  on Ask's daily count, and with Pro on one AI credit, `AI_CREDIT_COSTS.ask`, spent once the summary is in hand):
  `POST /projects/:id/catch-up/summary`.
- A refusal shows its fixed words in the panel (Sign In, No AI, today's built-in AI used, this month's credits used,
  the AI could not answer), never the model's.

## Who

Everyone who can see the plan, Viewers and link visitors included: it only reads, and the last visit lives on the
device. A Community post's link reads no history, so it is not offered there (the read answers 403).

## Performance

- **One read per open**: the badge's read on plan open is kept (per plan and range start, for a minute), and opening
  the tool reuses it; picking another range reads once for it. The read answers at most **5,000 entries**, newest
  first; past that the oldest are left out and the summary says "Showing the newest changes."
- The grouping is one pass over the entries, then one over the threads' comments, then one over the cards for Now
  Overdue: on a plan of 2,000 cards with 5,000 entries it takes a few milliseconds (a CPU-time test holds it under
  50 ms), so opening the tool never janks the canvas.

## Accessibility

- The summary line is the tool's live status (`role="status"`): it is read when the range changes.
- Each group is a section headed by a level 3 heading; Other Changes is a disclosure button (`aria-expanded`) whose
  list follows it. Each row is one button named "WI-12 Fix sign-in, moved to Done by Sam, 2 hours ago", in the Tab
  order, opened with Enter or Space.
- The Since picker is the shared segmented toggle (arrow keys move between its options).

## Telemetry

- Opening it sends `UI` · `Opened` · `CatchUp`; Mark All Seen `Plan` · `Used` · `CatchUpSeen`; a summary asked for
  `Plan` · `Ran` · `CatchUpSummary`. Never the plan, its cards or the summary.

## Not in it

- No email digest: a scheduled summary belongs to [Automations](automations.md).
- No Revert, no per-change list: a card's own Activity tab has every entry.

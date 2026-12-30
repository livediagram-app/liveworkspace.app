# Catch Up

liveplanner can say what happened on a plan while someone was away. Each card keeps its own
[history](items.md#history) and the Inbox notifies only what is aimed at the reader (mentions, comments on their
threads, assignments: liveworkspace's [inbox-notices.md](../../../../liveworkspace/docs/specs/004-index/inbox-notices.md)
"What notifies"), so nothing answered "what happened on this board since Tuesday?". **Catch Up** is a tool in the
footer's Tools, in **Collaborate** (liveworkspace's
[footer-tools-menu.md](../../../../liveworkspace/docs/specs/004-index/footer-tools-menu.md)), that summarises what
other people changed on the plan since the reader last looked. Thomas, 2026-12-18 (Work Tracker 1932): built for his
review, to decide whether to keep it. It first opened as one long list of text; Thomas chose the design below, **Above
and Below the Line**, from three (Work Tracker 2059): a chart of the range that answers "what changed since I last
looked?" at a glance, with the cards of one day under it for whoever wants them.

## Domain language

| Term           | Meaning                                                                                                                | Not                  |
| -------------- | ---------------------------------------------------------------------------------------------------------------------- | -------------------- |
| **catch up**   | The tool, and what it shows: the cards others changed in a range, drawn by day, with a status line                     | feed, digest, log    |
| **last visit** | When this person last closed this plan on this device, or pressed Mark All Seen                                        | last seen, last open |
| **range**      | From the Since picker's start to now: the last visit, yesterday's start, or the last seven days                        | window               |
| **kind**       | One of the six things a card is listed as: Now Overdue, Moved Back or Flagged, Finished, New, Discussed, Other Changes | section, bucket      |
| **the line**   | The chart's middle: a card moving along is drawn above it, a card that needs a look below it                           | axis                 |
| **column**     | One day of the range (some hours, when the range covers under a day)                                                   | bar                  |
| **block**      | One changed card on the chart                                                                                          | chip, dot            |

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
  reader's own midnight) and **Last 7 Days** (today and the six days before it, whole, so seven columns). It fills the
  tool's width on a phone. Another range starts on its own newest day.
- **Last visit** is kept per person per plan on this device (local storage, `liveplanner:catch-up:v1`, keyed by the
  person's hashed id and the plan's id). It is set when the plan is closed (the page hidden for good or another plan
  opened in its place) and when **Mark All Seen** is pressed, **never when the plan opens**, so the badge survives a
  reload.
- **No last visit yet** (a first visit on this device): Last Visit reads the last 7 days, the status line saying
  "First visit on this device: the last 7 days". No badge.
- A last visit older than **30 days** reads the last 30 days (the most the read covers), the line saying "in the last
  30 days".
- **Mark All Seen** (in the bar at the foot, on Last Visit only, shown while there is anything to see) moves the last
  visit to now: the range empties, the badge goes, and a polite live region says "All caught up". The keyboard stays in
  the tool.
  The device's now may run a little ahead of the server's; a range starting after the server's now reads as empty,
  never as an error.

## The kinds

Every card changed in the range is one block, under the first kind it belongs to in this order. **A card's kind follows
where it stands now**, so Catch Up says what needs the reader now: a card finished since it moved back is finished, and
a flag since cleared asks for nothing.

1. **Now Overdue** (needs a look): its due date fell in the range (after the range's start, before today) and it is
   still overdue: not in a Done status, not archived and not in the Trash. Not a change anybody made, so the reader's
   own cards count too. It is on the day after its due date, the day it became overdue.
2. **Moved Back or Flagged** (needs a look): moved to an earlier column (below) and **still behind** where it was before
   that move, or flagged ([Flags](items.md#flags)) and **still flagged**, whatever else happened to it since. A card
   finished in the range and still Done is Finished instead, flagged or not.
3. **Finished** (moving along): moved into a Done status (a [done column](plan-board.md#done-columns)) from one that is
   not, and still in a Done status.
4. **New** (moving along): created in the range.
5. **Discussed**: a comment counted in the range and nothing else. It has no block: comments are counted, not drawn.
6. **Other Changes** (moving along): anything else (a forward move, a field set, archived, trashed, a type changed), a
   move back since made up and a flag since cleared (its row says the flag was removed) among them.

- **Earlier column**: a move whose new status is in an earlier phase than the old (Not Started before In Progress
  before Done, the phases the plan views read: [plan-views.md](plan-views.md#what-a-plan-view-reads)), or in the same
  phase and to the left of it on the first board that shows both.
- **A card's day** is the day of the newest change its kind comes from, in the reader's own time zone.
- A card deleted for good since is left out; a card in the Trash is an Other Change (even one made, flagged or discussed
  in the range, which then counts as none of those) and opens as a trashed card does.

## The layout

Inside Tools, whose header stays as it is, from the top: the Since picker, the status line, the key above the chart, the
chart, the key below it, the chosen day's cards, and a bar fixed at the foot. The same order in a phone's sheet. The
picker, status line and bar stay in place while the rest scrolls.

### The status line

One semibold line, the tool's live status:

- "28 cards changed since Monday". The start reads as a time today ("since 09:14", in the reader's own clock), "since
  yesterday", a weekday within the week ("since Monday"), else a date ("since 3 Dec"). Last 7 Days reads "in the last 7
  days".
- **A first visit**: "First visit on this device: the last 7 days".
- **One card**: what happened to it, "1 card finished since 09:14" ("1 card added", "moved back", "flagged", "now
  overdue", "discussed", "changed").
- **Nothing**: "Nothing new since Monday." in a soft band, and under it the shared compact empty state (a check glyph,
  **All Caught Up**, "Changes others make to this plan show here."). No keys, chart or bar.

### The keys

- **Above the chart**: Finished, New, Other. **Below it**: Moved Back, Now Overdue, Comments. Each is an icon in the
  kind's colour, a bold count and its label. The counts are cards, Comments' is comments. Only kinds that have something
  are there, and a key with none is left out.
- **Pressing one** lists that kind's cards across every day in place of the day's list, headed with the kind's name
  ("Finished 17 cards"); no day is chosen meanwhile. Pressing it again, or a day, goes back to a day. Comments lists every card
  commented on, whatever its kind.

### The chart

- **One column a day**, equal widths, 6px apart, from the range's first day to today: a soft panel with rounded
  corners, all of it one button that chooses the day. A 2px line crosses it with the day's name in a band under it
  ("Mon 16", "Tue 17", **Today**).
- **Above the line**, stacked up from it: finished cards, then new, then other. **Below it** (under the name), stacked
  down: moved back or flagged, then now overdue. With nothing below the line on any day, that part is left out.
- **A block** is 20px high with its kind's icon and the card's number ("HB-41"). With seven columns or more, or five or
  more on a phone, there is no room for the number: blocks go two to a row and show the icon alone.
- **Colours**, each with an icon of its own, so colour is never the only sign: finished green, new the brand's, other a
  pale outlined block, moved back and flagged amber, overdue red. In dark mode the lighter tints, with dark text, and
  other stays quiet: a dim outlined block.
- **A tall column is capped** at 8 rows of blocks on each side of the line (6 on a phone, so the day's cards stay in
  sight), then a "+34" block for the rest. Neither side
  is ever cut without the count.
- **The chosen day** has a brand border, a pale brand background and its name filled in brand with white text. It opens
  on the newest day with changes, a day with only comments included.
- **Under a day** (24 hours), columns are hours ("06:00", "07:00", ... **Now**). Past seven hours each covers 2, 3 or 4
  of them, named by its first, so a night's worth still fits.
- **More days than fit** (a column is never narrower than 44px): the chart scrolls sideways, opening at its chosen day.

### The day's cards

- A heading, "Today 6 cards", then a row of at least 44px a card, in the kinds' order, newest first in each. A card
  whose block is on another day but was commented on this day is listed here too, as Discussed, so every comment can be
  found on its day.
- **A row**: an icon tile for what happened (a flag for a flagged card), the title (one line, cut), a second line of its number, what happened and when
  ("HB-45 · Review → In Progress · 2h ago", "HB-48 · Due 18 Nov, 1 day late", "HB-42 · 5 comments · 30m ago"), and who:
  their avatar, or up to three overlapping, the newest first. An overdue row's is its assignee. Automation, GitHub and
  an assigned AI assistant wear their own marks.
- **Nothing moves under the pointer**: the list keeps the height of the longest one the range can show (up to 9 rows),
  so pressing a day or a key never shifts the chart, though Tools is sized by what it holds.
- **The first 8 rows** show, then **Show All** with how many there are, so 17 finished cards never open as one long
  list. A day with nothing says "Nothing changed then."
- **Pressing a row opens the card** (its panel, as anywhere: [plan-board.md](plan-board.md) "Open an item") and leaves
  Tools open behind it on a desktop; on a phone Tools closes first.
- **A single change** shows the chart, then one larger card in place of a row: a tinted band naming what happened, over
  the title and the second line.

### The bar

**Summarise with AI** (outlined, left; [AI summary](#ai-summary)) and **Mark All Seen** (right), fixed at the foot; two
equal buttons on a phone. A button that is not offered leaves its place, and with neither there is no bar.

### Loading and errors

- **Loading**: skeleton columns, as many as the range has, and rows of the same size as the real ones, the bar in place
  with its buttons off, so nothing jumps.
- **A failed read** says "Couldn't load the changes." with **Try Again**.

## The badge

- Catch Up's icon wears the shared count badge (footer-tools-menu.md "Marks on an icon") of the cards changed since
  the last visit: every card the Last Visit range lists, across the six kinds. None at 0, none on a first visit,
  "99+" past 99, spoken "12 cards changed".
- Worked out once per plan open from one read since the last visit, after the plan's cards have loaded, and again after
  Mark All Seen (to 0). It puts no dot on the Tools button.

## AI summary

- **Optional.** With AI on and signed in, a **Summarise with AI** button sits in the bar while the range has anything in it.
  Pressed, it asks for two sentences on what mattered most (finishes, things moved back or overdue, the busiest
  discussions) and shows them in a quiet panel over the bar's buttons marked **Generated by AI**, in view wherever the
  list is scrolled to. Nothing is asked until it is pressed, and it is asked again only when pressed again
  (**Summarise Again**, **Try Again** after a refusal).
- **Hidden** under No AI ([ai-keys.md](../../../../liveworkspace/docs/specs/003-accounts/ai-keys.md) "No AI") and when
  signed out (a guest included).
- **What is sent**: the range's counts and, for up to 12 cards (the first rows of each kind, in the kinds' order), the
  card's id and kind. The api reads those cards' numbers and titles itself, only cards the caller can read, so no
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
  first; past that the oldest are left out and a line under the status says "Showing the newest changes."
- The grouping is one pass over the entries, then one over the threads' comments, then one over the cards for Now
  Overdue: on a plan of 2,000 cards with 5,000 entries it takes a few milliseconds (a CPU-time test holds it under
  50 ms), so opening the tool never janks the canvas.
- Putting the changes on their days is one pass more, held by a CPU-time test at 500 changes. The chart draws at most
  17 blocks a side to a column and the list 8 rows until **Show All**, whose rows off screen are skipped by the browser,
  so hundreds of changes open as quickly as ten.

## Accessibility

- The status line is the tool's live status (`role="status"`): it is read when the range changes.
- Each column is a button named in full, "Tuesday 17 November: 6 moving along, 1 needing a look, 4 comments" ("nothing
  changed" for an empty one), `aria-pressed` while chosen; its blocks are hidden from a screen reader, which reads the
  same cards in the list. The chart is one Tab stop: Left and Right move between days and choose them, Home and End go to
  the first and last.
- A key is a pressed-state button named "17 Finished". The list is a section headed by a level 3 heading. Each row is one
  button named "WI-12 Fix sign-in, Moved to Done, by Sam, 2h ago", in the Tab order, opened with Enter or Space. Show
  All moves the keyboard to the first row it adds.
- On touch every control is at least 44px, a day's whole column included. Colour changes keep to the reduced motion
  setting, and skeletons stand still under it.
- The Since picker is the shared segmented toggle (arrow keys move between its options).

## Telemetry

- Opening it sends `UI` · `Opened` · `CatchUp`; Mark All Seen `Plan` · `Used` · `CatchUpSeen`; a summary asked for
  `Plan` · `Ran` · `CatchUpSummary`. Never the plan, its cards or the summary.

## Not in it

- No email digest: a scheduled summary belongs to [Automations](automations.md).
- No Revert, no per-change list: a card's own Activity tab has every entry.

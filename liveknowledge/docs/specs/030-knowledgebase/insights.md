# Insights

Status: **the view is built as a dashboard of topics, each with a page of its own (Work Tracker 1464,
2026-11-27); its cards were seen in a browser on 2026-11-21** (every tile and card action
pressed, light and dark, 1440 to 390 wide; a conflict only through a stubbed read, since none can be found without a
key) ([Build plan](../005-project-roadmap/build-plan.md)
step 10). What is not built is under "Not built"; the [Insights UI blueprint](blueprints/insights-ui.md) has
the detail.

The knowledgebase's third tab, beside Pages and Ask: what agents know, where they learned it and what they could not find.
Most of it needs no model: it is bookkeeping the room already has.

## Connected agents

One card per agent that has read or written this knowledgebase in the last 30 days: its name (the MCP client's, else its
API token's label, the same name a page's Created and Updated give its writes, so a CLI connection is "Claude Code" on
both and never "Agent"; "MCP", "CLI" or "API Token" only for a connection with neither), the person it acts for, how it connects, what it may do (**Reads**, **Suggests Edits**, **Writes**), pages read this week and the
three it read most. **Connect an Agent** opens the [Connect](mcp-connect.md) view: the steps for an AI app over the
MCP server, the CLI and tokens.

A new connection reads and suggests. An Editor allows one connection to write from its card's menu (**Allow
Writing**), and stops it there (**Stop Writing**); each asks first, saying what writing allows (replace a page's
writing and move pages, never on a page that is Verified or Review Due) and that it applies to this knowledgebase
only ([Knowledgebase for agents](../024-agents/knowledgebase-for-agents.md)).

An agent acts for a person or a token and can open only what they can: share roles apply to agents exactly as to
people.

**Whose agent it is** (Work Tracker 1697, owner 2026-12-11: "it doesn't tell me whose agent they are"). Each card
names the person its token acts for, as a page's Created and Updated name an agent's writes (Work Tracker 1360, 1381):
"Claude Code for Thomas", with that person's avatar (their initials in their colour) and the AI sparkle
(`AiWriterMark`). Two agents of one name from two people are two cards, each naming its own person. The room keeps
the account a token acts for on the connection's row (`agent_seen.person`, written on the same hourly note as the
rest of the row) and the overview read turns it into a name and a colour on the server: no account id reaches the
client. A row noted before the room kept the person, an agent known only by its reads, and a person with no name
show the agent's name alone, never a guess. Every role that sees Insights sees the names, a Viewer's included, as
they see Created and Updated. The reads stay counted under the agent's name alone (no reader's identity is kept,
"Reads"), so two cards of one name show the same reads. The Connected Agents tile's caption names the person of the
agent that reads most where one person's agent holds that name ("Claude Code for Thomas, 72% of reads").

## Reads

The room counts page reads by day, by reader kind (`person` or `agent`) and by agent, in its Durable Object
(`page_reads`), kept 90 days (with Pro on, the owner's AI Knowledge History, [Tiers](tiers.md)). A read is one open of a page in the editor, or one `read_page` or search result served
to an agent. No reader's identity is kept beyond the agent's name.
Opening a page in the editor, by its tree, a link or search, is counted as it opens (`GET pages/<tab>/health?opened=1`,
once a person a page a day), and Page Health's Read This Week is read again on every open, so it moves without a
reload (owner 2026-11-21).

The view's read answers the last 14 days' reads by day, people and agents apart (the sparkline and Reads This Week),
the 5 pages read most in the last 7 days with each one's reads by people and by agents (Most Read), and the pages
nobody read in the last 90 days (Not Read in 90 Days).

### Edits Over 14 Days

Work Tracker 1699 (owner 2026-12-11, asked what else Insights could show from data the room already holds: "Yes, all
of them"; Option 1 picked): reading has a chart over time, and now writing does too, on Reading's page under Reads
Over 14 Days, the same card twice so reads and edits compare at a glance.

- **What counts.** An edit is a save of a page's writing, by a person or an agent: the `saved` rows of the activity
  log ([Sidebar views](sidebar-views.md) "The activity log", `page_activity`). The log folds one writer's saves of one
  page within an hour into one row with a count, so the edits are the counts summed, never the rows. A row an agent
  wrote (its `agent` set) is the agents'; every other row is people's. A page in the Trash keeps its rows and is
  still counted; a page deleted for good takes its rows with it.
- **The card.** "Edits Over 14 Days", "Pages saved by people and written by agents, a bar a day, today at the
  right.": the 14 days' edits as a large figure ("126 edits in 14 days", "1 edit in 14 days"), by people and by
  agents apart behind the Reads' two dots, the bars drawn 40px tall in the Reads tones (people under agents, a
  hairline for a day with none), "14 days ago" and "Today" under them, then the agents' share as a chip ("38% by
  agents") and "Agents made 48 of the 126 edits." ("One page saved by a person." for a single edit by a person,
  "One page written by an agent." for one by an agent). Its words are said as the bars' label: "Edits by day over the
  last 14 days: 78 by people, 48 by agents."
- **None:** the figure 0, the hairline bars, and "**No Edits Yet.** Saving a page counts an edit, and so does an
  agent writing one."
- **Fewer than 14 days kept.** The log keeps 30 days and at most its newest 2,000 rows, so a busy knowledgebase may
  hold fewer than 14 days. When the log is full and its oldest row is inside the 14 days, the card draws only the
  days it holds, says "126 edits since 4 Dec" with "4 Dec" under the bars' left end, and in place of the agents'
  sentence: "Edits are kept 30 days, and only the latest 2,000; older days are not drawn." No day is drawn empty
  that may not have been.
- **The dashboard.** The Reading tile gains a line under its reads: a pencil, "126 edits in 14 days", the same 14
  days' small bars and "38% agents" (no share with none). With no edits: "No edits in 14 days".
- **The read.** One statement in the overview's one read over the log's `at` index: the 14 days' counts summed by UTC
  day and by people or agents (at most 28 rows), with the log's row count and oldest row beside them. No request
  more. Every role that sees Insights sees it; it names nobody.

### Top Contributors and Pages With One Writer

Work Tracker 1700 (owner 2026-12-11, Option 1 picked): who writes the knowledgebase, and which pages hang on one
person. The room keeps every writer of every page (`page_editors`: one row a page and writer, a person by their id (a guest's too) and
each agent by its name, with the person its token acts for, and when they first and last wrote it). Both cards sit on
Reading's page beside each other under Edits Over 14 Days (there is no Writing topic: Edits Over 14 Days went to
Reading), and in one column on a phone.

- **Top Contributors:** "Who wrote the most pages in the last 90 days, people and their agents apart." Up to 5
  writers by the pages they wrote in 90 days (a page whose row for them was last written in that time), most first,
  then the latest edit. A row is the writer's avatar (a person's initials in their colour; an agent's person's avatar
  with the AI sparkle at its corner), their name ("Priya Raman"; an agent "Claude Code for Priya", its name strong and
  "for Priya" quiet, the way Created and Updated name an agent; an agent whose person is not known its name alone; a
  person with no name "Former Member", never an id), "24 pages", a 6px bar of their pages against the most, a
  person's in the people tone and an agent's in the agents tone, and "Last edit 2 hours ago". A key of the two tones
  follows. Two agents of one name for two people are two rows; one agent for one person writing many pages is one.
  None: "No Writers Yet", "Whoever creates or edits a page in the next 90 days shows here, people and agents alike."
- **Pages With One Writer:** "Pages only one person has written, the longest untouched first. Agents' writes do not
  count as a second writer." Every page exactly one person has written (agents' rows left out of the count; a page
  only agents wrote is not one person's), the longest since its last edit first, up to 10: its title (cut with an
  ellipsis on a phone), the writer's avatar and name under it, "Edited 8 months ago" and a chevron; pressing a row
  opens the page. 6 show, then **Show All 10**. The writers of a page are known from when the room began keeping them,
  so a page written before then by others may show here: the card's foot says so ("Writers are kept from when this
  knowledgebase began noting them, so an older page may have had others."). None: "Every Page Has Two Writers or
  More", "A page only one person has written shows here, so someone else can learn it before they are away."
- **Deleted pages** are left out of both (a page no longer in the knowledgebase is not counted or listed).
- **Privacy.** Every role that sees Insights sees the names, a Viewer's included, as everyone who can read a page
  sees its Created and Updated. No account id reaches the client: the overview turns each into a name and a colour
  in the one profile read it already makes.
- **The read.** Two statements in the overview's one read over `page_editors` joined to the knowledgebase's pages:
  the writers grouped (at most 5 rows) and the one-writer pages (at most 10, with their total). Bounded at 500 pages.

### Not Read in 90 Days

Owner, 2026-11-21: "isn't that already in Insights tab? if not add something useful". The pages to update, merge
or delete: every page with no read, by a person or an agent, in the last 90 days (all `page_reads` keeps), or in
the days the owner's tier keeps reads where fewer (30 on Free, "Not Read in 30 Days"; tiers.md). A page
made in the last 90 days is left out: it has not had 90 days to be read. Up to 10 are listed, the one touched
longest ago first (its last edit, else when it was made; a page with neither kept is older than both and leads,
ties in tree order), each with "Last edited 5 months ago" ("Last edit not kept" with none) and opening its page;
the card's count is all of them, and "4 more not listed" follows the tenth. With none: "Every Page Was Read",
saying every page older than 90 days was opened or read by an agent in that time. It comes from the overview's one
read: the facts statement Knowledge Health already runs answers each page's last read day (`MAX(day)` on the
`page_reads_tab` index), so it costs no request and no statement more. Every role that can see Insights sees
it; it changes nothing.

### Page Insights

A page's use over time, in its right rail (and its Page Info card and sheet), for everyone who can read the page.
Owner 2026-11-22: it is one with **Read This Week**. The 30 days of bars sit under the week's two counts, with
"30 days ago" and "Today" beneath (a page in its first week says its reads so far instead). The total, the key, and
the **Cited by Ask** and **Read by Agents** figures are gone from the rail. **Answered From This Page** stays, after
On This Page. What follows is what the read carries:

- **Reads, 30 days**: a bar a day for the last 30 days, people under agents in the dashboard's two tones, scaled to
  the page's busiest day, with the total ("128 reads in 30 days") and a key ("94 people, 34 agents"). One spoken
  label says it all: "Reads by day over the last 30 days: 94 by people, 34 by agents."
- **Cited by Ask**: how many times Ask's answer to a first question cited the page in the last 30 days
  (`page_answers`, the same count AI Context's questions are). Not shown through a link confined to one page,
  which has no Ask.
- **Read by Agents**: the agents' reads in the last 30 days (each `read_page`, and each search result an agent was
  served), from the same bars.
- **Answered From This Page** moves here from AI Context: the 3 questions it answered most, as before. With none it
  is not drawn.
- **A new page** (made in the last 7 days) shows **New This Week** and one line in place of the bars (the figures
  follow only once one is above zero): "Reads show here as people and agents open it." with no reads, else its reads so far ("3 reads so far: 2
  by people, 1 by an agent"). Never 30 days of bars mostly from before it was made: opening a page counts a read, so
  its maker would otherwise see one bar and 29 empty days. An older page with no reads in 30 days shows the empty
  bars (hairlines) and "No reads in 30 days".
- **The read.** Page Health's one read answers it (`insights`): the 30 days' reads by day and reader kind (a range
  of `page_reads_tab`, at most 60 rows), which also gives Read This Week, and the citations as a window total on
  the questions statement AI Context already runs. No request and no statement more than before.
- Kept Offline, there is no room: the section is not drawn.

| Action                                               | Editor | Participant | Viewer |
| ---------------------------------------------------- | ------ | ----------- | ------ |
| See Page Insights                                    | yes    | yes         | yes    |
| See Not Read in 90                                   | yes    | yes         | yes    |
| See Edits Over 14 Days, Top Contributors, One Writer | yes    | yes         | yes    |

## Questions nobody could answer

- A question is logged (`questions`) when Ask says the knowledgebase does not cover it, or when an agent calls
  `report_gap`. A search that finds nothing logs none, an agent's (MCP `search_knowledge_pages`, CLI `search`) or a
  person's (Work Tracker 1884): an agent searches by keyword, often several tries for one need, so its misses filled
  the list with keywords ("browser QA testing mobile ego") that other pages already answered; an agent that finds a
  real gap says so with `report_gap`. A person's Ask that finds nothing is logged as before. Like questions are grouped (same words after stemming); the row shows
  the question and how many times it was asked, by people and by each named agent ("Asked 4 times by people and
  Coding Agent"). The count is of asks, not of distinct people: no asker's identity is kept.
- **Draft a Page** starts a page titled from the question, drafted from the nearest passages (on the team's key, or
  built-in AI without one: [Built-in AI](search-and-ask.md#built-in-ai)), marked "Draft, Not Verified" in its first
  line, then the question as a heading, then the draft. While it drafts, the button shows a spinner and reads
  **Drafting…** (the call takes seconds). Once the page is made the question has a page, so its row leaves the list.
- **No draft, no page** (Work Tracker 1884): when no AI writes a draft, Draft a Page makes no page (such a page held
  the mark and the heading alone, and was left empty). A warning toast says why, "No draft for “<question>”." and
  one of: "AI is turned off for your account." (No AI), "AI does not write in a knowledgebase kept in this browser."
  (Offline), "Sign in to have AI write a draft." (signed out), "No AI is set up here to write one." (no key and no
  built-in AI on the server), "The draft could not be written. <the refusal's words>" (the call failed or was
  refused), or "The pages hold nothing to draft it from." (the answer is empty, or cites no page and names what the
  pages lack). It offers **Write Page**: a page titled from the question and nothing else, opened with the caret in its
  title, for the person to write; that page settles the question as a drafted one does.
  **Dismiss** removes the row. A question also leaves the list once it is answered (owner 2026-11-21): when Ask later
  answers it in full from pages (a first question, citing pages, with no gap, and not cut off at the model's limit), and when a writer presses **Accept
  Answer** on a chat, which settles the chat's question and every gap its answers named.
- **Likely answered elsewhere** (Work Tracker 1364, [Sources](search-and-ask.md#sources)): when Ask records a gap for
  a signed-in person, the room asks the index for an item of the team's that the asker can open, is not one of the
  knowledgebase's sources, and whose title holds the gap's words
  ([knowledge-sources.md](../../../../liveworkspace/docs/specs/004-index/knowledge-sources.md) `knowledge-likely`).
  The first one found is kept with the question (`question_likely`, one row a question, its app, item and name). The
  row then shows a quiet note under the question, the item's app logo and "Likely answered in Payments Architecture,
  which isn't connected", with **Connect** for an Editor: it connects the item to the knowledgebase as Connect File
  does (at View, one way), which adds it to Connected Items, reads it and clears the note. A Participant or a
  Viewer sees the note without Connect. The note is shown only to a reader who can open the item themselves: each
  Insights read asks the index once (`knowledge-reach`, for the noted items) and leaves out the rest, so it never
  names an item to someone who could not open it. A connect that
  fails (the person cannot share the item, or the index is away) says so in a toast and the note stays.

## Pages that disagree

- When a page is verified or its writing is saved (at most once per page per 10 minutes), the
  room looks up passages on other pages that match its passages and asks the model whether any pair states opposite
  facts, on the team's key or, without one, on built-in AI. A found pair is a **conflict**: the question it answers, both passages, and each page's verified state.
- Resolving: **<Page> Is Right** opens the other page with the passage selected and a margin note
  quoting the right one; **Ask Both Owners** emails them; **Not a Conflict** dismisses the pair for good.
- **Ask Both Owners** sends each owner of the two pages one email, **Two Pages Disagree**: the question, both
  pages by name with a link each, each passage as a plain text excerpt of at most 280 characters, and a link to
  this view's Needs Attention at its Disagreements (`?view=insights&topic=attention&show=conflicts`). At most once a conflict (one person who owns both pages gets one email). It is a
  [Knowledgebase Reviews](verification.md#reminders) email: the same setting, the same check that the owner can
  still open the knowledgebase, the same 50 a day. The answer says what happened: sent to how many owners, already
  asked and when, nobody owns either page, the owners cannot be reached, the day's emails are spent, or this
  server sends no email.
- **The likely right one** (owner 2026-11-21): each side carries its page's Health Score, and when one side's score
  is higher by 10 or more, its row says "<Page> is more likely right (health 86 against 41)" and leads with that
  side's **Is Right**. Closer than 10, it suggests neither. It is a suggestion: both buttons stay.
- A conflict closes by itself when either passage changes. Bounds: 50 checks a knowledgebase a day on a key, 20 on built-in AI;
  at most 5 candidate passages a check. Only a deployment with no built-in AI and a knowledgebase with no key has no
  check, and the section says so.

## Edits suggested by agents

An agent with the Suggests Edits scope never changes a page directly: its edit arrives as a changeset
([Agent changesets](../024-agents/agent-changesets.md)) with its reason. The card shows the page, the agent, the
change as removed and added lines, and **Accept**, **Open the Page**, **Dismiss**. Accepting applies it as one undo
step in the acceptor's name and does not verify the page; a page that was Verified stays Verified (its writing
changed, so it reads Changed since verified). An appended suggestion that is only table rows (no header) joins the
page's last table under its last row, never a paragraph of pipes (owner 2026-11-22). A suggestion that removes a passage (an
empty `new_text`, Work Tracker 1680) shows only struck-through lines, under "Removed from the Page"; accepting it removes
exactly that passage, and one that would leave the page with no writing is refused.

### On the page

Built by Work Tracker 1362 to the approved mockup (owner, 2026-11-22): a suggestion is seen where it applies, not only
on Insights. Everything a suggestion draws on a page is in the Insights violet (violet-700 on violet-50, and
violet-300 on violet-500/15 in the dark theme), the colour Insights' own count wears, so it never reads as a
page's trust (green and amber) or a comment.

- **The page tree:** a page with suggestions waiting has an 8 px violet dot at the end of its row, before its trust
  mark, with a tooltip and a spoken label ("1 Suggested Edit", "3 Suggested Edits"). None at 0.
- **The meta row:** a **1 Suggested Edit** / **3 Suggested Edits** pill right after the verified badge, a pencil before
  its words and a pointer cursor, with no tooltip (the meta row's labelled buttons have none, owner 2026-11-23). Pressing it opens the
  first suggestion's popover (below) on its marked passage, or the rail's section when no passage is marked. None at 0.
- **The passage it replaces** is washed violet (the blocks it covers, a pale violet ground with a dashed violet
  underline), with a **margin marker**: a 28 px violet disc with a pencil, in the left margin at the passage's first
  line, labelled "Open the Suggested Edit"; on a phone, whose margin is 20 px, a 20 px disc that fills the margin
  rather than hang off the screen's edge (round 12 sweep). An appended suggestion (no passage, Markdown added at the end) marks the
  page's end instead: its marker sits by the writing's last block, which is not washed. The marker opens the
  **popover**, anchored to it: who suggested it ("Suggested by Claude") and when ("4 minutes ago"), the reason
  ("Why: ..."), the lines taken out (rose, struck, a minus) and put in (blue, a plus), **Accept**, **Show in Page**,
  **Dismiss**, and, on a page that is Verified now, **Stays Verified** at its right. A Close button and Escape close it.
  Several suggestions on one page each have their own wash and marker; two on the same passage share the first one's
  marker, which opens the newest.
- **Show in Page:** the change drawn in the writing itself: the passage's text struck through on a rose ground, and
  the text that arrives underlined on a blue ground right after it, under a violet bar across the top of the page:
  "**Reviewing Claude's suggestion.** Struck text goes, underlined text arrives. Nothing changes until you accept."
  with **Accept**, **Dismiss** and **Done**. Done (and Escape) return to reading with the page as it was; nothing is
  stored. Accept or Dismiss end the review too. Only one suggestion is shown in the page at a time.
- **The right rail:** a **Suggested Edits** section between Page Health and AI Context, its heading in violet with a
  count chip: a row per suggestion (the reason's first line, then "Claude, 4 min ago · 1 removed, 2 added"), pressing
  which opens its popover on the passage (or, with no passage marked, a popover of its own anchored to the row), and a
  **Review All** link that opens Insights filtered to Suggested Edits. Not drawn at 0.
- **A passage no longer found** (the page changed after the suggestion was made, so `before` is not in the page once,
  as it now reads) is never marked: no wash, no marker, nothing struck. The suggestion shows in the rail and its
  popover alone, which say "The page has changed since" in place of Show in Page; Accept is still offered and the api
  answers whether it still fits (409 `suggestion_stale`, said in words). A refused Accept (Work Tracker 2022) is said
  on the card itself, where the press was, and not in a toast alone: "The page has changed since this was suggested,
  so it no longer fits. Change the page by hand, or dismiss it." (Insights' row keeps "Open the page to make the
  change by hand", since there the page is not open) in place of the card's verbs but
  Dismiss, since the page is already open. The page is never marked in the wrong place:
  a passage is marked only where it reads, once, as the suggestion has it, its words matched with Markdown marks
  (`**`, `_`, backticks, a heading's `#`, a list's marker, a link's address) set aside.
- **A phone or narrow window:** the popover is a bottom sheet with the same content, its buttons 44 px tall; the
  review bar wraps under its words.
- **Reading once.** A page's suggestions ride its Page Health read, which a page already makes each time it opens
  ([Verification](verification.md) "Page Health"): no read of their own, and never polled. The same read carries the
  pending count of every page the reader may see, for the tree's dots. When a suggestion is made, accepted or
  dismissed the room tells its open editors (`suggestions-changed`, the pages' ids only), and each reads its open
  page's health again once: a new suggestion shows and a decided one goes without a reload. Word that lands while
  that read is still out reads once more after it, so two suggestions made a moment apart both show (round 12 sweep). Accepting changes the
  writing as any save does, which every open editor sees at once.
- **The address:** `#t=<page>&suggestion=<id>` opens the page with that suggestion's popover open (the Inbox's Open,
  below); a suggestion no longer waiting opens the page alone.

### In the owner's Inbox

The owner is told (owner's decision for 1362, 2026-11-22, may be overturned): each pending suggestion is a row in the
Inbox of the person it waits on, the page's **owner**, or for a page with no owner the knowledgebase's owner
([one-explorer-contracts.md "Inbox"](../../../liveworkspace/docs/specs/004-index/one-explorer-contracts.md#inbox)). The
row reads the agent ("Claude"), **Suggested an edit** and the page, and is counted in the Inbox's badge. Its pane
quotes the reason, shows the change, and offers **Accept** and **Dismiss** through this app's suggestion routes and
**Open in liveknowledge** at the page with the popover open. The knowledgebase's room pushes it with the page's comment
threads and actions (its outbox's tab key, written by triggers on `suggestions` in the write's own transaction), so
the row leaves the Inbox on the push after the suggestion is accepted or dismissed, or its page is deleted. Each
suggestion's texts are cut to 2,000 characters for the Inbox (never through an emoji); the whole suggestion stays here.

## Always in Context

Pages every agent is handed before it starts: `Tab.knowledge.context: true`, set from the row menu ("Always in Context")
or here. The list shows each page's size in tokens (characters / 4, rounded up to 10) against a budget of 8,000
(`CONTEXT_BUDGET_TOKENS`); a page that would pass the budget cannot be added, and says so.

- **A person's to set** (security review, 2026-11-21): an agent's token, even one allowed to write, cannot put a page
  in or out of Always in Context, nor change its owner (`403 needs_a_person`): what is in context is handed to every
  agent.

## AI Context on a page

Owner, 2026-11-21: "The designs had a section for AI Context, why do we not have that so far?" The approved page
mockup's right rail had, under Page Health, the questions answered from the page and a way to ask about it. A page's
right rail (and its Page Info card) holds an **AI Context** section, after Page Health and before the rail's foot:
what agents and Ask make of this one page. It looks as the rest of the rail does ([Verification](verification.md)
"How the rail looks"): a small-capitals heading, no card, no borders, quiet.

- **Always in Context**: whether every agent is handed this page first, with its size ("About 1,200 tokens", the
  budget's count). An Editor has a switch, the same change as the tree row menu's **Always in Context**: a page that
  would pass the budget is not added and the refusal says so in the route's words. Anyone else reads "Handed to
  Every Agent First" or "Not Handed to Agents First".
- **Answered From This Page** (now in [Page Insights](#page-insights), beside how often Ask cited the page): the
  questions whose Ask answer cited this page, up to 3, most asked first, over the last 30 days, each quoted with
  "Asked 6 times" ("Asked once" for one). With none it is not shown (owner, 2026-11-21: "if no questions or read by
  agents, don't show it").
- **Read by Agents** (a pointer popover from Read This Week's "N by Agents", owner 2026-11-22; no longer in AI
  Context): the agents that read this page in the last 7 days, the 3 that read it most, each with its
  reads. With none it is not shown.
- No Ask About This Page (owner, 2026-11-21: "we already have Ask in the footer").
- **What is kept.** When Ask answers a first question (not a follow-up) and cites pages, the room counts it once
  for each page cited, under the question's key (the words that carry meaning, stemmed: the same grouping as
  questions nobody could answer), by day: `page_answers`, a row a page, key and day, holding the asker's words (at
  most 280 characters) and the count. No asker's identity is kept. It is one statement an answer, in the
  transaction that logs its gaps. The daily upkeep drops days older than 30 and keeps at most 5,000 rows, the
  newest; a deleted page takes its rows with it.
- **The read.** Page Health's read answers the questions and the agents with the rest, so opening a page costs no
  more requests. Every role that can read the page reads them.
- **A knowledgebase kept Offline** has no room, no Ask and no agents: the section is not drawn and nothing is kept.

| Action                        | Editor | Participant | Viewer |
| ----------------------------- | ------ | ----------- | ------ |
| See AI Context                | yes    | yes         | yes    |
| Set Always in Context from it | yes    | yes         | no     |

## Knowledge Health

Leads with the knowledgebase's **average Health Score** ([Verification](verification.md#health-score); Work Tracker
1694, owner 2026-12-11: "instead of focusing on verified pages, it should focus on the average health"): a ring that
fills to the average out of 100 in its word's colour (Healthy brand green, Fair amber, Needs Work rose, the colours a
page's own Health Score wears), the figure inside it, the word beside it ("Fair") and "average health across 24
pages". Pages verified is the secondary figure under it: "66% of pages verified", then the counts of Verified, Review
Due and Never Verified pages as one stacked bar with a legend. Then the pages with low health, and **Remind the
Owners** (one email each, at most once a week per knowledgebase). The counts are worked out under the knowledgebase's
one Review Period ([Verification](verification.md) "The Review Period") when the view is read. Under Never
verification is off ([Verification](verification.md#under-a-review-period-of-never)): the average still leads, and
there is no verified line, no bar or legend and no Remind the Owners. The average is a whole number from every page's
own Health Score, the same function each page's Page Health runs, so the figures agree. With no pages there is no
ring and no figure: "No Pages Yet", never 0 or a blank.

**Pages With Low Health** (owner 2026-11-21: "Knowledge health should show up to 5 pages with low health"): the 5
lowest-scoring pages whose score is under the Healthy line (75), lowest first, a tie the most read this week first,
then tree order. Each row is the page's title, its score and word ("38 Needs Work", the word's colour and never
colour alone) and its main reason ("Never verified", "Review due 40 days ago", "2 broken links"); pressing it opens
the page. With none: "Every Page Is Healthy", saying every page scores 75 or more. The average is of every page, a
whole number, "No pages yet" with none. Both come from the overview's one read (`GET knowledge`, still one
request): the api scores every page with the same function from one statement over the room's tables, no read a
page.

**Pages With the Best Health** (Work Tracker 1705, owner 2026-12-11: "it'd also be quite good to see ones that have got
the highest health"): a card of its own beside Knowledge Health on Page Health's page. The highest-scoring pages,
highest first, a tie the one verified or edited most recently first, then tree order. Each row is the page's title, its
score and word chip, and its owner's name ("No owner" with none); pressing it opens the page. A page listed under
Pages With Low Health is left out, so in a small knowledgebase no page is in both lists. 5 rows show, then **Show
All** opens the rest of the 20 the read carries. With no pages: "No Pages Yet"; with every page already among the low
ones: "No Healthy Pages Yet", saying a page scoring 75 or more shows here. The same one statement scores them; the
owners' names come from the one profile read the overview makes for every name it carries. Every role that sees
Insights sees it; it changes nothing.

**Remind the Owners** sends each owner one email, **Pages to Review**, listing their pages that are Review Due or
Never Verified (each named with its state and linked; the first 100, the rest counted). It is a
[Knowledgebase Reviews](verification.md#reminders) email. A week runs from the last reminder that reached someone:
a press that sent nothing does not spend it. The answer says what happened, as Ask Both Owners does, and also that
every page is verified when there is nothing to remind anyone of.

## The view, as built

Owner, 2026-11-21: "Can you improve the UX of that page, its just a long page with stacked items, could be more of a
dashboard". Owner, 2026-11-26 (Work Tracker 1464): it still showed so much at once that it was hard to act on, so
the view is a **dashboard of topics**, a summary tile each, and each topic opens a **focused page** of its own for
working through it.

- One read of `GET .../knowledge` each time the view opens and one after each action taken in it. Nothing is polled.
  Every figure below comes from that one read; moving between the dashboard and a topic's page reads nothing more.
- **Header:** on the dashboard "Insights" and its one line; on a topic's page the topic's name ("Connected Agents") and the
  topic's line, with the way back to Insights before it ([A topic's page](#a-topics-page)). **Connect an Agent**
  and **AI Settings** stand at its right on both. Connect an Agent is every signed-in role's, a Viewer's too (their
  agent reads, [Connect](mcp-connect.md) "Share roles"), and is not drawn where no agent can connect: signed out, or
  a knowledgebase kept Offline. On Connected Agents' own row it stays beside the heading, as its icon alone on a
  phone (its name in its label and tooltip).

### The topics

Every card the view has belongs to one of four topics, and is on its topic's page whole, with all its rows and
actions: nothing that was on Insights is left out.

| Topic            | Address            | Its page                                                                                                                                |
| ---------------- | ------------------ | --------------------------------------------------------------------------------------------------------------------------------------- |
| Needs Attention  | `&topic=attention` | the Open Questions, Pages That Disagree and Suggested Edits tiles; a container a kind (Work Tracker 1703)                               |
| Page Health      | `&topic=health`    | Knowledge Health (Pages With Low Health, Remind the Owners); Pages With the Best Health; Not Read in 90 Days                            |
| Reading          | `&topic=reads`     | Reads Over 14 Days; Edits Over 14 Days; Top Contributors; Pages With One Writer; Most Read; Most Liked; Most Followed; Required Reading |
| Connected Agents | `&topic=agents`    | Agents; Always in Context; What an Agent Sees                                                                                           |

The fourth topic is **Connected Agents** (Work Tracker 1698, owner 2026-12-11: "rename agents to connected agents in
the dashboard and on the page"): its tile's heading, its page's title in the header and the page's region name all say
it. Its address stays `&topic=agents`, so every link made before still opens it. Its first card, which was "Connected
Agents", is **Agents** under that title, so the page does not say the same words twice.

### The dashboard

The view's first page (`?view=insights`, no topic): a tile a topic, in the table's order, two across from a laptop's
width (1024px) and one column below it. A tile is the way into its topic: pressing anywhere on it opens the topic's
page (its heading is its one button, stretched over the tile: a pointer, a border that darkens on hover, a focus
ring round the whole tile, and a chevron at its top right that nudges on hover). Each tile says where to look, from
the one read:

- **Needs Attention:** how many things wait for someone ("6 waiting"), an amber mark while any do, and five counts,
  **Questions**, **Disagreements**, **Suggested Edits**, **Comments** (open comment threads) and **Approvals** (pages
  waiting for approval), each a button of its own that opens the page at that filter (three across on a phone, five
  from a tablet's width). Under them the first three things waiting, most urgent first as the card orders them, one line each with
  its kind's icon (a conflict's question, a suggestion's page and reason, a question's words), then "3 more" past
  them. With none: "Nothing Needs Attention" and a line saying what lands here.
- **Page Health:** the average Health Score as its figure, with its word ("71 Fair") and "average health across 3
  pages", and its picture a gauge of 0 to 100 filled to the average in the word's colour, with marks at Fair (45) and
  Healthy (75). Pages verified is the secondary line under it ("66% of pages verified: 2 verified, 1 never"); under a
  Review Period of Never that line is not drawn. Then up to 3 of the lowest-health pages, each with its score chip,
  and how many pages were not read in 90 days. An amber mark while a page is Review Due. With no pages: "None" and
  "No pages yet", and the gauge's bare track.
- **Reading:** reads this week as its figure, by people and by agents apart, and the 14-day sparkline; then the
  edits line ([Edits Over 14 Days](#edits-over-14-days)); then the 3 pages read most this week, each with its reads,
  and how many pages are asked to be read when any are.
- **Connected Agents:** how many agents connected in 30 days as its figure, how many may write (an Editor's full connection,
  while AI Editing is not Suggest Edits Only) and how many only read (a read-only token, or an agent known only by
  its reads): "2 may write, 1 read only", "all read only", and "all read and suggest" only when every agent
  suggests; and the bar of who reads
  most; then Always in Context's budget ("4,410 of 8,000 tokens in context").

### A topic's page

- **The header names the page** (owner 2026-11-30, Work Tracker 1543: "the header changes to Agents with a back
  button to Insights ... not a breadcrumb in the page"): the topic's name is the header's title and its line the
  topic's one line, so the place is said once, where every view says it. The page itself has no breadcrumb: it
  starts at its first card.
- **The way back** is the header's back chevron, the shared back control ([Back bar](../../../liveworkspace/docs/specs/004-interface-design/back-bar.md)
  "The header chevron": the BackBar's well and arrow, a 44 px press area, the brand on hover, a focus ring), in the
  place the view's own chevron stands on the dashboard. It is named and its hover card says **Back to Insights**
  ("Returns to the dashboard, where you left it."). It returns to the dashboard as the browser's Back does when the
  topic was opened from it, at the scroll the person left it at; a topic reached by its address (a link, a reload)
  has no dashboard behind it, and the chevron still goes to Insights, in that entry's place. On the dashboard the
  chevron is the view's own way back, to the view before Insights. While the overview is being read, a topic's page
  already has its header.
- **On a phone** the header keeps one row: a long topic name cuts with an ellipsis before the header's buttons.
- **The address** names the topic (`?view=insights&topic=health`), so a topic can be linked to and survives a
  reload. Needs Attention's kind is in it too (`&show=questions`, `conflicts`, `suggestions`, `comments` or
  `approvals`; none starts at the top), so Review All on a page's Suggested Edits, a Health Score's Show Conflicts,
  the dashboard tile's five counts and the **Two Pages Disagree** email open the page scrolled to that kind's
  container, focused. Going to a container replaces the address, so it adds no history entry and Back still returns
  to the dashboard. An unknown topic or
  filter reads as the dashboard, or as All. Moving to another view drops the topic, so the footer's Insights tab
  always opens the dashboard, and pressed on a topic's page it goes back to the dashboard too. Connect's way to the
  agents opens Connected Agents.
- **Opening a topic** from the dashboard is a new history entry, so the browser's Back returns to the dashboard.
  A topic's page opens at its top with the focus on its region, so a screen reader says where they are. Back on the
  dashboard, the scroll is where the person left it and the focus is on the tile of the topic they came from.
- **Needs Attention's page** (Work Tracker 1703, owner 2026-12-11: "I want them to actually be separate boxes,
  containers on this page because it's very difficult to tell between them sometimes"; Option 1 picked): the three
  figure tiles, then a container a kind, each a card of its own at full width, in urgency order: **Pages That
  Disagree**, **Waiting for Approval**, **Suggested Edits**, **Open Comments**, **Open Questions**. Each has its glyph,
  its heading, its count beside it and its line, then its first 3 rows and **Show All N**, a left-aligned link in the
  brand green with a chevron, which opens the rest in place (**Show Fewer** folds them). A suggested edit's row names
  the agent beside its page ("from Claude Code") and how long it has waited on a chip ("Since today", "Waiting 9
  days", amber from a week as on the tile); a conflict's row says when it was found beside its question ("Found 9
  days ago"). A kind with nothing waiting folds to one line in its place, its glyph, its
  heading, "None" with a tick, and what lands there; the order never changes, so nothing moves when a kind empties.
  There is no switch: the containers are the filter. Pressing a figure tile goes to its container and focuses it; a
  tile is never shown pressed. On a phone the three tiles give way to a strip of the five counts, three across
  ("Disagree", "Approvals", "Edits", "Comments", "Questions", an amber mark on Disagree and Approvals while any
  wait), each going to its container.
- **Reads Over 14 Days** heads Reading's page: reads this week as a large figure, by people and by agents apart,
  and the 14 days' sparkline drawn 40px tall. **Edits Over 14 Days** follows it, then Top Contributors and Pages With
  One Writer side by side, then the other cards.
- The other cards of a page sit in two equal columns from a laptop's width, each its own stack, in the table's
  order (the first on the left), and in one column below it.

### The figure tiles

Needs Attention's page has three, each a button named by its words and its figure, three across from a tablet's
width (a phone has the five-count strip in their place, [A topic's page](#a-topics-page)). Work Tracker 1704 (owner
2026-12-11: "the open questions visualization is really naff"; Option 1, named rows, picked): each tile names what
matters in three rows of the same grammar, a name, a bar and a figure, so the eye learns one way to read all three.
A tile is 214px tall at least.

| Tile                | Figure and line                                | Its three rows                                                   | Pressed                     |
| ------------------- | ---------------------------------------------- | ---------------------------------------------------------------- | --------------------------- |
| Open Questions      | open questions; "Asked 31 times, 15 by agents" | the 3 most asked, each its asks, the bar people and agents apart | goes to Open Questions      |
| Pages That Disagree | open conflicts; "Oldest open 9 days"           | the 3 oldest pairs, "Refund Policy ≠ Expense Rules", days open   | goes to Pages That Disagree |
| Suggested Edits     | agents' edits waiting; "Oldest waits 9 days"   | Today, This week, A week or more, how many have waited that long | goes to Suggested Edits     |

A tile whose figure asks for someone carries a small amber mark. Every read count names reads, never readers: no reader's identity is kept, so one person opening nine pages
is 9 reads by people, never "9 people" (owner 2026-11-22). The sparkline is the last 14 days' reads, a bar a day,
people and agents stacked in two tones, its words said as its description ("Reads by day over the last 14 days: 60
by people, 24 by agents.").

**Every tile draws a picture** (owner 2026-11-22: "the other 5 need to be more amazing, visualisations that are
useful to look at and help me understand"), from the same overview read, its words said as part of the tile's
description: the figure tiles in a 28px strip at their foot, and the dashboard's Page Health, Reading and Agents
tiles the Verified bar, the sparkline and the agents' bar.

- **Connected Agents** (the Agents tile): which agents lean on the knowledgebase. A bar split by each agent's share of this week's
  agent reads (the 4 who read most, the rest as one "others" piece), in four tones of the brand, with its caption
  naming the agent who reads most and its share ("Claude Code, 72% of reads"). With no agent reads this week, a
  hairline and "No reads this week"; with no agents, "Connect one to start".
- **The rows** (the three figure tiles, Work Tracker 1704): under a hairline, three rows of a name (cut with an
  ellipsis, never wrapped), a 6px bar on the quiet track and a figure in tabular digits with thousands commas, then a
  foot line in small type. Every tile says the same things the same way, so the tones mean one thing each: the Reads
  tones are people and agents, and amber is "a week or more" (never the only cue: the words say it).
- **Open Questions:** which gaps matter most, by name. The 3 most asked (a tie the latest asked first), each with its
  asks, the bar its asks against the most asked, people then agents in the Reads tones. The foot: "+3 more" past
  them and the People and Agents key. The line says the asks and how many were agents' ("Asked 31 times, 15 by
  agents"). Said: "Most asked: Who approves a refund over £500?, 9 asks; How many holiday days carry over?, 7; What is
  the API rate limit?, 6; and 3 more."
- **Pages That Disagree:** which pairs, and how long they have been open. The 3 oldest open conflicts, each "Refund
  Policy ≠ Expense Rules" (the mark amber), the bar its days open against two weeks (full past them), grey and amber
  from 7 days, and "9 days" ("Today", "1 day"), amber and strong from a week. The foot: "+2 more" and "Bar: days
  open, amber from a week". The line: "Oldest open 9 days" ("Found 2 days ago" for one, "Oldest found today"). Said:
  "Open longest: Refund Policy and Expense Rules, 9 days; ...".
- **Suggested Edits:** how many wait and how long. Three rows, **Today**, **This week** (1 to 6 days) and **A week
  or more**, each with how many edits have waited that long and a bar against the largest: light grey, darker grey,
  then amber (its figure amber and strong while above 0). The foot: "Edits by how long they have waited". The line:
  "Oldest waits 9 days" ("Waiting 3 days" for one, "since today"). Said: "Waiting today: 2; this week: 3; a week or
  more: 1."
- **None:** each tile keeps its height; its figure 0 and line ("Every question answered", "None found", "None
  waiting"), and at its foot a tick and what lands there: "Every question answered. Ask logs one when no page
  answers it.", "None found. Pages are compared when one is verified or saved.", "None waiting. An agent that may
  suggest edits sends them here."
- **Loading:** the tiles' shape in placeholders, 214px each, before the read lands.
- **Average Health** (the Page Health tile, Work Tracker 1694): how far the pages can be relied on. A track of 0 to
  100 filled to the average in its word's colour, with two small marks at 45 (Fair) and 75 (Healthy); its words
  ("Average health 71 of 100, Fair") are said as the tile's description. No pages: the bare track. The verified
  share and its parts are the line under it, in words.

### The cards

- **Needs Attention's containers** (Work Tracker 1703): the work waiting for someone, a card a kind, most urgent
  first: **Pages That Disagree** ("Pairs of pages that state opposite facts. Settle them first: a wrong answer is
  being given now.", newest found first), **Waiting for Approval** ("Pages sent for approval, the longest waiting
  first."), **Suggested Edits** ("Edits agents suggested, waiting to be accepted or dismissed.", newest first), **Open
  Comments** ("Comment threads nobody has resolved, the oldest first.") and **Open Questions** ("Questions no page
  could answer, the most asked first."). Each keeps every row and action it had in the one list (below), 3 rows
  before **Show All N**. The key note and the conflict check's cost sit in Pages That Disagree.
- **Knowledge Health:** the average Health Score in its ring with its word, "average health across 24 pages", then
  "66% of pages verified", the stacked bar and its legend, **Pages With Low Health** (at most 5 rows, under the
  legend), and **Remind the Owners**.
- **Pages With the Best Health:** beside Knowledge Health, as [Knowledge Health](#knowledge-health) says: a row a page,
  its title, its owner and its score chip, opening the page; 5 before **Show All**.
- **Agents** (the Connected Agents page's first card): compact cards, two across, at most 4 before **Show All**;
  **Connect an Agent** at the card's top right.
- **Always in Context:** the budget meter, each page with its size and a remove button, at most 5 before **Show All**,
  and **Add a Page**.
- **Most Read:** the 5 pages read most in the last 7 days, each with a bar of its reads, people and agents in the
  same two tones as the sparkline, and its figures. A row opens its page. A deleted page is left out.
- **Most Liked** (Work Tracker 1702): beside Most Read, the 5 pages with the most emoji reactions made in the last 30
  days, most first (a tie the one reacted to most recently first), each with its count and its most used emoji with
  that emoji's count ("👍 4"). A row opens its page; a deleted page is left out. With none: "No Reactions Yet",
  saying a reaction at a page's foot counts here.
- **Most Followed** (Work Tracker 1702): the 5 pages the most people follow, most first (a tie the one followed most
  recently first). A person following the page alone and one following it with its subpages (the page's two follow
  scopes) each count once on the page they follow. A row opens its page; a deleted page is left out. With none: "No
  Followers Yet", saying Follow on a page counts here.
- **Not Read in 90 Days:** beside Knowledge Health, as [Not Read in 90 Days](#not-read-in-90-days) says: a row a
  page, its title and when it was last edited, a chevron, opening the page.
- **Required Reading** ([Required Reading](required-reading.md)): each page asked to be read, least read first, with
  how many have.
- **What an Agent Sees:** the sample card, under Always in Context.
- Each column is its own stack, so a card's height in one never moves a card in the other, and the first card heads
  its column on a whole pixel (CSS columns put it half a pixel off, and its glyph with it). Nothing scrolls sideways
  at any width.
- **Empty states** teach how each card fills:
  - Needs Attention's containers, each folded to one line with "None": Pages That Disagree "Pages are compared when
    one is verified or saved. A pair that states opposite facts shows here to settle."; Waiting for Approval "A page
    sent for approval shows here until it is decided."; Suggested Edits "An agent allowed to suggest edits sends its
    change here with its reason, to accept or dismiss."; Open Comments "A comment thread at a page's foot shows here
    until it is resolved."; Open Questions "One is logged when Ask finds no page that answers, or an agent reports a
    gap."
  - Agents: "No Agents Yet" with **Connect an Agent**.
  - Most Read: "No Reads Yet": opening a page counts a read, as does an agent's `read_page` or search result.
  - Knowledge Health: "No Pages Yet". Always in Context: "No Pages in Context Yet" (an Editor's line says how to add
    one; anyone else's who can).
- **The AI key** is never a blocker on the dashboard: built-in AI checks for conflicts when there is no key
  (owner, 2026-11-21). Only where no AI can check (no key, and no built-in AI on this server) does the Pages That
  Disagree container carry one small note, with **Open AI Settings** for an Editor; the tiles and the empty states
  say nothing of a key.
- **Connect an Agent** opens the [Connect](mcp-connect.md) view (owner 2026-11-21), which replaced the dialog it
  opened: the steps for each AI app, what a connection may do and that AI Editing decides how far it writes, the
  command line and **Open API Tokens**.
- **An agent's card:** an icon, the name and the person it acts for ("Claude Code for Thomas", their avatar and the AI
  sparkle; the name alone where the room has no person for it), how it connects and when it was last seen (what the room noted of its
  token), a "Connected" dot, what it may do here as chips, pages read this week and the three it read most, each
  opening its page. The chips are its person's role read through the knowledgebase's [AI Editing](ai-editing.md),
  the one control (owner 2026-11-30, Work Tracker 1542): **Reads**; **Suggests Edits** for an Editor's or a
  Participant's full connection; and for an Editor's, **Edits Unverified Pages** or **Edits Any Page** under those
  levels (none under Suggest Edits Only). A card follows a change of AI Editing at once, with no new read. An agent
  known only by its reads, counted before the room kept tokens, shows **Reads** and how its name says it connects. A
  card has no menu and nothing is granted on it: there is no per-agent Allow Writing.
- **What agents may change**, one line under Connected Agents' cards: "AI Editing: <level>. It sets what every
  connected agent may change, within its person's role." For an Editor in person, **Change** after it (a link-styled
  button) opens the AI Editing dialog; anyone else reads the line alone.
- **A conflict's row:** the question, the two passages side by side (stacked on a phone) each with its page's
  trust, **<Page> Is Right** for each side (it opens the other page), **Ask Both Owners** and **Not
  a Conflict**. Once the owners were asked, "Owners asked 14 Nov" stands in the button's place.
- **A question's row:** the question, "Asked 4 times by people and Coding Agent", **Draft a Page** and a dismiss
  button.
- **A suggestion's row:** the page, the agent, the reason's first line, the lines taken out and put in (a sign and a
  strike as well as a colour), **Accept**, **Open the Page**, **Dismiss**. A suggestion that no longer fits its page
  says so in words, on its own row (Work Tracker 2022): a refused Accept or Dismiss puts its words under the row's
  lines, where the press was, never only above the sections, which a list scrolled to Suggested Edits leaves out of
  view. A `suggestion_stale` refusal then takes Accept away, leaving **Open the Page** and **Dismiss**; any other
  refusal keeps Accept to try again. A refusal is one request: a press sends the accept once and a 4xx is never sent
  again by itself. A refusal of any other Insights action (a question's or a pair's dismiss, Always in Context) is
  said above the sections and brought into view.
- **An open comment's row** (Work Tracker 1701): the page's title, the thread's first comment's first line quoted (at
  most 160 characters), who wrote it (an agent's as "Claude for Thomas" with the AI sparkle), how long ago, and its
  replies. **Open the Comment** opens the page with the thread brought into view. Every role reads it; replying and
  resolving stay on the page.
- **A waiting approval's row** (Work Tracker 1701): the page's title, who asked (an agent's request as "Claude for
  Thomas" with the AI sparkle) and how long it has waited ("Waiting 3 days"). **Open the Approval** opens the page
  with its approval popover open, where an Editor approves or rejects.
- **Knowledge Health's bar:** Verified, Review Due and Never Verified, dark, mid and light so they differ in lightness
  as well as hue, with one spoken label and a legend of the three counts. **Remind the Owners** sits at the card's
  right while a page is Review Due or Never Verified; for a week after a reminder "Owners reminded 14 Nov" stands in
  its place.
- **Open comments and waiting approvals** come from the overview's one read: two bounded statements over the room's
  own `page_threads` (open ones, the oldest 50, each reading only its first comment's words, name and agent out of the
  comments' JSON and its length) and `page_approvals` (pending ones, the oldest 50, on the `page_approvals_waiting`
  index), each with its total. A page no longer in the knowledgebase is left out. A request's account id is turned
  into a name on the server, in the one profile read the overview makes; no account id reaches the client.
- **Most Liked and Most Followed** come from the same read: one statement each over `page_reactions` (the last 30
  days, grouped by page and emoji, the 10 most reacted pages) and `page_watchers` (grouped by page, the 10 most
  followed), each page's title from the knowledgebase. Bounded at 500 pages.
- **The two email buttons** are a signed-in Editor's and are drawn only where the deployment sends email (the read
  says so). Each shows what happened in a toast, in words ("Sent to 2 owners.", "The owners were already reminded
  this week. They can be reminded again on 25 Nov."); a request that fails outright is said above the cards.
- **Always in Context's meter** reads "4,410 of 8,000 tokens"; **Add a Page** opens a page picker (Save as Page's, in the
  dialog hero header with its tree art), its line "Every agent is handed this page first. One over the budget is
  refused." A page that would pass the budget is refused in the route's own words.
- **What an Agent Sees:** a card in the page's theme like every section (light in light, dark in dark, switching
  with the theme; Work Tracker 1696), its sample in a monospace well, with a short sample of how one search result reads to an agent, built from a
  real passage of this knowledgebase when the read holds one. It shows the trust line and the page's Health Score
  ("health: 87 (healthy)"), as every result an agent gets carries both (owner 2026-11-22).
- A knowledgebase kept Offline shows one empty state for the whole view and reads nothing.
- Passages, questions, reasons and suggested lines are other people's text: drawn as text, never as HTML.

## Not built

- **Ask <Owner> to Write It** on a Knowledge Gap card ([Search and Ask](search-and-ask.md)): it has no email and
  is not drawn.
- The emails have been sent only through a fake sender in tests, never from a deployed Worker.
- **Is Right** opens the other page, not the passage with a margin note quoting the right one.
- **Edits Suggested by Agents** is built against the wire type and its two routes and tested over a fake; it has not
  been exercised against a running api.
- A dismissed question or conflict, and an accepted suggestion, leave the list on the read after the action, not
  before it.

## Share roles

| Action                                                  | Editor | Participant | Viewer |
| ------------------------------------------------------- | ------ | ----------- | ------ |
| See Insights                                            | yes    | yes         | yes    |
| See a page's suggestions (tree dot, pill, wash, rail)   | yes    | yes         | yes    |
| Accept or dismiss a suggestion                          | yes    | no          | no     |
| Suggest an edit (an agent of theirs, the api)           | yes    | yes         | no     |
| Resolve a conflict                                      | yes    | yes         | no     |
| Draft a page, dismiss a question, set Always in Context | yes    | yes         | no     |
| Open AI Editing from Connected Agents (Change)          | yes    | no          | no     |
| Ask both owners of a conflict; remind the owners        | yes    | yes         | no     |

Accepting or dismissing a suggestion is an Editor's alone (Work Tracker 1362, 2026-11-22), on the page, in AI
Knowledge, in the Inbox and over the api (`403` for anyone less; an API token is refused `needs_a_person` whatever its
person's role): a Participant's agent suggests, and someone who may change the knowledgebase's every page decides. A
Viewer and a Participant see the marks, the pill, the rail and the popover's reason and change, with no Accept,
Dismiss or Show in Page's verbs (Show in Page itself, which changes nothing, is everyone's).

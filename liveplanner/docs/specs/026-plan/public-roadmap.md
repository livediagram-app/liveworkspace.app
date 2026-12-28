# Public roadmap

A **public roadmap** is one Plan board published as a live, read-only page anyone can open without an account: the
columns the team chooses (Planned, In Progress, Shipped), the card types it chooses and, on each card, only the fields
on the roadmap's allowlist. Visitors open a card to read all of it, upvote ideas (one vote per browser), suggest new
ones right on the page, and follow what became of the ideas they suggested and voted for. Product teams use it to answer "is X coming?" once, in public, and to hear what customers want most
(Work Tracker 936; competitors: Canny, Productboard Portal, Trello public boards).

It is a new anonymous read and write surface on plan data, so its first rule is the allowlist: the public route sends
the fields listed under [What a visitor sees](#what-a-visitor-sees) and nothing else, whatever the card holds.

## Domain language

| Term                | Meaning                                                                                       | Not                         |
| ------------------- | --------------------------------------------------------------------------------------------- | --------------------------- |
| **public roadmap**  | One board published as a public page: its chosen columns, card types and fields               | public board, portal        |
| **roadmap link**    | The page's address, `/roadmap/<plan id>/<roadmap code>`, the same for as long as it is up     | share link, embed           |
| **roadmap code**    | The random part of the link (`lpr_…`); kept as it is, since the link is meant to be shared    | token, password             |
| **roadmap fields**  | The card fields the roadmap shows, chosen from the allowlist                                  | columns, properties         |
| **upvote**          | One browser's vote for one card on the roadmap, taken back by pressing again                  | dot, like                   |
| **suggestion form** | A Form tab of the plan whose link the page offers as **Suggest an Idea**                      | feedback widget, idea board |
| **idea**            | A card a visitor suggested on the page (Suggest an Idea), made by the roadmap, never a person | post, request, ticket       |
| **Ideas column**    | The board column a roadmap's new ideas land in; hidden from the page means reviewed first     | inbox, intake               |
| **idea view**       | One card opened on the page: all of its shown fields, its column and its vote                 | card panel, detail page     |
| **Your Ideas**      | The ideas this browser suggested, with where each one is now                                  | my posts, account           |
| **Unpublish**       | Takes the roadmap down: its link answers "not available" at once                              | delete, archive             |

## Who may publish

- **The plan's owner and the members of its team** (ownership, [share-roles.md](../013-workspace/share-roles.md)
  "Ownership"): publishing widens who sees the plan beyond anyone the owner shared it with, as sharing does, so it is
  never an access level's. A guest owner may publish (the planner works without signing in).
- **Never through a share link**, at any level: an Editor, a Participant and a Viewer neither see Publish Roadmap
  nor may call its routes. Nor a grant confined to one tab, an API token or a workbench session (a delegated caller
  never opens a lasting public door). The api refuses them with 403 `roadmap_needs_owner`, so the menu row is
  presentation, never the rule.
- **A plan kept Offline** has no server to answer the page, so it offers no row.

## Publish Roadmap

(Named **Publish as Roadmap** until 2026-11-19, owner.)

### Where it lives

**Publish Roadmap…** in the footer's **Tools** menu, in Collaborate beside Subscribe to Calendar (owner, 2026-11-17;
no longer in the tab menu), for someone who may publish, on a plan with at least one Plan board on any tab. Like
Automations, it closes Tools and opens its own wide dialog (owner, 2026-12-07, Work Tracker 1623: settings beside a
preview need more room than Tools' 480px), so its row ends in an ellipsis
(liveworkspace/docs/specs/004-index/footer-tools-menu.md). At the top, **Tab** lists the plan's tabs holding
a Plan board as pills (a board glyph, the tab's name, a green dot where a board on it is published), starting on the
tab in view when it holds one (else the first); **Board** pills under it show when the chosen tab holds several.
Changing the tab starts on its first board. The Card Types offered are the chosen board's own (the types it shows).

### The dialog

A wide centred dialog titled **Publish Roadmap**, subtitled "A public page of the cards you choose." (Work Tracker
1623, owner 2026-12-07: "not just a long list of confusing settings displayed in a stack"). It keeps one height
whatever opens inside it, its settings scrolling within.

- **The status strip**, under the header, says where the roadmap stands:
  - **Not published**: a grey "Not published" mark and "Only your team sees this board. Publish it to get a link."
  - **Published**: a green **Live** mark, the link in the shared copy-link field (the read-only link with **Copy
    Link** inside its end, which reads **Copied** for a moment and is announced; with no clipboard the link is
    selected to copy by hand) and **Open Roadmap** (a new tab).
- **The settings** sit in labelled sections, each a small heading over its controls:
  - **Board**: the Tab and Board pills ([Where it lives](#where-it-lives)), only when there is a choice.
  - **Page**: Title and Suggest an Idea, what the page's header shows.
  - **What Shows**: Columns, Card Types and Fields.
  - **Visitors**: Voting.
  - Under them, in the dialog's warning tone: "Anyone with the link can see the chosen columns, card types and
    fields. People, comments and other fields are never shown."
- **The preview**, beside the settings on a desktop: the page as visitors will see it, drawn from the board's own
  cards with the same allowlist the public page is built from, in the board tab's look, under "Preview" and "As
  visitors see it". It follows every change at once, the title as it is typed, and is a picture only: nothing in it
  can be pressed. Each column shows its first few cards and its whole count. With the plan's cards not at hand it
  shows the chosen columns empty.
- **On a phone and a narrow window** (below 768px) it is one column: the status strip, then the sections, with no
  preview; on a phone it rises as a sheet.
- **The footer**: **Publish Roadmap** when not published; **Unpublish** (behind a confirm: "Unpublish this roadmap?
  Its link stops working at once. Publishing again makes a new link.") and **Done** when published. A published
  roadmap's settings save as they change, the link kept: one save at a time, the newest last, so quick changes never
  undo each other, and Unpublish after them all.

While it reads, skeletons in the dialog's own shape; when the read fails, "Couldn't load your roadmap." with **Try
Again**. When a write fails, the dialog stays as it was and says "Couldn't save. Try again."

### The settings

- **Title**: the page's heading, the board's title to begin with (1 to 80 characters).
- **Intro**: an optional line under the title saying what the page is for ("Tell us what to build next. Vote for
  what matters to you."), up to 280 characters, empty to begin with.
  Title and Intro are handed on when the field is left (or Enter); until then what is typed is the field's own, kept
  through a read again and from the moment the field appears (Work Tracker 1661).
  Columns, Card Types and Fields are each a collapsed section (owner, 2026-11-17), and only one opens at a time, so
  the page stays short. Closed, a section's head shows its name, what is on as a line of names ("Needs Info, Confirmed,
  Won't Fix +1") and a count ("4/5"); open, a hint, **All** and **None**, and a card of rows, each a glyph, its name and
  a switch. Past eight rows the card gains a filter field and scrolls inside itself. The last one on cannot be switched
  off (its tooltip says why).

- **Columns**: the board's columns, each with its colour dot. To begin with every column is on except those whose name
  reads like triage (Under Review, Inbox, Backlog, Triage, Ideas, To Review, New, Suggestions), so suggestions stay
  hidden until the team moves them. At least one.
- **Card Types**: the types the board shows, each with its glyph, all on to begin with. At least one. Hidden when the
  board shows one type.
- **Fields**: the allowlist below, each with its glyph and a line saying what it shows; **Title** always shows (no
  row). To begin with only **Description** is on.
- **Voting**: on to begin with: visitors may upvote. **Votes is added for you, never offered**: once the roadmap is
  published with Voting on, every chosen card type that has no **Votes** field, or has it but not on its card face,
  gets the built-in Votes field, placed in its Detailed card's Footer, as one change to the plan's card types (one
  undo step), so the team sees each card's count and can sort by it. It happens at **Publish Roadmap**, when a
  published roadmap gains a type or has Voting turned back on, and when the dialog opens on a published roadmap whose
  types lack it (one published before this rule). A line under the toggle says so once ("Project cards now show their
  votes."). Nothing is added while the roadmap is only a draft, or with Voting off, and a type is tried once per
  opening, so a save that does not take is not repeated. The board's own Roadmap preset needs nothing: its Project
  type carries Votes from the start ([items.md](items.md) "Item types").
- **Suggest an Idea**: how visitors suggest ideas, one of:
  - **On This Page** (to begin with): the page's own Suggest an Idea, a title and details in a dialog on the page,
    with no form to make or keep (owner, 2026-12-07). Under it, **New Ideas Land In** picks the board column, the
    first hidden column to begin with (the first column whose name reads like triage, else the first one not shown),
    else the first column. Its hint says what that means: a hidden column, "New ideas wait in Under Review until you
    move them onto the roadmap."; a shown one, "New ideas show on the roadmap at once." An idea is the first chosen
    card type the board shows.
  - **A form**: one of the plan's published forms whose responses become cards in a column the roadmap does not
    show, opened in a new tab, as before. A form whose responses would land in a shown column is listed but cannot be
    picked, with "Its cards would show on the roadmap at once."; a form with no live link or one sending to a Sheet is
    not listed. **＋ Create a Suggestion Form**, shown while a column is hidden, makes a "Suggest an Idea" Form tab
    after the board's tab (its cards land in the first hidden column as the first type shown), publishes its link and
    picks it, without leaving the page. On a roadmap not yet out it is made when **Publish Roadmap** is pressed; on
    one already out, at once.
  - **None**: no Suggest an Idea.

  A roadmap published before 2026-12-07 keeps what it had (its form, or None) until the owner picks On This Page.

A column, a card type or a form that has gone since a roadmap was published is no longer picked when the dialog opens,
and the next change saves without it. New ideas whose column has gone read as **None**.

An **All Cards** board or an archive board has no columns to choose, so it cannot be published (the dialog says "This
board has no columns to publish.").

### On the board

A published board says so in its own header, as a board a form sends its responses to shows its Form strip
([forms.md](../030-forms/forms.md) "Hearing about responses"), so the team sees at a glance which board is out in
public (Work Tracker 1312, owner 2026-11-19):

- **The Roadmap pill** leads the board's widgets, after any Form pills (in the header, or in the band's controls card
  when the board fills its tab), shown with no one adding it, in the Form pill's shape: the megaphone glyph (Publish
  Roadmap's own), the word **Roadmap**, a green dot (its state read out, "Published"), then three buttons, each with a
  tooltip: **Copy Roadmap Link** (it reads "Copied"), **Open Roadmap** (the public page in a new tab; its tooltip names
  the roadmap, "Open Product Roadmap", as a Form pill's Open names its form) and **Roadmap
  Settings** (a cog: Publish Roadmap opens on this board, its tab and board picked, the same dialog as Tools'). It is
  not a stored widget: it comes with **Publish Roadmap** and goes with **Unpublish**, at once, from whichever door
  the dialog was opened by, and a settings change (a new title) shows on it as it saves.
- **Who sees it**: only someone who may publish ([Who may publish](#who-may-publish): the plan's owner and its team
  members, in person). A share-link holder at any level, an Editor included, sees no pill, so the board tells them
  nothing it did not before; the public page is still theirs to open from its link, like anyone's. (The Form pill
  shows to everyone the board shows, since its Form tab is theirs to open too; a roadmap has no tab of its own.)
  Offline, embedded and workbench plans have no roadmap, so no pill.
- **It keeps the widgets their room**: it shows the word Roadmap, never the title (the board's own title is beside
  it, and a roadmap starts with the board's title), so a board with a Form pill and a roadmap still shows its card
  type chips and widgets on a desktop header; the roadmap's title is the pill's accessible name ("Product Roadmap,
  published roadmap") and Open Roadmap's tooltip. Short of room it gives way as the Form pill does. **On a phone**,
  whose header has room for about one pill, it is one button: the megaphone with its green dot, named "Product
  Roadmap, published roadmap. Roadmap settings", with the tooltip Roadmap Settings, opening the dialog (which has
  the link, Copy Link and Open Roadmap). A Form pill beside it leaves its Copy Form Link to the Form tab there, so
  it keeps its count and Open Form, and neither runs under the top-right corner card.
- A board in a Dashboard slot has no pill until it is maximised from the slot, as it has no Form strip.
- **How it knows**: one read of the plan's roadmaps (the managing `GET`, [below](#managing-a-roadmap-signed-in-routes)),
  the first time a board header is drawn for someone who may publish, kept for as long as the plan is open and
  shared by every board's header; the dialog's own Publish, changes and Unpublish update it, so it is never read
  again per header or per render. A read that fails shows no pill and is not retried until the plan is opened again.
  A roadmap published from another browser shows the next time the plan is opened.

### Telemetry

Counts only, never a plan, a board, a column or a link: the dialog opened (UI·Opened·Roadmap), a roadmap published
(Plan·Created·Roadmap), its settings changed (Plan·Changed·Roadmap), its link copied (Plan·Copied·Roadmap) and
unpublished (Plan·Ended·Roadmap), and a suggestion form made by Create a Suggestion Form (Form·Created·Roadmap). The
board's Roadmap pill counts its Copy Roadmap Link as the dialog's Copy Link (Plan·Copied·Roadmap) and its Roadmap
Settings as the dialog opening (UI·Opened·Roadmap). On the public page, the server counts an idea sent
(Plan·Sent·Idea), never its text.

## What a visitor sees

A page a team is proud to send its customers to: in the board tab's look throughout, and built around three things a
visitor comes to do (see what is coming, say what they want, and follow it).

- **The look.** The tab's theme dresses the whole page: its backdrop (and canvas style, when the tab has one), its
  accent, its finish (Flexible, Professional, Sketch or Marker boxes) and its font, as a form on its tab is drawn. The
  accent also tints the header, the column tops, the chips and every button, so two roadmaps on two themes look like
  two brands, never like the same page with a different background. Each column wears its board colour (a bar along
  its top and its dot; a column with none takes the theme's palette colours in turn, and on a theme without a palette
  the accent), each card type its own colour on its chip. Text sits on boxes, so it reads in light and dark
  whatever the theme.
- **The header**: the title, the Intro when set, a quiet count ("9 ideas · 128 votes", the votes only with Voting on),
  and **Suggest an Idea**, the page's one filled button, when the roadmap takes ideas.
- **The toolbar**, kept in view as the page scrolls: **Search** (number, title, summary, type and labels, as the
  visitor types), filter pills (**All Types** and each card type, when the roadmap shows several and their names, and
  **Voted**, the ideas this browser voted for, with Voting on), **Sort** (Board Order, Most Votes; only with Voting
  on), and **Board** or **List** (icon buttons with their names as tooltips). **Your Ideas** sits in the header, by
  Suggest an Idea, once this browser has suggested one here (with its count). Search, sort, filters and view are kept
  in the address (`?q=`, `?sort=votes`, `?type=`, `?voted=1`, `?view=list`), so a link shares what the visitor sees.
- **Board** (the default from a small screen up): the chosen columns side by side in the board's order, each with its
  colour, name and card count, its cards in the board's order (its Sort Cards when set, else rank) or the toolbar's
  sort. They share the width when they fit (300 to 440 px each) and scroll sideways when they do not. **On a phone** one column shows at a time, picked from a
  row of column pills with their counts, so no one scrolls past a whole column to reach the next.
- **List**: one list of every shown card, grouped under its column's name, each row its vote, title, chips and a
  one-line summary. The phone's default.
- **A card** shows its vote button, its number, its title, its type and labels, a summary of its description (at most
  two lines; the summary is the description's first 240 characters), its dates, and nothing else. The whole card is a
  button: it opens the idea view. A search that finds nothing says "No ideas match “{q}”." with **Clear Search**.

### The idea view

A centred dialog (a bottom sheet on a phone) over the page: the card's column as a pill in its colour (where it is on
the roadmap), its number, title, type and labels, its dates, its whole description (up to 10,000 characters, its own
line breaks kept, links in it shown as text, never followed or fetched), and a large vote button with the count.
**Copy Link** copies the page's address with `?idea=<card id>`, which opens the page with that card's view open, so a
team can answer "is X coming?" with one link. **Previous** and **Next** (and the arrow keys) step through the cards in
the order the page shows them. Help (the Publish Roadmap article) and the close share one pill at the header's end, as
in the roadmap's other dialogs. The address follows the open card, and Back closes the view. A link naming a card that
is not on the roadmap (moved to a hidden column, archived, gone) opens the page with "That idea isn’t on the roadmap
any more." Its description is read when the view opens (the page itself carries only summaries), with a quiet line
while it reads.

### Suggest an Idea on the page

A centred dialog (a bottom sheet on a phone), its header in the roadmap's accent: **Your Idea** ("What would you like?",
3 to 120 characters, required) and **Details** ("Tell us more: what you're trying to do and why it matters.",
optional, up to 2,000 characters), each with its count near its end. **Send Idea** sends it.

- **Before sending**, as the title is typed, the page lists up to three shown cards whose titles share its words
  ("Already on the roadmap?"), each with its vote button, so a visitor votes for the idea that is there instead of
  sending it again. The match runs on the page's own cards, in the browser.
- **Sent**: the dialog says "Thanks, your idea is in." and, when it lands in a hidden column, "The team reads every
  idea before it goes on the roadmap. Follow it under Your Ideas."; in a shown one, "It's on the roadmap now." with
  **View Idea**. The idea carries this browser's vote from the start.
- The idea becomes a card of the roadmap's idea type, in its Ideas column, at the column's end: its title, and its
  details as the description. Its maker is the roadmap (its title, with "roadmap" after it unless the title ends so; never a visitor), so the team sees
  where it came from, and nothing about the visitor is kept on it.
- **Sent again**: the same words from the same browser are one idea, so an idea whose answer was lost on the way back
  can be sent again and is on the board once.
- **Refused**: "Please give your idea a title." (a title under 3 characters), "Too many ideas from you just now. Try
  again in a while." (this browser's or this network's limit), "This roadmap has had a lot of ideas this hour. Try
  again later." (the roadmap's), "This roadmap isn't taking ideas right now." (Suggest an Idea turned off or set to a
  form meanwhile), "We couldn't send your idea. Check your connection and try again." (anything else). The dialog
  keeps what was typed.

### Your Ideas

The ideas this browser has suggested on this roadmap, newest first, in a dialog from the toolbar: each one's title
and where it is now, as a pill: its column's name and colour when it is on the roadmap (with its votes, and opening
its view), **In Review** while it sits in a column the roadmap does not show, **Closed** once it is archived. One the
team deleted is left out. The browser is the same random key the votes use, so it is the only one that sees them;
"Ideas you suggest from this browser show here." when there are none. A visitor sees the ideas they voted for with
**Voted** in the toolbar.

### The allowlist

A card on the roadmap is a **live card** (not archived, not in the Trash) whose status is one of the chosen columns'
and whose type is one of the chosen types the board shows. Of it, the public route sends:

| Field           | Sent                       | Shown                                                                                                                                            |
| --------------- | -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| card id         | always (the vote names it) | never                                                                                                                                            |
| **Title**       | always                     | the heading (`Untitled` for none)                                                                                                                |
| **Votes**       | when Voting is on          | the vote button's count: the card's Votes total, never who voted                                                                                 |
| **Description** | when chosen (default)      | the page: a summary (its first 240 characters, `summary`, with `more` when there is more); the idea view: as plain text, up to 10,000 characters |
| **Number**      | when chosen                | `#12` before the title                                                                                                                           |
| **Card Type**   | when chosen                | the type's name as a chip                                                                                                                        |
| **Labels**      | when chosen                | chips                                                                                                                                            |
| **Start Date**  | when chosen                | "Starts 3 Mar 2027" (a day)                                                                                                                      |
| **Due Date**    | when chosen                | "Target 14 Apr 2027" (a day)                                                                                                                     |
| column colour   | always                     | the column's bar and dot, and its pill in the idea view                                                                                          |
| type colour     | when Card Type is chosen   | the type chip's colour                                                                                                                           |

**Never sent**, whichever fields are chosen: people (Assignee, every Person field, who made or last edited a card,
who voted), comments and comment threads, custom fields of every kind, Priority, Estimate, Checklist, Attachments and
covers, Parent, card links and Blocked By, pull requests, history, the card's status, rank and stamps, the plan's
name, the other columns (not even their names or how many cards they hold) and cards of types not chosen.

A column holds at most **200 cards** on the page, the first 200 in the board's order; the count shows the column's
full number of live cards of the chosen types.

### Upvotes

- Each card has a vote button with its count. Pressing it gives the card this browser's vote; pressing it again takes
  it back. The button shows which cards this browser has voted for, from the api, not from memory.
- **One vote per browser per card**: the browser is a random key the page keeps in local storage (never an account,
  a cookie or an address). A visitor who clears it can vote again; that is the price of no sign-in, kept small by the
  limits below.
- A vote lands in the card's built-in **Votes** field as its own voter (`rv:` and a hash of the plan and the browser
  key, so a browser is not followed from one plan to another), beside any session votes, so the card face's ▲ count
  and the board's **Sort Cards** by Votes include it ([plan-board.md](plan-board.md) "Sort Cards"). A card holds at
  most 500 voters, session and public together ([items.md](items.md) "Tally"); past it the page says "This idea has all the
  votes it can take."
- **Limits, as forms are** ([forms.md](../030-forms/forms.md) "Abuse and limits"): 60 votes a minute from one network
  and 60 reads a minute, each on its own key; 500 votes an hour to one roadmap from everyone (past it `429
roadmap_busy`, "Voting is busy. Try again in a few minutes."); a hidden field the page never fills, a vote that
  fills it answered as a success and dropped.
- With Voting off, the page draws no vote button and the vote route answers `404`.

### Suggest an Idea through a form

With a form picked in place of On This Page, Suggest an Idea opens the form's own page in a new tab. Its cards land
where the form sends them, a column the roadmap does not show. The api refuses a suggestion form whose default column
or any card type rule's column is a shown one (400 `roadmap_suggestions_public`), and the public read leaves the
button out while the form's link is gone or suspended, or once a later change sends its cards to a shown column.

### Ideas: limits and trust

- **Limits**: 5 ideas an hour from one browser key (past it `429 roadmap_idea_limit`), 60 a minute from one network (the roadmap doors' per-network
  limit, on a key of its own, `roadmap-idea:`), and 50 an hour to one roadmap from everyone (past it `429
roadmap_ideas_busy`). A hidden field the page never fills, as a vote's: an idea that fills it is answered as a
  success and dropped.
- **Text**: the title trimmed, 3 to 120 characters, one line; the details trimmed, up to 2,000 characters; control
  characters other than line breaks dropped. Stored as plain text, never as Markdown or HTML.
- **What is kept**: the card, and a row of the roadmap's ideas (the card, the browser's voter id, the hashed `rv:`
  one, and when). No address, name or email. Unpublish drops the rows; publishing again starts with none.
- **The plan's limits**: an idea is a card like any other, counted against the plan's card and field budgets; a full
  plan refuses it ("This roadmap isn't taking ideas right now.").
- **The team hears of it** as of any new card: it lands on their board live, in the Ideas column.

### States

- **Loading**: the header and column skeletons, in the theme once it is known.
- **Not available** (unknown code, unpublished, a plan archived, in the Trash or gone, a board deleted): "This roadmap isn't
  available" and "It may have been unpublished, or the link may be wrong."
- **Error**: "We couldn't load this roadmap" with **Try Again**.
- **Busy** (the read answered `429`, the per-network read limit): "This roadmap is busy" and "Lots of people are
  looking right now. It tries again in a minute.", with **Try Again**. The page waits out the limit's window (the
  answer's `Retry-After` when it can read it, else 60 seconds, the limiter's window, held to 5 to 300) and reads
  again on its own, once a window while it stays busy, so it never adds to the limit; Try Again reads at once. Never "Check your connection", which is not the reason.
- **An empty column**: "Nothing here yet."
- Footer: Made with liveplanner. The page is kept out of search engines, as every editor page is.

## How it answers

- `GET /api/roadmaps/<plan id>/<code>` (optionally `?browser=<key>`, to mark this browser's votes): the roadmap as
  JSON, `Cache-Control: no-store`. The plan's room builds the page once and keeps it in memory for the next reads
  (a busy roadmap is read far more often than it changes); any write to the plan's storage after it was built
  (a card, a vote, a column, a card type, a form link, the roadmap's settings, Publish or Unpublish) clears it, so an
  edit, a column change or an Unpublish still shows on the next read. Only `voted` is worked out per read, for the
  browser asking.
- `GET /api/roadmaps/<plan id>/<code>/cards/<card id>`: one card on the roadmap as the idea view shows it, its
  description whole (up to 10,000 characters), with its column's name and colour; `404 card_not_found` for a card
  not on the roadmap. Read from the plan's tables, never kept.
- `POST /api/roadmaps/<plan id>/<code>/ideas` with `{ title, details, browser, website }`: an idea suggested;
  answers 201 `{ id, title, shown }` (`shown` whether it is on the roadmap now). `404 roadmap_not_found` on a roadmap
  not taking ideas on the page.
- `GET /api/roadmaps/<plan id>/<code>/ideas?browser=<key>`: Your Ideas, `{ ideas: { id, title, column, color,
votes?, state }[] }` (`state` `shown`, `review` or `closed`; `column` and `color` only when shown), at most 50,
  newest first.
- `POST /api/roadmaps/<plan id>/<code>/votes` with `{ card, browser, up, website }`: a vote given (`up: true`) or
  taken back; answers the card's new count and whether this browser now votes for it.
- **One answer for every miss**: an unknown or unpublished code, a plan that was never stored, is archived, in the
  Trash or gone, a board deleted or turned into an All Cards board, and a malformed code answer the same `404
roadmap_not_found`. A path no roadmap could have (no code, a malformed plan id, another door under the code) is
  turned away by the worker before any plan wakes, with the api's plain `404 not_found`, and a wrong method with
  `405`. A vote for a card not on the roadmap (another column, an unchosen type, archived, trashed) is
  `404 card_not_found`, as if it did not exist.
- The per-network limit's `429` (`rate_limited`) carries `Retry-After: 60`, the limiter's window.
- Every answer carries `X-Robots-Tag: noindex` and `Referrer-Policy: no-referrer`.

## Managing a roadmap (signed-in routes)

`/api/projects/:id/roadmaps`, answered inside the plan's room, the owner's and team members' only (above):

- `GET`: every published roadmap of the plan (one per board), the boards that may be published with their columns
  and types, and the forms that may be suggestion forms.
- `PUT /:boardId`: publish the board with the body's settings (201, a new code), or change a published one's
  settings, keeping its link (200).
- `DELETE /:boardId`: Unpublish; 204 whether or not it was published.

A body names columns by their status and types by id, each among the board's; fields from the allowlist; a form by its
code. Anything else is `400 roadmap_invalid`. Every answer is `no-store`.

## Tiers

With Pro off nothing here applies: a person publishes as many roadmaps as they have boards. With [Pro on](../../../../liveworkspace/docs/specs/019-subscription/subscription.md) the
roadmaps an owner has published at once, over all their plans, are limited by the **owner's tier**: public roadmaps
are Pro's (owner, 2026-12-06; Free 1 and Pro 10 before), so Free publishes none and Pro and Pro for Teams any
number. One published on Free before keeps its place and keeps answering. It is a team's for a plan in a team's library, otherwise the owning person's.

- **Publish** asks the subscription service for one more before it makes the link. At the limit it is refused with
  **409** `roadmap_limit_reached`, carrying `limit` (`publicRoadmaps`), `used` and `max`, and nothing is published.
  If the subscription service refuses the app's own request, nothing is published uncounted and the request fails
  as a server error, never as a limit.
- **Changing** a published roadmap's settings never counts, and is never refused by a tier.
- **Unpublish**, a board or tab that has gone, the plan's purge and the plan moving to another owner each give the
  place back. A plan in the Trash or archived keeps its places: it can come back.
- **A roadmap answers only while it holds a counted place.** Each roadmap keeps a mark: counted, not counted, or
  never counted. One whose place was given back (its board or tab went) or refused holds none: its link answers
  the same not-found as any other miss, its row and its link are kept, and its board reads as not published in the
  dialog, with the limit beside it. So deleting a board, publishing another and undoing the delete never leaves two
  answering on a limit of one.
- **A board that came back** asks for its place again the next time the plan's roadmaps are counted (the list, a
  Publish, the plan's daily upkeep). It answers again, on the same link, if the owner has a place for it; otherwise
  Publish Roadmap on it is refused at the limit like any other.
- **Roadmaps from before** (published before Pro, or while the subscription service could not be reached) were
  never counted and keep answering until their first count. That count takes the plan's roadmaps **oldest first**:
  within the owner's limit none ever comes down; past it the oldest keep the places and the rest hold none until
  the owner has room (unpublishing one, or a higher tier). Nothing is deleted.
- **A plan that moves** to another owner or team gives its places back and asks the new owner for them, oldest
  first, by the same rule. A move is never a way past a limit.
- **A higher tier takes effect at once**: a Publish refused at the limit asks for the owner's limits once more
  before it answers, and the list does when it holds a roadmap with no place.
- **A guest's plan** (its owner has no account) is held to Free's 1, counted in the plan itself. The subscription
  service is never asked about it, `owner` is absent and `guest: true` is sent in its place, on the list and on
  the refusal. Nobody is offered an upgrade there.
- `GET` carries `usage` (`used` and `limit`, null for unlimited) and `owner` (the owner's scope) so the dialog can
  say how many are left and ask the subscription service which action to offer.

### What the dialog shows

Only with Pro on. A board not yet published, while the owner has published every roadmap their tier allows (the
list's `usage`, or a refused Publish's own numbers; a plan with no roadmap out gets no count from the list, so the
owner and the owning team read it from their own subscription), shows a panel above the settings, **Publish This Board as a
Roadmap**. Publish Roadmap stays on: the numbers may be from before an upgrade, so a press asks the api, which
answers with the limit when it still holds. The list is read again when the owner's tier changes and when the
window is looked at again, so the panel goes by itself after an upgrade, with no reload. A read again moves nothing
the person has chosen or typed (Work Tracker 1661): the tab and board stay as picked (opened from a board's Roadmap
pill, the dialog goes to that board's tab on its first read alone), and a Title or Intro being typed keeps every key.

In a guest's plan, held to Free's none, the panel is a single note in its place: "Public roadmaps come with Pro. Sign
in to keep this plan as your own." with **Sign In**. No offer.

- On Free it shows before any press, whatever is published: "Public roadmaps come with Pro." The owner (or an admin
  of the owning team) also reads "Pro publishes as many as you like." with **Upgrade to Pro**; another member of the
  team is pointed at an admin with **Ask an Admin**; anyone else reads the sentence alone.
- At a counted limit (a tier that publishes some, none today) it says who holds the place, "X publishes 1 roadmap,
  and "Product Roadmap" is using it.", or for a board of another plan, "...a board in another plan is using it.
  Unpublish it there to publish this board."
- **Publish This One Instead** is offered only when exactly one roadmap of this plan holds a place, and never on
  Free, where unpublishing frees no place. After a confirm
  that names it ("Unpublish “Product Roadmap” and publish this board?", with **Publish Instead**), that roadmap is unpublished (its link stops at once) and this board is published with the settings
  chosen. With several of this plan's out, or the place held by another plan, the panel says to unpublish one.
- It ends "Visitors and votes on a published roadmap are never limited."

A published roadmap's own view never shows the panel: changing or unpublishing it is never limited.

## Share roles

| Role                         | Publish, change, Unpublish | See the dialog | The board's Roadmap pill | Open the public page |
| ---------------------------- | -------------------------- | -------------- | ------------------------ | -------------------- |
| Owner, team member           | yes                        | yes            | yes, with its buttons    | yes                  |
| Editor (share link)          | no                         | no row         | no                       | yes, like anyone     |
| Participant, Viewer (link)   | no                         | no row         | no                       | yes, like anyone     |
| Anyone with the roadmap link | no                         | no             | no                       | yes, and upvote      |

## Not yet

- Votes by email through a form (option (b) on the card was not chosen: one vote per browser).
- Following an idea by email (an address would be the first personal data the page keeps), and comments from visitors.
- Merging duplicate ideas from the page (the team merges cards on the board).
- Embedding the page on another site, and a custom domain.

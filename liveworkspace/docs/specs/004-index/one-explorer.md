# One Explorer, and content in Durable Objects

The calls, types and tokens are in [one-explorer-contracts.md](one-explorer-contracts.md); the service is
[index-service.md](index-service.md).

The four apps (livediagram, liveplanner, livedocuments, livedesign) share one Explorer over one index on
liveworkspace.app: one set of folders, Trash, sharing, Recent, History and Inbox, so a folder can
hold a Canvas, a Plan, a Document and a Design, and an Explorer fix is made once. Each item's content lives
in its own Durable Object in its app, not in D1. This replaced a copy of the Explorer per app, each over its
own D1 database. It builds on the RFC "Move document content from D1 to
per-document Durable Objects" (livediagram discussion #508), and goes one step further: the small
index that RFC keeps in D1 leaves the apps and lives once, on liveworkspace.app.

## What each app calls its things

| App           | One item is a | Its Durable Object |
| ------------- | ------------- | ------------------ |
| livediagram   | Canvas        | `DocumentRoom`     |
| liveplanner   | Plan          | `PlanRoom`         |
| livedocuments | Document      | `DocumentRoom`     |
| livedesign    | Design        | `DesignRoom`       |

The names are used in the index rows and in what people see. livediagram's Durable Object keeps its
historical class name, `DocumentRoom`, which the migration from the historical livediagram.app writes into
(docs/migration.md at the repository root).

## The shape

```
                 liveworkspace.app
   ┌─────────────────────────────────────────────┐
   │ accounts   people, guests, teams, tokens    │
   │ index      items, folders, sharing,         │
   │            opens, Trash,                    │
   │            comments, actions, Inbox         │
   │ grants     short-lived "may open item X"    │
   │ explorer   the UI, as a package, and the    │
   │            one Explorer page, /explorer     │
   └─────────────────────────────────────────────┘
        ▲ register / rename / move     │ grant
        │                              ▼
   livediagram.app   liveplanner.app   livedocuments.app   livedesign.app
   the Explorer link opens liveworkspace.app/explorer?from=<app>, listing every app's items
   one Durable Object per item: tabs, elements, change log, presence
```

### 1. The index is the only record of where an item is and who can reach it

liveworkspace keeps one row per item: id, app, title, owner, team, folder, Trash
state, created, updated, last opened, and its share links and the people it is
shared with. Folders are not per app: a folder can hold a Canvas, a Plan, a Document and a Design.

The Durable Object never keeps its own copy of any of this. Renaming in the editor writes the
index. Moving, sharing, trashing and restoring happen only in the index. That removes the
"feed D1 from every object" problem the RFC reply called the bulk of the work: the only things an
app pushes are its content-derived summary (see 5). Its preview is drawn on request and kept by
liveworkspace ([previews.md](../006-media/previews.md)).

Search is title and folder search over the index. It does not search inside content.

### 2. Who may open an item: short-lived grants

When the editor opens an item, it asks liveworkspace for a grant: a token signed by the index
naming the person (or guest), the item, the app and the access (view, participate or edit), valid for
ten minutes. The app's Durable Object checks it against the index's published keys without calling
liveworkspace, and the editor asks for a fresh one before it runs out. Share-link visitors get a grant from the link. Removing someone's access takes effect
within those few minutes.

Because the index decides access, including team access, each app's copy of the teams (the mirror
added this month) is no longer needed and goes away.

### 3. One identity for guests across every app

A guest's id is not kept in an app's own browser storage, which other sites cannot read and which would make the
same person a different guest on each site. Guests live in liveworkspace accounts: the first
time an app needs an identity, it sends the browser through liveworkspace.app (a quick redirect, the
same hand-off sign-in uses), which keeps a long-lived guest identity there and hands the app a guest
token. Every app gets the same guest. Signing up keeps the guest's items: the guest becomes the
account.

That first visit costs one redirect, once per browser per app. Opening an item without any identity
(a share link, an embed) needs no redirect: the link grants view access on its own.

### 4. The Explorer is built once, by liveworkspace.app, and shown at every app's address

`@liveworkspace/explorer` is a package in liveworkspace holding the whole Explorer UI and its client
for the index API. The page is built once, by liveworkspace.app, and shown at liveworkspace.app/explorer and
at each app's own `/explorer` (see [The Explorer on each app's address](#the-explorer-on-each-apps-address-before-2026-12-12)).
The page wears the colours of the app the person came from, its header shows the
liveworkspace logo and then that app's logo (which leads back). **Every view opens on every app's items**, on every
app's address, on liveworkspace.app and in the editors' Explorer panels (Thomas: an Explorer that showed only one
app's kinds read as a separate Explorer per app). The app the person came from sets the page's colours, the header's
second logo, Home's backdrop and what New makes.

**Which apps** (Work Tracker 1671): opened for an app, the header's top right, just before the account menu, holds a
two-sided switch, the app's own name and **All Apps**, each with its logo (`AppScopeToggle` from `@liveworkspace/ui`,
drawn by `HeaderScope`; a group named "Which apps"). It opens on **All Apps every time**: a new page, a reload or
another tab starts there, and nothing remembers the other side between visits. Picking the app narrows every list to
that app's items in place (My Work, a folder, a team's Files, Recent, Shared With Me, Archived, the Trash, Search's
list, and Home's Most Used, Recent, New, pins, Live Now and the hero's count), and picking All Apps lists every app's
again; the choice holds as the person moves between the Explorer's pages until the page is left. Narrowed to the
app, the lists' words are that app's kind ("12 plans"); on All Apps they are files. A folder's count, its papers and
its app badges narrow with the lists (Work Tracker 1681): a folder holding 1 plan and 2 other files reads 1 on This
App, with the app's badge alone, and 3 on All Apps (["What a folder holds, at a glance"](#what-a-folder-holds-at-a-glance)). The Inbox, the Search panel and
a space's Dashboard always span every app. Below `lg` the switch keeps both sides, each its logo alone (the name
read to a screen reader and in its hover card), so it fits a phone's header beside the account menu. It is the one
place the scope changes: no pane, toolbar or Library page draws a switch of its own, and the editors' Explorer
panel has none. Reached on liveworkspace.app from no app (its
account menu's **Explorer**, say), it is in no app and has no switch, as there is no app to narrow to (the site
header's Product and Support menus stand where the app's logo would, site.md "The Explorer", The header), and a first run there greets the person to liveworkspace ("Welcome to
liveworkspace."), never to the app whose starts it shows. While the app's welcome is still loading it reads
"Welcome.", never a gap where the name goes. Opening an item goes to its app. The page is described in [site.md](../010-site/site.md#the-explorer-explorer).

Each row, card and History entry wears its **app's mark**: the app's logo, the Living Prism, drawn at
rest in the app's accent with each face at its own opacity (`BrandGlyph` from `@liveworkspace/brand`), never a
letter. Its title and a screen-reader label say "<Kind> in <app>". It is a stateless drawing with no gradients or
motion, so a list of thousands pays for paths only. Wherever the Explorer names another app (the Details view's Type
cell, a folder's "isn't empty" note and its counts), it is that mark, never a coloured dot.

Every ⋯ menu (a row's, a card's, a folder's, the panel's) opens below its trigger, or above it when there is no room
below. When it fits on neither side (a long menu from a card halfway down a short window) it slides up until its
last row is on screen, over its trigger; one taller than the window keeps to the window and scrolls. A menu never
runs off the page, so every verb on it can be reached.

Every ⋯ menu is portalled to the page's body, outside every landmark, so each stands in a named region of its own
(named as the menu is, "Actions for <name>"), and so does a filter chip's list of choices ("Edited filter"): axe's "region" rule finds nothing outside a landmark and a screen
reader's landmark list reaches the open menu. The search box is a search landmark ("Search your work") for the same
reason: the bar's and the hero's sit outside the Explorer's main, and a host may give the Explorer no header of its own.
Both boxes are launchers of the host's Search panel (site.md "Search", Work Tracker 1574), never an inline search.

The Details view is a table to assistive technology, following the WAI-ARIA sortable table pattern: a table named
"Folders and <kind>" (folders and plans), a header row of column headers (Name, Type, Comments, Access, Size,
Created, Updated, and the ⋯ column, named Actions for a screen reader and blank on screen), each holding its sort
button, the sorted one carrying `aria-sort`; then a row group of one row per folder or item, its name cell the row's
header and every other a cell. A column hidden at the pane's width is hidden from both its header and its cells.
Its rows are windowed, so each says where it stands (`aria-rowindex`, the header row being 1) and the table how
many there are (`aria-rowcount`: every row while the list is whole, -1 while more are still to load). Nothing on
screen changes: the roles sit on the same grid of boxes.

Creating is aware of where the person came from: New from liveplanner makes a Plan, from livediagram a
Canvas, and so on. On liveworkspace.app in no app, New (the hero's and the pane's
Create) is a menu of every app's kind, each with its logo and its app's name; New Folder sits beside them where the
view takes one. Words about the person's whole collection follow the list, which holds every app's: they are **files** ("12
files", "Keep your files safe"), and the hero asks "what are you working on today?"; words about one item keep its
app's kind. In no app, where New offers every app's kind, the Explorer's own sentences say **files** too (the
Default Folders dialog, Use as Default, a folder's Delete words), never the kind of the app New would make by default;
what one app makes or keeps keeps that app's word (an import's line, Offline's tile). Help follows the same rule:
in no app the view Help button and the help in Search are liveworkspace.app's own
Explorer articles (site.md "Help": the overview, Folders, Teams, Moving Work, Sharing Across Apps and Guest or
Account), never one app's, which would speak of its kind alone; the Share dialog's help is always the item's own
app's. It goes to the app's new-item route, where the app creates the Durable Object and
registers it in the index in one step, then opens it.

An empty folder says "Add a <kind> or a subfolder", so its New is a menu of both, New <Kind> (each app's kind in no
app) and **New Subfolder**, as the header's Create is. A team's empty Files tab ("No team <kind>s yet") does the same
with **New Folder** (Work Tracker 1659), as its header's New menu does at every size, a phone's one-row toolbar
included: the folder is made in the team's space, at its root, and shows in place with its name ready to type, so a
team's folders are made from the team's own page. Both offer it to everyone who can add to the team (its admins and
members); a team the person is not in shows its not-found card, with no New at all. **Every empty state's New is the
Create menu** (Work Tracker 1784, owner 2026-12-13: "this should have offered me the options in the Create Dropdown,
not just default to livediagram"): it reads **New** with a plus and a chevron, never "New Canvas", and opens the very
rows the pane header's Create opens in that place, in the same order and groups: every app's New on liveworkspace.app in
no app, the app's own New in an app's Explorer (`?from=<app>`), New Folder or New Subfolder wherever the header offers
it (My Work's Files, a folder, a team's Files), then New Project. It is drawn from the header's own source
(`NewItemButton` with `alwaysMenu`, over `CreateMenu` and `NewChoices`), so the two lists can't drift. The same goes for
Nothing on Home's New and for Recently Changed's empty card, on Home and on a space's Dashboard: New Folder is left out
there, as on Home's header (what it makes lands in My Work's root, or the team's), the rest as the header's Create. The pane header's Create is a menu wherever it makes an item, even where folders don't apply (Recent, Search,
Home's header): there it holds New <Kind> and New Project only. In Offline it holds the app's New, kept Offline in
the open local folder (or Offline's root), where the host can make one there (`ThisBrowserHost.create`), then New
Folder or New Subfolder and New Project; where the host can't, it makes only a folder and is one button.

**Every empty folder, in every space, is the one empty state** (owner on PR 2765, 2026-12-15: "Empty folder UI is
unacceptable here"). A team's folder, My Work's and Offline's alike, and Offline's empty root, draw the shared
`EmptyPane` over `@liveworkspace/ui`'s `EmptyState`: centred, the open folder glyph (Offline's root: the browser glyph),
its title, one helpful line, then **New**, the Create menu above. Offline's folder reads **This folder is empty**, "Add a
<kind> or a subfolder to organise your work."; its New makes the app's kind kept Offline in that folder, and New
Subfolder. A host that can't make one there offers **New Subfolder** alone, as the primary button. Anything else is a
quiet text link under it, never a second button beside New: Offline's empty folder has **Delete Folder** there (it is
also on the folder's ⋯, on its sidebar row and its card, as an account folder's delete is), and Offline's empty root
**Go to My Work**. No view says it is empty in a bare grey line.

#### The New menu's rows

Every New and Create menu (`NewChoices`, in a `PortalMenu` with `create`) is one list of full-width rows, about 280 px
wide, the same in every app's Explorer and on liveworkspace.app (Work Tracker 1678). Each option is a row (8 by 10 px
padding, 8 px corners, a 12 px gap):

- **A tile**, 32 px with 8 px corners, tinted in the app's accent (`BRAND_APPS` lockup accent: 10% in light, 18% in
  dark) and holding the app's real logo (`BrandMark`, 18 px). New Folder and New Subfolder wear a slate tile with the
  folder glyph.
- **The name** ("New Canvas", "New Knowledgebase", "New Subfolder"), 13 px semibold, over **a line**, 11.5 px and
  muted. Both may wrap and neither truncates; at 280 px every name and line holds one line.

The lines say what the option makes, or, where it matters more, where it lands:

| Option                        | Its line                                                                                                                                                                                                                                                                                                                                                                    |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| An app's New                  | The app's (`APP_LINES`): livediagram "Diagrams, flows and whiteboards", liveplanner "Boards, sheets and forms", livedocuments "Decks, articles and infographics", livedesign "Graphics, photos and 3D", livehuddle "Rooms for calls and huddles", liveknowledge "Pages your team can search", livesites "Websites from your work", livemanage "Catchups, notes and reviews" |
| An app's New, in a team       | "Shared with everyone in the team"                                                                                                                                                                                                                                                                                                                                          |
| An app's New, without folders | "Saved to My Work", by the space's name (Recent, Search, Home: what is made there lands in My Work)                                                                                                                                                                                                                                                                         |
| New Subfolder                 | "Inside this folder" (a folder, or a team's folder)                                                                                                                                                                                                                                                                                                                         |
| New Folder at My Work         | "Keep files together"                                                                                                                                                                                                                                                                                                                                                       |
| New Folder in a team          | "A folder the whole team sees"                                                                                                                                                                                                                                                                                                                                              |
| Upload Files                  | "Photos, PDFs or any other file" ([Files](#files))                                                                                                                                                                                                                                                                                                                          |

**An app with two ways to make** (`APP_CREATE_VARIANTS`, Work Tracker 1824): livehuddle's New is two rows, its app tile
on each: **Create a Space** (its own line) and under it **Start a Meeting**, "A video call grid, no Space to build"
(livehuddle's [Meetings](../../../../livehuddle/docs/specs/012-collaboration/meetings.md)). The second row's pick hands the
host `onCreate(placement, app, 'meeting')`; livehuddle's Explorer opens `/new?as=meeting` with the placement, and
liveworkspace.app's opens the same on livehuddle's address (`newItemHref(app, placement, variant)`). Every other app keeps
its one row.

Where New offers every app (liveworkspace.app in no app, `createChoices`), each app's row keeps its app's line in every
place, since six rows all saying "Saved to My Work" would no longer tell the apps apart; New Folder's line still says
where. The order is the apps', then New Folder or New Subfolder, then Upload Files, then a hairline, then New Project.

Each row is a `menuitem` named by its name alone, its line its description (`aria-describedby`). The arrow keys, Home
and End move through the rows (New Project included), as every `PortalMenu` does. Pointed at, a row takes a slate
wash; pressed, a deeper one; focused from the keyboard, the wash and a brand ring inside its corners; dark mode draws
each on slate-800 and slate-700. On a phone (under `sm`) the menu rises as a bottom sheet instead, over a dimmed page:
a grab pill, the menu's name ("Create", "New") as its heading, and the same rows, 52 px tall; a tap on the dimmed page
or Escape closes it.

#### New Project in every New menu

Every New and Create menu the Explorer opens, in every app's Explorer and on liveworkspace.app (the hero's New, the
pane header's Create, an empty folder's New), ends with **New Project**: a whole project, a file in each app, made and
connected at once by liveworkspace's Start a Project (`/kits`, [../010-site/site.md](../010-site/site.md) "Start a
Project"). It is one row like the rest, under a hairline (`NewProjectItem`, Work Tracker 1678): ringed in a kit's apps'
colours (liveplanner, livediagram, livedocuments, livehuddle) over a faint wash of them, it holds those four apps'
real logos in a 2 by 2 grid in its tile's place (`KitGrid`, 34 px square: each logo white on its app's colour), then
**New Project** over "Connected files across many apps" (owner, 2026-12-19, Work Tracker 1992), which may wrap and never truncates,, then a chevron at its end.
Pointed at or focused, the wash deepens and the chevron steps on (still under reduced motion, but for the wash); focus
also draws the ring. It is a link, so it opens in a new tab like any. A New that makes the kind alone, with no menu,
offers none. Home's Start a Project bar keeps the overlapping logos (`KitMarks`).

#### The way back

A page below another (a folder, Recent) leads its title with **Back**, the back bar's
chevron (`BackChevron`, back-bar.md "The header chevron"), and has no breadcrumb row (owner, 2026-12-01; again for a
folder under its space's head, owner, 2026-12-15: "I never asked you to add a breadcrumb"). Back opens
the level above, always, never the browser's history (owner, Work Tracker 1634: it did the browser's Back, so a folder
reached by a link, a search or another app went back there rather than up): a folder's parent folder, and from a
top-level folder its space's root (My Work, the team's page, Offline); Recent's Home. Each step up is an ordinary
navigation, a new entry in the browser's history as a click on a folder is, so the browser's own Back still returns
the way the person came, one step at a time. Every pane with a level above (a folder, Recent, Offline's folders)
reads it from its own crumbs (`PaneHeader`'s `up.onClick`). A top level (Home, My Work, a team's page) has none. The
editor's side panel keeps its back bar.

#### The page's width

The Explorer is an app, not a reading page, so it fills the window at every width (Work Tracker 1568): no centred
column, no cap. The header runs edge to edge with the page under it, the sidebar (16rem) is pinned to the window's
left edge under the header's logo, and the pane takes everything to its right. Before, the whole page sat in a
centred 80rem (1280 px) column, so a 2560 px monitor showed it in half the screen with the sidebar floating mid-page.
One rule in one place (`ui/classes.ts`'s `EXPLORER_MAIN`, which the skeleton shares so nothing jumps).
The page keeps the scrollbar's gutter whether a view scrolls or not (`scrollbar-gutter: stable` on the Explorer's
page, the site's `app/explorer/explorer.css`), so moving from a long view (Home, Usage) to a short one (Inbox, an
empty folder) never slides the header, the search and the bottom bar sideways where scrollbars take room.

The pane is a size container, and what is in it follows the pane's width, not the window's (the sidebar takes its
share):

- **Cards** (a folder's Cards, Offline's folders, the skeleton) add columns as the pane widens (`CARD_GRID`): two
  below 40rem (a phone, a small window), three from 40rem, four from 64rem, five from 84rem and six from 104rem. So a
  1280 px window shows three, 1440 px four, 1680 and 1920 px five, and 2560 px six. A card's picture keeps its height,
  so a wider card shows more of its picture's letterbox, never a taller card.
  Under the name, a card's badges (Private, Shared, Made by AI, its folder) and its time sit on one line while they
  fit; on a narrow card (two across on a phone) the time moves whole to the next line rather than being cut ("20 SECS
  A…").
- **The Assets tab's tiles** (Images, Shapes and a space's Library items) do the same on their own steps:
  the Gallery from two to six across, shapes and items from two to eight.
- **Home** is one column below 60rem, and from there a main and a side column, the main column 8 of 12 parts and from
  120rem 9 of 12, with Continue and Pinned as one row over them while they head the two ([Home's layout](#homes-layout)).
- **Lists** (Details, Shared With Me, Invites, Inbox's list) run the pane's width up to a 1920 px window, as
  Linear's and Drive's do: their name column takes the room and the Details view shows more columns as it widens.
  From 72rem the Details view's data columns widen too (Type 8.5rem, Created 8.5rem and so on), so "Knowledgebase"
  or a full date shows whole while the name still has the most room. Past a 100rem pane (a 2560 px monitor) a list
  stops at 88rem (`WIDE_LIST`), so a row's columns stay near its name. The **Trash** runs the pane's whole width at
  every size (owner, Work Tracker 1913: "It'd actually help if it used all of it because it fit more on the screen"):
  its Card View adds columns as a folder's Cards do, and its Details View's table widens with the pane.
- **A team's People** fills a wide screen the same way (owner, Work Tracker 1997: "the people page on a team or
  space only uses a small amount of width on a widescreen monitor, like trash did recently"): no cap, the invite
  field and the list take the pane less the side cards (20rem, beside them from a 56rem pane), and the members and Waiting
  to Join stand in columns (`ROW_COLUMNS` in `ui/classes.ts`): one below an 80rem list, two from 80rem and three from
  130rem. The rule
  follows the list's own width, not the pane's (the list is its own size container), so People, which gives its
  side cards their room, turns two columns once its list reaches 80rem (a 1920 px window) and three at 130rem;
  a row keeps its name, Role, Added and ⋯ menu together, and the column heads (Name, Role, Added) stand over each
  column. So a 2560 px monitor shows two columns of members rather than one thin column with empty space beside it.
- **The rest of a space's and an organisation's pages** run the pane's width too: a team's Dashboard, Files,
  Assets, Courses, Trash, Usage and Audit Log, and an organisation's People, Teams, Billing, Audit Log and Join
  Requests (their tables' columns take the room). Only what is read keeps a measure: the Inbox's open message (48rem,
  centred in its reading pane), and lines of prose (Offline's note) stop at about 70 characters.
- **Home's hero** runs the pane's width: its words on the left, the tiles under its Help and close at the right
  edge. Its backdrop's drawing is pinned beside the words (it shows once the hero is 80rem wide), and its stamps
  (livediagram's title block, livehuddle's LIVE · 5 HERE) to its bottom right corner, with the tiles. From 100rem
  the tiles' column widens to 44rem (an app's four stand in one row, no app's seven stay three to a row with the seventh centred, wider), so
  the band between the words and the tiles is not left empty; the tiles' names stay at their small size in every
  column.

A phone and a window narrower than `sm` are unchanged: the sidebar is the drawer and the pane is the screen less its
16 px sides.

#### The first load fans in

The first time the Explorer shows its content in a page session, what it shows fans in from the top (owner,
2026-12-14, Work Tracker 1830: "like a fan down like cards have in liveplanner"), with liveplanner's board header
entrance ([plan-board.md](../../../../liveplanner/docs/specs/026-plan/plan-board.md) "The header arrives laid out,
then fans in"):

- **The motion.** Each piece fades up from 6 px low at 97% scale (the shared `dialog-in` keyframe) over the `micro`
  motion token (150 ms), eased `cubic-bezier(0.16, 1, 0.3, 1)`, one beat after the piece before it. Transform and
  opacity only, so nothing moves the layout and nothing is measured off its place.
- **Home's and a space's Dashboard: the widgets.** On a 25 ms beat (the board header's), in reading order: the Edit Layout row (Home's while the
  hero shows, and a space's below `lg`, where it is not up in the tab bar), Home's top row while it has one (Continue and
  Pinned, or their placeholders) as one piece, then the widgets row by row
  across the columns (Home: main then side; a space: left to right), and a space's stats row first. It plays as the
  dashboard is first drawn, its panels with their loading looks if the read is still out: what fills them later
  simply appears in them.
- **Files: the folder and file tiles.** On the shared 10 ms cascade beat, folders then files in the order they are
  drawn: the Cards grid left to right and down, the Details rows (and Shared With Me's) top to bottom. It
  plays when the whole list has arrived (folders and files together), never on its loading placeholders.
- **The cap.** The delay stops at the shared cascade cap (`--motion-cascade-cap`, 100 ms), so however big the folder,
  the last tile lands by 250 ms; everything past the cap arrives together with it.
- **Only once.** The first view the Explorer opens on claims it, when its content first draws; nothing fans in after:
  switching to another view or a space's tab (Dashboard, Files, Assets, Trash, Usage), opening a folder, Back, a sort,
  a filter or Which apps, a view's layout switched, a list read again after an edit, and items that arrive later
  (another tab, the next page, a scroll) all show at once. A first view with nothing to fan (the Inbox, an empty
  folder) still uses it up. A sort, a filter, Which apps or a layout switched while the fan is still playing ends it:
  the list drawn the new way is simply there (`useEndFanInOnChange`). Leaving the Explorer for an item and coming back in the same page session plays nothing;
  a reload is a new page session.
- **Reduced motion** (the system setting or the in-app Reduce motion): nothing fans in; everything is there at once.
- **Built once**: `useFirstLoadFanIn` (`ui/first-load.ts`) marks the view's root `data-fan-in` for 600 ms from its
  first draw, without a render; `explorer.css` gives the marked pieces the animation, and the shared stagger utilities
  in `@liveworkspace/tailwind-config` (`.stagger-enter` with `--stagger-i`, and `.stagger-children` for a list's
  children) give the beat and the cap, as in every app and the site.

#### Home's layout

Home is a dashboard under its hero (owner, 2026-12-01, the approved Home redesign; it replaced the week-at-a-glance
timeline and rail of 2026-11-24):

- **The hero heads the pane, beside the sidebar**, not across the page above it: the sidebar runs from the header
  down, and the hero is the first thing in the pane, a rounded panel from `sm`. On a phone, where the sidebar is the
  drawer, it is a band flush to the screen's edges, as before. Its own layout follows its width, not the window's
  (a container query, `@4xl`, 56rem): the tiles stand in its right column once it is that wide, and under the search
  field below it.
- **Two columns**: a wide **main** column on the left (8 of 12 parts, 9 of 12 from a 120rem pane, a 2560 px window) and
  a narrow **side** column on the right. Every widget sits in one of them in the person's order, **Continue** and
  **Pinned** like any other (owner, Work Tracker 2086: "people might choose to put them in different places or not show
  them at all"). At first main holds Continue and Recent, and side holds Pinned, Inbox, Live Now and Most Used. Each
  widget has a **wide** and a **narrow** look and takes the look of the column it is in.
- **The top row.** While Continue heads the main column and Pinned heads the side column, as they do at first, the two
  are drawn as one row over the columns, Continue 7 of 12 parts and Pinned 5, sharing one height. It is only how that
  arrangement is drawn, never a place of its own: move either, put another widget over one or remove one, and the
  columns simply run from the top. Put them back and the row is back.
- **Equal heights, no gaps.** In the top row Continue fills to Pinned's height (its preview takes what is left). The
  columns run on their own, so a short widget never leaves a gap beside a tall one, and they end level, the last panel
  of the shorter one reaching the bottom (Recent instead, where Continue or Pinned is last: it fills the room with files,
  and they would only stand in it).
  Recent is the elastic one: it shows the whole rows of cards (or rows, narrow) that fit the height the other column
  gives it, never a cut card, and at least two rows (four in its narrow look). A column the person emptied (owner's
  choice A) is left out and the other column takes the full width; under the top row, what counts is what is left below
  it.
- **One column** below a 60rem pane (a tablet, a phone, a narrow window): the top row's Continue and Pinned while there is
  one, then the main column's widgets, then the side column's, in the person's order, each in the look that suits the width (wide from 40rem,
  narrow below). On a phone Continue is compact (its preview over its words, the runner-ups left out), Pinned is a 3
  by 2 grid of small tiles, and Recent is rows.
- **Left off Home**: Shared With You Recently (it lives on Shared With Me) and Spaces (the sidebar lists them). New's
  items are not a section: what was made lately counts as activity for Continue and Recent.
- **A hidden hero stays hidden from the first paint** (Work Tracker 1833). Its close is the host's synced setting (an
  account's `homeBanner`), or this browser's own choice for a guest. A host that reads the setting after the Explorer
  opens (liveworkspace.app reads an account's settings once the person is known) would otherwise draw the hero for a
  frame and fold it away, shifting Home under the person. So the Explorer keeps the host's last word per app and person
  in this browser and paints with it until the setting is read. A device that has never read the setting shows the
  hero, the default. Every place that changes the setting updates what this browser keeps too
  (liveworkspace.app's Settings, and an editor's synced preferences, through `@liveworkspace/explorer/hero-memory`), so
  a banner turned back on never paints hidden and unfolds on the next load. liveworkspace.app's **Finish setting up**
  card is kept the same way, per account, so it is on Home from the first paint rather than arriving and pushing Home
  down.

#### What you can make, on Home's hero

Home's hero shows **what the app makes**: four small pictures, one per kind of work, each drawn in its app's brand
colour with its name under it (`WorkKinds` in `@liveworkspace/explorer`, fed per app from its `WORK_KINDS`; the
pictures are `@liveworkspace/ui/work-art`, the same miniatures every help centre draws a product's work with). They
follow the app the person came from, as New does, though the list holds every app's items: in an app, that app's
four. In no app it shows one per app, that app's first kind in that app's colour, named by the app's kind (Canvas,
Plan, Document, Design, Space, Knowledgebase, Site). Every app's set has the same layout, size and spacing: from `lg` up
the tiles stand two by two in the hero's right column; below `lg` they sit under the search field, four across, a
phone included (smaller there, so the hero stays short), inside the page's 16 px gutter; only where the hero is too narrow
for four (a 320 px phone, or a 640 px window with the sidebar open) do they stand two by two there as well. No app's set keeps the same
tile: a tighter 4 px gap and 11 px names below `sm` so the longest name holds one line on a 390 px phone, and three to
a row, each tile the same size, its name centred under its picture. A last row is never one tile alone (seven, as
before livemanage): Start a Project then leaves its bar under the grid and fills that row beside the seventh, a card as tall
as the tiles, its marks and chevron over its name and line (Thomas, 2026-12-29); a last row of two stands centred
(`allLayout`). **A name never breaks mid-word** (Work Tracker 2201: "Whiteboar", "d" on an iPad): it fits on one line,
wraps between its words, or, one long word, breaks where its two words meet (White, board; Knowledge, base; Info,
graphic), its text and accessible name staying whole. The hero's own width decides the tiles' size, never the window's,
since the sidebar takes its share: below 29rem of hero every set has the tighter gap and padding and 11 px names. Tiles
in a row keep one height. A test holds every name to the narrowest tile, so a new kind with a longer one fails until it
is given its break. The same set shows on a first run, in the welcome's hero. A tile's tooltip ("New
Canvas in livediagram", on hover or keyboard focus) opens below the tile, and above it only when there is no room
below, so it never covers the What You Can Make heading over the tiles (Work Tracker 1757).

A bar sits under the tiles, in an app and in no app, the grid's full width and 44 px tall, far shorter than a tile:
**Start a Project**, to liveworkspace's `/kits` ([../010-site/site.md](../010-site/site.md) "Start a Project"). Its
icon is a kit's apps' marks stacked (liveplanner, livediagram, livedocuments, livehuddle), then its name over the line
"Connected files across many apps", as in the New menus (`NewProjectItem`), and a chevron. It
wears the tiles' border and surface, and the tiles' hover.

Each tile opens the app's start on that kind's category, **before anything is made** (Work Tracker 1617): it is a
link to the app's own New route with the start's category (`/new?category=<id>`, after `mode=<mode>` where the kind's
start is another mode's than the app's first, then `&card=<id>`, the start's card the kind stands for), on the app's address (the host's `startHref`; without one, the host
app's own `/new` on the same origin and another app's on that app's site). `/new` then shows the editor's start on that
category over the editor's header and ground, with nothing made: the person picks a template or the blank there, and
only then is the item made, as `/new` makes a blank, and the pick made on its first tab by its own start, exactly as a
pick there would be (`StartFirst` and `handStartChoice` in `@liveworkspace/workbench/components/start/start-first`).
The start opens on that category with the kind's card **pointed out** (Work Tracker 1831): drawn as a focused card is,
its border and ring in the start's accent, and scrolled into view, so two kinds sharing a category (livedocuments'
Article, Slide Deck and Infographic under Blank Pages; livedesign's Logo and Wireframes; livehuddle's offices) each land
on their own card, not on the same page. It stays pointed out until the person picks another category or searches
(`startFirstCard` and `StartFirst` in `start-first.tsx`, drawn by the shared `StartCardGrid`). Back, or the start's ×
where it has one, returns to Home with nothing made. A Community tile on that start goes to its copy, as it does in
the editor. A link that already says what to make (`?template=`, `?blank=1`, `?start=blank`, liveknowledge's
`?structure=`) is made at once, as before.

**Hover is calm** (owner, 2026-12-12, Work Tracker 1755: the old hover, a jump, a ring in the app's colour and a heavy
coloured shadow, was "awful and tacky"). A tile, and the Start a Project bar with it, never moves and never takes the
app's colour: on hover its border darkens one neutral step and a soft neutral shadow settles under it, and the
picture brightens a touch, over `duration-micro`; the bar's chevron darkens. Pressed, the shadow
goes and the surface dims a step, so a press reads at once, a touch included (touch screens get no hover, only the
press). Keyboard focus is the Explorer's one ring (`FOCUS_RING`, the host's brand outline 2 px off the edge), never the
app's colour. Dark mode follows with its own neutral steps. The classes are the package's (`WORK_SURFACE`,
`WORK_LINK`, `WORK_ART_LINK` and `WORK_CHEVRON` in `hero/work-kinds.tsx`), so every app's Home and the browser
extension's new tab draw the same tiles. The pictures are static SVG drawn in the page's light or dark look; nothing
is fetched to draw them. They took the place of each app's fan of template previews (`heroArt`, from the apps' hero
manifests), which differed in number and kind from app to app, showed only on a wide screen, and showed nothing
in no app.

| App           | Its kinds, the start category each opens (`/new?category=`) and the card it points out (`&card=`)                                                                                    |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| livediagram   | Flowchart (Processes, `flowchart`), Mind Map (Brainstorming, `mindmap`), Whiteboard (Draw mode's Recommended, `whiteboard`), Workshop (Workshop mode's Recommended, `blank-session`) |
| liveplanner   | Board (Boards), Sheet (Spreadsheets), Dashboard (Dashboards), Form (Forms): a category each, so no card                                                                              |
| livedocuments | Article (`blank-article`), Slide Deck (`blank-slide-deck`) and Infographic (`blank-infographic`) under Blank Pages, Poster (Events, `event-poster`)                                  |
| livedesign    | Logo (`blank-logo`), App Wireframe (`blank-wireframe-phone`) and Web Wireframe (`blank-wireframe-browser`) under Blank Pages, Photo (Photos, `photo-edit`)                           |
| livehuddle    | Virtual Office (`virtual-office`), Team Pod (`team-pod`) and Coworking Space (`coworking-space`) under Office, All-Hands Hall (Events, `all-hands-hall`)                             |
| liveknowledge | Knowledgebase (Company), its Company Wiki's group: one kind, so no card                                                                                                              |
| livesites     | Website (Blank Pages, `blank-wireframe-browser`), then Landing Page (`landing`), Portfolio (`portfolio`) and Blog (`blog`): a category each, so no card                              |
| livemanage    | Person (`blank-person`): one kind, so no card                                                                                                                                        |

livemanage has one kind too, the Person (`blank-person`): a file is always the same work, about somebody else.

liveknowledge has one kind, the Knowledgebase: every knowledgebase is the same kind of work, its structures only
differ in their first pages, so it opens the start once, on the group of its best known structure (until Work
Tracker 1831 it showed four structures, Company Wiki, Team Handbook, Engineering Handbook and Runbooks, four tiles of
the same article miniature). livesites's kinds are what people most often build, a blank website first: each drawn as
its own page (a site is a set of routes, each a wireframe page at Desktop, Tablet and Phone). In no app the set is one
tile per listed app, eight today, on a grid of six half-columns where each tile takes two (`grid-cols-6`, each tile
`col-span-2`): three, three, then two centred, at every width.

**The tiles follow Which apps** (owner, 2026-12-14, Work Tracker 1831). On All Apps the set is the one above, one per
app. With apps ticked in the header's Which apps, the tiles come only from those apps, from one ranked list of each
app's **best blank options** (`BEST_BLANKS` in `hero/work-kinds.tsx`, each an entry of the app's `WORK_KINDS`):

| App           | Its best blank options, best first                        |
| ------------- | --------------------------------------------------------- |
| livediagram   | Flowchart, Whiteboard, Mind Map, Workshop                 |
| liveplanner   | Board, Sheet, Form, Dashboard                             |
| livedocuments | Article, Slide Deck, Infographic, Poster                  |
| livedesign    | Logo, Web Wireframe, App Wireframe, Photo                 |
| livehuddle    | Virtual Office, All-Hands Hall, Team Pod, Coworking Space |
| liveknowledge | Knowledgebase (its Company Wiki start)                    |
| livesites     | Website, Blog, Landing Page, Portfolio                    |
| livemanage    | Person                                                    |

Each list puts first what most people start with, then the option least like it, so an app's two best are two
different kinds of work (a Flowchart and a Whiteboard, not a Flowchart and a Mind Map). liveknowledge has one: every
knowledgebase is the same kind of work, the structures only differ in their first pages.

At least four tiles always show, shared as evenly as the lists allow, best first: the picked apps take turns, each its
next best, until four are taken (six when five apps are ticked, so each has one, laid three over three as All's).
One app ticked shows its four; two show two each (livediagram and livedocuments: Flowchart, Whiteboard, Article,
Slide Deck); three show two of the first and one of the others. An app whose list runs out gives its turns to the
other picked apps (liveknowledge and livediagram: Knowledgebase and three of livediagram's). Only when the picked apps
together have fewer than four (liveknowledge alone) do other apps fill the gap, with their best option each in the
Which apps list's order (Canvas, Plan, Document), named by their app's kind as on All Apps. These **extras** come last,
and the heading's row says so on its right: **+3 from other apps**, quiet and on the heading's one line, so the set
never moves. Each extra's hover card and name say which app it opens in ("New Canvas in livediagram"), as every tile
of a mixed set does; a set from one app alone says only "New Flowchart". The tiles are worked out from the picked apps
as the page draws, so they change the moment the list is ticked, and the grid keeps its four tiles (or All's seven), so
nothing jumps. Start a Project stays under the tiles, unchanged.

livehuddle's kinds are its four Spaces, in Popular's order: with Blank Space they are its whole catalogue
([templates by mode](../../../../livehuddle/docs/specs/007-editor/templates-by-mode.md)), and Blank Space is what the
hero's New Space makes. Each is drawn as its floor plan seen from above, its rooms and furniture as the template lays
them out, with a few people's avatars in it (an office of rooms either side of a corridor, a pod's desks beside its
team board, an open floor with phone booths, a hall's rows facing a stage). livehuddle's editor tests that each of
its kinds names a template its `/new` opens (`apps/editor/lib/explorer-work-kinds.test.ts`), so a kind never falls
through to a Blank Space.

#### Each app's backdrop, on Home's hero

The hero's words, pills, search and tiles are the same in every app; the **backdrop** behind them tells the apps apart
(`HeroBackdrop` in `@liveworkspace/explorer`). It follows the app the person came from, though the list holds every
app's items; on liveworkspace.app in no app the hero keeps the dotted band. Which backdrop is whose, the heading's face and the
textures' measures are one theme (`@liveworkspace/explorer/hero-theme`, `APP_BACKDROP`), which every editor's start
header reads too ([The start header](#the-start-header-wears-the-same-theme)).

| App           | Backdrop                                                                                                                                                                                                                                                                                                                             |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| liveplanner   | **Board lanes**: four lanes run the band's full height, alternate ones a shade deeper, named at the foot from `md` with their counts ("TO DO · 4", "DOING · 2/3", "REVIEW · 1", "DONE · 12"); in the gap between the words and the tiles a card is mid-drag, tilted, over the dashed slot it will drop into. Picked in October 2026. |
| No app        | **Dots**: the brand-tinted band with a dot every 22 px, and a soft brand glow in dark.                                                                                                                                                                                                                                               |
| livediagram   | **Blueprint**: engineering paper, a fine 24 px grid with a heavier line every five squares, crop marks in the band's corners, a dimension line in the gap between the words and the tiles, and a drawing's title block ("HOME · SHEET 1 OF 1", "1:1") in the bottom right. Navy in dark.                                             |
| livedocuments | **Typesetter**: warm paper with an 8 px baseline grid, the heading set in serif, and a large pilcrow (¶) behind the tiles' edge.                                                                                                                                                                                                     |
| livedesign    | **Shape kit**: a few bold primitives placed like a composition in progress: a circle (selected, with handles) and a square turned on its corner in the gap, a triangle beside the pills, a quarter disc in the bottom left and a ring in the bottom right.                                                                           |
| livehuddle    | **Huddle**: a room's voice: rings every 28 px spread from the band's top right corner, fading into the paper as they go; in the gap a round table seen from above, its seats taken and the one speaking ringed, a speech bubble over them, and a pill in the bottom right ("LIVE · 5 HERE").                                         |
| liveknowledge | **Tree**: plain paper with an index's two ruled hairlines down the left edge; in the gap a page with three pages under it, joined the way a page tree joins them. The heading keeps the page's own face. In a start header: the paper, and the page with two under it in the gap.                                                    |
| livesites     | **Columns**: a site's layout grid, its columns a faint wash with the gutters left as paper; in the gap the same page at its three breakpoints, Desktop over Tablet over Phone, cascading down, joined down the left by a dashed cascade line, as a larger breakpoint's style cascades to the smaller ones.                           |
| livemanage    | **Timeline**: one person's timeline, a rail with a record at each point, most of them gold and a performance entry blue; the gap holds its cards, drawn without a word in them.                                                                                                                                                      |

The textures (dots, lanes, grid, baseline grid, rings, columns) and the corner pieces run the band's full width at every size. The pieces
drawn in the gap between the words and the tiles show only from `xl`, where that gap is wide enough that they never
touch the words; the title block, the triangle and the huddle's pill show from `lg`. The serif heading is the system's serif (`ui-serif`,
Georgia, Times New Roman), so no font is fetched for it. Every backdrop is static SVG and CSS in the brand ramp, with no
motion and nothing fetched; it is hidden from screen readers and takes no pointer events.

#### The start header wears the same theme

Every editor's start panel (each product's start spec, "The header band") draws its header over the app's own
backdrop, redrawn at a header's height (`StartHeaderBand` in `@liveworkspace/workbench`): the same texture at the
same measures (the huddle's rings at half their pitch, to fit), the corner pieces, and one gap piece (the dragged card, the dimension line, the pilcrow, the selected
circle, the round table), with a title mark before the title holding the motif as one glyph and the title in the
hero's face (`startHeadingFace`: serif for the Typesetter). It reads the theme, never the hero's art: the hero paints
in the brand ramp under the chrome's light or dark class, the start header in the start palette (the app's own
light or dark colours, never the tab's theme). The no-app dots are no app's, so no start header shows
them. No piece's edge crosses the words: the planner's lanes give the title and its line a lane of their own, the
others under the search and the corner's buttons (liveplanner's start-panel.md, "The words keep one lane").

Dialogs that are an app's main screens (Automations, Share) wear the same band as a header of their own, in the brand
ramp and at the start header's height, mark and title: [The dialog hero header](./dialog-hero-header.md).

#### Home's dashboard

Under the hero, Home is one dashboard (`HomeDashboard` in `@liveworkspace/explorer`, its parts in `explorer/home/`):
widgets the person arranges, Continue and Pinned among them. The same in every app's Explorer and on liveworkspace.app;
the editors' panel draws this very dashboard, from the same layout ("The editors' panel: Home's dashboard" below), and a first run shows
its starting points in its place, as it does for the rest.

Each panel (`home/DashPanel.tsx`) sets its heading 16 px in from its top edge, as from its side, the rhythm a space
Dashboard's cards keep ("A space's Dashboard" below), so Home's widgets and the dashboards' line up wherever they sit
together, as in the editors' panel (Work Tracker 1868).

**Each item shows once**, in the first section that claims it. The order of claims goes by which widgets are on Home,
never by where Continue, Pinned or Live Now sit:

| On Home             | Claims, first to last                                                                                    |
| ------------------- | -------------------------------------------------------------------------------------------------------- |
| Continue and Pinned | Pinned keeps every pin; Continue (and its runner-ups) the latest not pinned; Live Now; the rest in order |
| Continue, no Pinned | Continue the latest, a pinned one too; Live Now; the rest in order. Pins claim nothing                   |
| Pinned, no Continue | Pinned keeps every pin; Live Now; the rest in order, the latest item now free for Recent                 |
| Neither             | Live Now; the rest in order. Everything pinned or latest can show in Live Now, Recent or Most Used       |

"The rest in order" is the other widgets in the person's order (the main column top to bottom, then the side column's). Live Now is the one widget about right
now, so it claims before Recent and Most Used: an item edited in the past hour that the person also opened lately shows
in Live Now ("Sam edited 4 min ago"), not in Recent. Recent and Most Used then leave out whatever Continue, Pinned or
a widget claiming before them shows, and each widget fills to its size from the next items in its own order (one
Live Now has no room for falls to Recent). The Inbox lists messages, not items, and is
not part of it. The rule is one pure function (`homeDashboard`, `home/dashboard.ts`), run once per change of its
inputs, never per render; a CPU-time guard keeps it linear.

##### Continue

The one thing the person was last on.

- **Which.** The item they last opened or made, whichever is later (an item made and never opened counts from when
  it was made): from Recent's first page and New's items (`newest`), both in Home's one read, and Offline's opened
  items where the Explorer reads them. A pinned item is never Continue's while Pinned is on Home: it is one click away already.
  Most Used's items come with Recent's page: one the person edited but never opened has no open to date, so it is no
  Continue or Recent candidate by it.
- **The card.** Its real preview (the host's thumbnail, `renderThumbnail`) large on the left, filling the panel's
  height; on the right its kind and app ("Canvas · livediagram", the app's mark before it), its name, where it lives
  ("Design Team"), when it was opened or made ("Opened 12 minutes ago"), and who is in it now: the people in its
  live call ("Priya and Sam are here", their faces over the preview's corner), or else who edited it last when that
  was someone else or an agent, from Live Now's read ("Edited by Priya 5 minutes ago", her face; "Edited by Claude
  Code for you 2 minutes ago"), named as Live Now's rows name them (below). **Continue** opens it. The tab the person
  was on is not kept anywhere per person today, so Continue opens the item as any open does (its editor's own last
  tab in that browser), and the card says nothing about a tab. Its ⋯ menu is the item's.
- **Before that.** Up to three runner-ups under it on a pane at least 72rem wide, the next items by the same rule
  (pinned ones skipped), each a small row with its thumbnail, name and when, under a rule and with no label of their own (owner 2026-12-01).
- **Its looks.** In the top row and the main column its preview stands beside its words. In the narrow side column, and
  in the editors' panel's top row, the preview stands over the words at a wide picture's proportions, the name cut with
  an ellipsis and said whole on hover. Outside the top row the preview keeps those proportions (16:9) however tall the
  panel is stretched. The runner-ups show in the top row and the main column only.
- **Nothing to continue** (nothing opened or made yet, or only pinned items): in the top row the panel is left out and
  Pinned takes the row's width, except while arranging. Anywhere else, and while arranging, it draws its empty panel
  (below), so its place holds and it can be moved.

##### Pinned

Up to six items the person chose (`PINS_MAX`), in their order, as tiles with a preview.

- **A tile** is the item's preview with its name (the app's mark before it) under it; the whole tile opens the item.
  A pinned item in a live call, or edited by someone else in the past hour, wears a small red **Live** mark on
  its preview's corner ("2 in the call" for a call), its tooltip saying who. Hovering (or focusing) a tile shows
  **Unpin** (×) on its corner; its ⋯ menu and right-click are the item's.
- **Nothing pinned** draws Pinned's empty panel (below). **Empty places** beside a pin show as dashed tiles, "Pin from
  any item's menu", so the panel always shows six places (three by
  two; one row of six in a main column with the room). In the narrow side column the tiles stand two across and a
  dashed place only fills out the last row, so the panel is as tall as its pins need. The heading says how many are used
  ("4 of 6").
- **Pin and Unpin.** Every item's ⋯ menu has **Pin to Home** (or **Unpin from Home**), in every view, the panel's too;
  Recent's cards carry a pin button (filled when pinned). Any item the person can open can be pinned, a Viewer's and
  one reached through a link included: pins are the person's own and change nothing about the item. A pin the
  person can no longer open (a team left, a link lapsed, the item in the Trash or Archived) is not shown, and counts
  towards the six only until a new pin needs its place (it is dropped then) or the item is gone for good.
- **Pinned taken off Home.** Removing the widget keeps the pins, and pinning goes on working from every menu and card.
  A pin made then says so, as nothing else would show it: on Home and in the editors' panel "Pinned <name>. Pinned isn't
  on your Home." with **Add Pinned**, which puts the widget back; elsewhere "Pinned <name>. Add the Pinned widget to
  Home to see it."
- **Pinned is full.** Pinning a seventh opens a centred dialog (the shared `Dialog` with its illustrated header,
  `pinsFullHeroArt`): "Pinned is full", "You can pin up to 6 things. Choose one to unpin to make room for <name>.",
  the six pins as a radio list (thumbnail and name), and **Replace <name>** (disabled until one is chosen) and
  **Cancel**. Replace takes the chosen pin's place, keeping its position. The index enforces the six (a second tab
  pinning at the same moment gets `pins_full`, which opens the same dialog).
- **Reorder.** **Reorder** at the heading's right turns on reordering: each tile shows a grip and Move Earlier / Move
  Later buttons (keyboard and touch), and tiles drag into place (a pointer drag, the others sliding aside; under
  reduced motion they jump). **Done** saves the order; Escape puts it back. In one column (a phone, a narrow pane)
  there is no grip: the buttons move the tiles, as a drag on a small tile would fight the page's scroll.
- **Loading** draws six tile placeholders. **A failed read** keeps the panel with "Couldn't load your pins." and Try
  Again.

##### The movable widgets

Recent, Inbox, Live Now and Most Used, each a panel (`DashPanel`) in the main or side column. Each has a wide look
(in the main column, or one column from 40rem) and a narrow one (in the side column, or a phone).

- **Heights.** The two columns end level: the last widget in each column stretches to meet the other. A list widget
  beside Recent keeps the height of its full list (`home/rows.ts`) whatever it is left with, so Recent's size never
  depends on what the lists above it took (Recent fits to its height, and they fill after it).

- **Recent.** What the person opened or made lately and no section claiming before it shows (Live Now's included),
  newest first, up to 24. It takes
  only the items it has room to show, so the widgets after it get the rest.
  - Wide: app filter chips (All, then one chip per app with items here, each the app's prism mark and its logotype,
    "live" in the app's colour, with how many as the shared count pill, `CountBadge`: neutral, brand on the chosen
    chip, in both looks) over a grid of the Explorer's file cards, compact (the dog-ear sheet, [The file card: a
    dog-ear sheet](#the-file-card-a-dog-ear-sheet), as Pinned's tiles are; Work Tracker 1876), showing only the whole
    rows that fit the panel's height. Each card is the item's preview standing in its sheet, the faces of who is in
    it on the preview's corner and the red Live mark on its other, the brand dot and its name with its ⋯ menu, the
    line "Opened 2 hours ago · My Work" (the file card's own line in its place when someone else changed it since you
    looked, or people are in it now), and the coin row: the app's coin, its marks (two, then "+N") and, at the end, the
    pin button, which says Pinned itself (filled while pinned), so the Pinned mark is left out. An Offline item is the
    same sheet in the host's light, its browser for a picture, with no coin row.
  - Narrow: rows (the dog-ear thumbnail, the app's mark, the brand dot, the name and its bare marks, when and where,
    pin button), and the chips as a compact row of app marks.
  - **See All** at the heading's right opens the Recent view.
- **Inbox.** The person's Inbox, newest first, from the Explorer's one Inbox read (no request of its own).
  - Narrow: the newest four, one line each: the sender's avatar with a small badge for the kind (a mention, a reply,
    an access request, an action), the line ("Priya mentioned you in Q1 Roadmap"), an unread dot, and when.
  - Wide: the newest eight in two columns, each with its snippet under the line.
  - The heading says how many are unread ("3 new"); **Open Inbox** at its right opens the Inbox. Clicking a message
    opens the Inbox with that message chosen, scrolled into view and highlighted (the `?at=` arrival, inbox-notices.md).
  - On livehuddle, which has no Inbox, the widget is left out.
- **Live Now.** Items in any of the person's spaces (My Work and each team) edited in the past hour, which
  the heading says (**Past Hour**). There is no window to choose.
  - Each row: thumbnail, name (the app's mark before it), and who: the people in its call now ("Sam, Jo and Alex in
    the call", with **Join** opening the call), or who edited it last and when ("Alex edited 8 min ago", their face).
  - Narrow: a list. Wide: a two-column grid. In the desktop side column the who-line takes up to two lines, every
    row as tall so the column never jumps; on a phone and in one column it stays one line. Its full text shows on
    hover.
  - Narrow: up to four rows; wide: up to eight (the index answers at most twelve, `LIVE_NOW_MAX`). It leaves out only
    what Continue and Pinned show (they carry their own Live mark), and takes its rows before Recent and Most Used do,
    wherever it sits. With none left after Continue and Pinned, its empty panel (below).
  - Every save counts, whoever made it: an app pushes its summary (moving the item's `updatedAt`) and an `edited`
    event from the same outbox on every write, a person's in the editor and an AI agent's through MCP or the CLI
    alike, so Live Now reads what agents change too. An agent's edit names the agent and the person whose token it
    wrote with, as History does ("Claude Code for you edited 2 min ago", "Claude Code for Sam edited 6 min ago"):
    the row reads the agent from its newest `edited` event's detail, never the person alone.
  - The editor's name: the index keeps only the editor's id (apps send none), so the Explorer names them from its
    one people store, the same that names History's events and the Owner column: the editors' ids missing a name go
    in one batched request (at most `PEOPLE_MAX` a request, none twice, kept for the page), and each row, Continue's
    "Edited by" line and the Live mark name them with their face once it answers ("Bob Ito edited 3 min ago",
    "Claude Code for Bob Ito edited 2 min ago"). Until then, or with no accounts reader, a row says "Someone".
  - Only what the person may see: their own space and the teams they are in (never an item reached only through a
    link, never another person's), from every app.
- **Most Used.** The items opened most over the last 14 days and not shown above, ranked, each with its day chart
  (`DayChart`, as before: 14 squares, today on the right, filled in the item's app colour against the busiest day
  across the list) and how often ("31 opens").
  - Narrow: up to five rows, the chart beside the name. Wide: up to eight rows in two columns, larger charts.

##### Widgets you add

More widgets wait in **Add Widget**, offered only while the layout is edited: Home never shows them until the
person adds one. **Continue** and **Pinned** wait there too once removed, and come back to where they first were, the
top of the main and of the side column. Besides the three below, a space Dashboard's Recently Changed, Shared by Link, Trash and Activity,
across every space ([One set of widgets](#one-set-of-widgets)), one of each. Each takes the same panel, the wide and narrow looks and the column heights as the four above, moves
the same way, and has **Remove** beside its moves. They stand apart from "Each item shows once": each shows what it is
set to show, whatever the sections above already hold, and takes nothing from them.

- **My Cards.** The open cards assigned to the person in every plan (liveplanner's cards; an action on another app's
  element is the Inbox's), from the Explorer's one Inbox read: no request of its own. A card in its board's done
  column is left out. Soonest due first (past due leads, in red, with "Due" in its words so it never rests on colour),
  then the undated by when they last changed. Each row: the card type's glyph, its number ("WI-100"), its title, its
  column as a coloured dot and name, its due day, and its plan ("Work Tracker · Board"). A row opens the card on its
  board in liveplanner. The heading counts them, with how many are past due ("12 · 3 overdue").
  - Narrow: up to five rows. Wide: up to eight in two columns.
  - Empty: a board with a ticked card, **Nothing assigned to you**, "Cards assigned to you in any plan land here,
    soonest due first."
  - Offered wherever the Explorer reads the Inbox, so not on livehuddle; signed in only.
- **Folder.** One folder's items, chosen when it is added (the folder picker, every folder of My Work and the
  person's teams) and changed with **Change Folder** at its heading. The heading is the folder's name with its
  team or My Work, and **Open** opens the folder. A person may add several, each its own folder (at most four).
  - Its items, last changed first, from one items read of the folder (`GET /items?folder=`), its subfolders as a
    quiet line under them ("3 folders inside"), every app's.
  - Wide: the Explorer's file cards, compact, in a grid (the dog-ear sheet as Recent's: its preview, name, ⋯ menu,
    the file card's line and its coin row), up to eight. Narrow: rows (the dog-ear thumbnail, name, when it changed),
    up to five.
  - Empty: an open folder, **This folder is empty**, "New items saved here show up on Home." with **Open Folder**.
  - A folder deleted or out of reach: **This folder is gone**, with **Change Folder** and **Remove**. Outside Edit
    Layout, Change Folder and Remove save the layout at once.
- **Ask Knowledge.** A search over one knowledgebase the person can open, chosen when it is added (the person's
  knowledgebases, most recently opened first) and changed with **Change Knowledgebase**. The heading is the
  knowledgebase's name; **Open** opens it.
  - A field ("Search Engineering Handbook or ask a question"). Typing searches its pages as the knowledgebase's own
    search does (`GET /api/documents/<id>/search`, page titles first, then passages, verified pages preferred), a
    quarter second after the last key, the earlier request cancelled. Each result: the page's title with the words
    marked, its trust (**Verified** with a tick, or **Needs Review**), and its passage. A result opens the page.
  - **Ask** (Enter on the field) opens the knowledgebase's Ask with the question asked (`?view=ask&ask=`), in this tab.
  - Before typing: up to five of the knowledgebase's pages, verified first, as starting points. Wide shows results in
    two columns; narrow, one, up to five.
  - Read from liveknowledge's API as the person, through the same caller the Inbox's verbs use (`InboxActions.api`,
    [Inbox reading](inbox-reading.md) "Acting in place, in every app, for every app's threads": on another app's address, the workspace token traded for
    liveknowledge's). A knowledgebase gone or out of reach says so, with **Change Knowledgebase** and **Remove**.
  - Offered signed in, wherever the page reaches liveknowledge's API that way (so not on livehuddle).

**Add Widget** sits in the bar over the widgets while editing, beside Reset. It opens a categorised gallery, the same
dialog as the rule builder's Add an Action (owner, 2026-12-13: "turn the Add Widget screen into a categorised gallery,
like when we add an action in an automation"), built on the one gallery picker both share
(`@liveworkspace/ui/tile-picker`, which the editors' pickers open in their modal-guarded dialog): its own header art,
a **Find a widget** search, a rail of the categories from sm (chips on a phone, where the dialog rises as a sheet) and
the widgets in their categories, three across on a wide screen (two, then one, as it narrows).

- **The categories**, in this order, each listing only the widgets the place offers:

  | Category            | Widgets                                                                                |
  | ------------------- | -------------------------------------------------------------------------------------- |
  | Your Work           | My Cards, Waiting on Me, Due Soon, Form Responses, Automations                         |
  | Files and Knowledge | Folder, Ask Knowledge, Recently Changed, Continue, Pinned, Most Used, Most Used Images |
  | People and Activity | Live Now, Activity, Calls, People                                                      |
  | Sharing and Storage | Shared by Link, Trash, File Storage, Upgrade to Pro                                    |

  A category with nothing offered in a place drops out.

- **Which widgets each place offers.** **Home**: Continue, Pinned, My Cards (signed in, wherever the Explorer reads the Inbox), Waiting
  on Me, Due Soon, Form Responses, Automations, Folder, Ask Knowledge (where the page reaches liveknowledge), Recently
  Changed, Activity, Calls, Shared by Link and Trash. **My Work's Dashboard**: its own cards (Recently Changed,
  Shared by Link, Most Used Images and File Storage where it keeps images, Trash, Activity, Live Now, Waiting on Me,
  Due Soon, Calls, Pinned, Form Responses, Automations, Most Used, and Upgrade to Pro on a Free space with Pro on),
  then Folder and Ask Knowledge. **A team's Dashboard**: the same, and People.
- **A tile** is a button: a picture of what the widget shows (drawn in its category's colour on the pickers' stage,
  `home/widget-gallery.tsx`, one distinct picture per widget), the widget's icon, its name, one line of what it shows
  and, under them, its state:
  - **Added** (a tick, green): a widget a place holds one of is on it already. The tile is dimmed, its words still
    legible, and can't be picked; on a space's Dashboard a card it shows is listed Added rather than left out.
  - **4 of 4 added** (amber): Folder or Ask Knowledge at their limit (four each), dimmed and not picked.
  - **1 of 4 on Home** ("on this Dashboard"): how many are in while more may be.
  - **Pick a Folder** / **Pick a Knowledgebase** (a chevron): picking it asks that choice next, in the folder
    picker or the knowledgebase list (Back returns to the gallery).
- **The search** narrows every category at once by a widget's name or line; a category left empty drops out, and
  none left says **No widgets match** with **Clear Search**. Enter adds the first widget that can be added; Down moves
  to the tiles.
- **Keys and screen readers.** Each category is a section labelled by its heading; the rail is a navigation of the
  categories ("Widget groups"). The arrow keys walk the tiles in reading order, past those that can't be picked, and Up
  from the first row returns to the search. A tile's name, line and state are its accessible name.
- **Picking** adds the widget (or asks its choice first); it then lands at the top of the side column, under the
  top row (the main column when the side column is hidden; the last column on a space's Dashboard), slides in, and is announced. Done
  saves it with the rest; Cancel and Escape drop it.
- **Cost.** The dialog stays a lazy chunk of the Explorer, loaded on the first Add Widget, so the Explorer's first load
  does not grow.

##### Empty panels

A panel with nothing in it is never a bare line of text: it draws a small purpose-made picture (inline SVG in the brand
palette, its own in light and dark, `home/DashEmpty.tsx`), a short headline, one line of help and, where one helps,
an action. Each stays compact, so the panel keeps the height its place gives it and the columns still end level. In
a panel much taller than it needs (an empty Recent beside a long side column), it centres in the panel's first 24rem,
not its whole height, so it shows where the panel starts rather than half a screen down an empty box.

| Panel     | Picture                                   | Headline                    | Help                                                                          | Action                                        |
| --------- | ----------------------------------------- | --------------------------- | ----------------------------------------------------------------------------- | --------------------------------------------- |
| Continue  | a page, an arrow leading on from it       | Nothing to continue yet     | The last thing you opened or made waits here, ready to pick up.               | none                                          |
| Pinned    | cards fanned out, a pin in the front one  | Keep your go-tos close      | Pin up to six from any item's ⋯ menu, or with the pin on a card in Recent.    | **Pin "<Continue's item>"** when there is one |
| Inbox     | an open tray, a tick over it              | You're all caught up        | Mentions, replies and anything assigned to you land here.                     | none (Open Inbox is in the heading)           |
| Live Now  | a quiet screen with a calm pulse, a clock | All quiet right now         | Nothing else was edited in your spaces in the past hour.                      | none                                          |
| Most Used | day bars growing, a star on the tallest   | Your favourites gather here | What you open most over two weeks rises to the top, with a chart of each day. | none                                          |
| Recent    | a stack of cards and a clock              | Nothing more to show        | What you opened lately is already on Home. Recent lists every one.            | **See All Recent**                            |

A short Recent in a tall panel fills the room under its cards the same way ("More lands here as you work"), once at
least 200px is left. A failed read keeps its plain line with what to do.

##### Edit layout

**Edit Layout** turns on arranging. On Home it is the first thing of the layout's own area, at its right, **above Continue
and Pinned** and every other widget, so it clearly covers all of them (Work Tracker 2197: under the two, it looked as if it
covered only what was below it). With the hero hidden, Home has a heading of its own, and the button stands on that
heading's line, before Help and Create, taking no row; under the hero there is no heading, so it keeps the one row, the
same whether Continue and Pinned are there, empty or removed. (On a space's Dashboard, from `lg`, it
sits at the right end of the tab bar instead: [One set of widgets](#one-set-of-widgets).) It is there only with two columns (a
pane 60rem and wider): in one column (a phone, a narrow pane) the button is left out, a pane that narrows while
arranging leaves it without saving (a drag under way ends too), and the saved layout shows in its stacked order (main, then side). Pins are
still pinned, unpinned and reordered there.

- Each widget shows a grip, its one move control: focused, its arrow keys move the widget too (Up and Down in its
  column, Left and Right to the other one). Dragging a widget by its grip moves it within
  its column or to the other one, the others sliding aside to show where it lands (a pointer drag; under reduced
  motion nothing slides). Only the dragged panel moves per pointer move; the widgets re-render only when the drop
  place changes, and on drop.
- Outside arranging, a **Remove** (an added widget's own, or the panel's widget menu's) is saved at once and says so in a
  toast with **Undo**, which puts the layout before it back.
- **Edit Layout** is disabled until the saved layout has been read (Home's and a space's Dashboard's alike), so an
  arrangement begun on the default is never saved over it.
- **Done** saves; **Reset** puts the default back (main: Continue, Recent; side: Pinned, Inbox, Live Now, Most Used;
  every added widget removed); Escape leaves without saving.
- The arranging controls take the button's own place, over every widget, so nothing changes order as arranging starts or
  ends and the bar holds still as the widgets move. On the heading's line the hint shows from `2xl`, as in a space's tab bar.
- A column may be emptied; the other then takes the full width. Continue and Pinned move and are removed like any added
  widget; Recent, Inbox, Live Now and Most Used move and always stay.
- **Saved.** To the person's account (`PUT /home-layout`), so it follows them to every device and app, read back in
  Home's one read. A guest's goes to the index too, since a guest is the same person in every app: without it, Home on
  liveworkspace.app and an editor's panel on the app's own address could never show one layout (Work Tracker 2057). A
  guest's layout kept in this browser from before is sent once, when the index has none, then cleared. Where the index
  can't be reached, a guest's change stays in this browser's localStorage. Saves go one at a time, in the order they were
  made, and a layout read after the last save has landed wins over it, so a change made in another tab, device or editor
  shows on the next read: on opening, and on coming back to the page. A layout saved before one of the four movable widgets existed takes it into its default column; an
  added widget is only ever where the person put it.
- **Continue and Pinned in a saved layout** (Work Tracker 2086). A layout says which of the two were removed (`off`). One
  saved before they were widgets names neither anywhere, so it opens with Continue at the top of main and Pinned at the
  top of side, the top row it always had, and nothing else moves. A tab left open from before saves without `off`: the
  index then puts back each of the two where the stored layout has it, and keeps a removed one removed, on its Reset too.
- **Telemetry**: `Widget.Added`, `Widget.Removed` and `Dashboard.Edited` (Done with a changed layout), the space
  Dashboard's own, through the host's `onWorkspace`; so on liveworkspace.app, and never which widget.

##### Screen readers and keys

Each panel is a section labelled by its heading. Pinned's tiles and Recent's cards are links named by the item;
their pin buttons say what they do ("Pin Q1 Roadmap", "Unpin Q1 Roadmap", with `aria-pressed`). In Edit Layout and Reorder every move is a button, and each move is announced
("Live Now moved to the main column").

##### The read

Everything Home's dashboard shows rides on Home's one items read: `dash=1` beside `used`, `newest`, `mine`
and `any` ([contracts](one-explorer-contracts.md#homes-dashboard)), so the dashboard adds no request on page load.
The index answers the person's pins (each a primary-key join, at most six), Live Now (each space walks its own live
index newest edited first and stops at twelve), the saved layout, and then, in one more statement, the live calls of
every item in the answer. The Inbox widget reads the Explorer's Inbox, which
the sidebar's count already reads. Pins are read on their own (`GET /pins`) only where an item's menu needs them away
from Home.

##### Coming back to the page

Files are made, synced and renamed in the apps, each in its own tab, while the Explorer stays open. So when the person
comes back to it, what is on screen is read again, in every view: Home (its first run too), a space's Files and
Dashboard, a folder, the Trash, Recent, Search and the rest, Home's Folder widgets, and the Files tab's count beside a
space's other tabs. It is quiet: the count, the rows and the
pages already scrolled to stay until the answer lands, and stay if the read fails. One return is one read of each list,
and Home's is still one request; two returns within a second count as one (`useReturnCount`).

Offline's list is read on the same return ([Offline on liveworkspace.app](#offline-on-liveworkspaceapp)), so a file
synced since leaves Offline and shows in its space, never in neither. A new guest who left Home on its welcome, made
something and synced it finds it there on coming back. The welcome never comes from an answer older than what this
browser kept: once nothing is kept Offline any more, the question is asked again first.

#### Offline on Home

Where the Explorer knows this browser's Offline items (the editor's panel reads the app's store; liveworkspace.app the
pointers the apps send, [Offline on liveworkspace.app](#offline-on-liveworkspaceapp)), they are merged into Continue's
and Recent's candidates by the same rule (opened or made most recently first), each an Offline card or row with
Offline's own menu. They cannot be pinned (a pin is kept by the index, which does not know them).

Each shows its **real preview** where its app keeps one in this browser ([Offline previews](#offline-previews)), else
its app's logo (`LocalPreview`).

#### Offline previews

An app may keep a picture of each of its Offline items in this browser's **preview store**
(`@liveworkspace/explorer/this-browser-previews`: IndexedDB, one entry per app and item with the item's `updatedAt`
it was drawn at and the drawing in light and dark, at most 200 per app and 512 KB a drawing), drawn by the app's own
code from its offline store, since only that code knows how to draw its items (liveplanner first, Work Tracker 1645).
Every Offline picture in the Explorer (Home's cards and rows, Offline's rows, the editors' panel's This <Kind>, the Trash and
Archived groups) goes through one component, `LocalItemPreview`:

- It reads the store only once its box is near the screen, from a page-wide cache after the first read, and never
  holds the list up: the app's logo shows until the read answers.
- A kept drawing shows as the item's picture in the reader's appearance, with a small Offline mark (the crossed
  cloud on the app's accent) on its corner, so it still reads as an Offline item at a glance.
- A host that can draw (`ThisBrowserHost.drawPreview`, the editor's panel) is asked for a missing or stale one (kept
  at an older `updatedAt`) on an idle moment, one at a time; the answer is kept for every Explorer on the origin. The
  Explorer page, liveworkspace's build, has no `drawPreview` and shows what the app kept.
- An item with no drawing kept (every app but liveplanner today, or nothing on it yet) shows **its app's logo**
  (`LocalPreview`; owner, 2027-01-01, in place of the browser window with a crossed-out cloud of 2026-11-17): the
  shared prism in the app's accent, centred on a soft wash of that accent, as calm as a server file's "No preview yet"
  sheet. It is at most 40 px on a large card, 30 px on a phone or a small card, and fitted inside a row's small
  square, so the card or row stays the size of any other. It is drawn by code already in the bundle, never fetched,
  so it shows with no connection. The editors' thumbnails draw the same one.
- "Only on this device" stays clear. Where the place says Offline in words or with its pill (Offline's rows, its Trash
  and Archive, its folders' cards, Recent, Continue's main card, the panel's This <Kind>), the logo stands alone.
  Where nothing else says it (Continue's Before That rows, the editors' thumbnails) the small Offline mark is on the
  logo's corner, as it is on a drawing.

**An Offline row's edges.** A row in Offline, its Trash or its Archive has no border of its own: only the list's quiet
one and the hairline between rows, at rest and on hover. The hover tint covers the whole row, its buttons too. Keyboard
focus on the row's link draws one outline around the whole row, inside the list's edge and following its corners; a
button in the row has its own.

#### Home's first run

**Finish setting up.** While the account's first-run setup is due or left for later
([onboarding.md](../003-accounts/onboarding.md)), Home shows one card above everything else, in every app's Explorer:
**Finish setting up**, the steps left, **Continue setup** (liveworkspace.app's `/welcome`) and **Dismiss** (marks it
done). The Explorer takes it from its host as `homeCard`; nothing shows for a guest or while the settings are read.

A first run (the host's welcome, nothing the person can open yet) shows **Start Blank**, **Popular Templates** and,
for a guest, **Already Have Work?** under the hero (`HomeWelcome`). Its layout follows its own width (a size
container), never the window's, so it is composed on a wide screen rather than stretched (owner, 2026-12-01):

- **Below 72rem** one column, in that order: the blanks in a grid (two across, three from 36rem, so six blanks are
  two full rows), the templates two across and four from 56rem.
- **From 72rem** (a 1920 px window) two columns: on the left a rail (22rem, 26rem from 120rem) holding Start Blank
  as rows (a thumbnail at the left, the name and description beside it) with Already Have Work? under it; on the
  right Popular Templates, four across over two rows. A template's picture keeps the card's proportions (2:1) as
  the card widens, so the drawing grows with it rather than sitting small in a wide band.
- The sections are written in reading order at every width; only the grid places them.
- **In no app** (liveworkspace.app's own Home) Start Blank takes one blank from each app, none whose name two apps
  share, and Popular Templates takes the apps' popular starts in turn, eight in all, skipping one whose name an
  earlier card already shows (livedocuments' and liveknowledge's Project Brief): the cards don't say which app they
  open in, so two of one name would read as the same template.

#### Nothing on Home

When every section is empty (nothing to continue, no pins, nothing for Recent, Live Now or Most Used, and an
empty Inbox), Home draws none of their headings and shows one calm empty
state for the whole view under the hero (or the page header): the clock glyph, "No plans yet", "The plans you make,
open or have shared with you gather here.", and **New Plan** (the host app's kind; in no app the app picker's New),
which makes one where the header's New does. It waits for every read: while any is out, each section shows its
placeholders, so the empty state never flashes in before a section that has something. A failed read is not
"nothing": Recent says "Couldn’t load Home." with **Try again**, as above. A first run
(the host's welcome, nothing the person can open yet) shows its starting points instead, as always, and that
includes someone whose items are all archived or in the Trash (neither counts as something they can open), since
the welcome already offers a first action; this empty state is for a host without a welcome. The moment
anything arrives (an item made in another tab, a share), its section takes the empty state's place.

What a browser keeps offline belongs to its app's origin. On the app's address it is a view of the Explorer, Offline,
in the page and in the editor's panel alike; on liveworkspace.app, which can't read it, the sidebar links to
that view on the app's own address. On a phone (below `sm`) each of its rows puts Sync and its buttons on a line under
the title, so the title and its pill keep the row's width rather than being squeezed to nothing beside them.

#### A place that is empty here but not elsewhere

As every list holds every app's items, a folder holding another app's items never reads as empty, and
deleting a folder never deletes what is in it (its folders and items move up a level).

#### What a folder holds, at a glance

A folder's tile says what is inside without opening it (Work Tracker 1517), the same in every app's Explorer pages,
all drawn by one shared part (`explorer/FolderInside.tsx`):

- **App badges.** On a folder card's front pocket (below), a row of overlapping round app logos, like an avatar
  stack: one for every app with at least one item anywhere inside the folder, its subfolders included. The host
  app's logo comes first, then the others by how many items they have. Up to four logos on a card (three on a phone),
  then a quiet "+N"; up to three, then a "+N" chip, in a Details row and on the panel's cards. Each logo is the
  app's prism in its accent on a white (dark: slate) disc with a ring the colour of the surface behind it, 26 px on a
  card (22 px on a phone), 16 px on the panel's cards, and 16 px just after the name in a
  Details row, never pushed off into the next column.
- **Subfolders change the icon.** A folder holding other folders wears a stacked folder glyph (two sheets, one behind
  the other) wherever its folder glyph shows: the Details rows, the panel's card
  and a subfolder's paper in a parent's card.
- **Empty means empty.** A folder with nothing in it at all (no item of any app, no subfolder) holds no papers
  and its pocket reads "Empty"; in a row it wears a muted, outlined folder (the panel's card: a muted outline, its
  count reading "Empty").
- **Detail on demand.** Hovering the badges (a hover card, as every hint), focusing them or a long press on a touch
  screen names what is inside: "3 diagrams, 1 document and 2 folders" (each app's own kind; "at least" once the
  count reaches the cap). The badges carry the same words as their accessible name, so a screen reader hears them.
- **Access.** The counts come from the index for folders the person can reach (their own and their teams'), and only
  the items in those folders' scope count, so nothing hints at what the viewer cannot open. An app acting for a
  person (a token) sees its own app's count only.

The counts ride on the previews the cards already ask for (`GET /folders/previews`, one request per 60 cards, never
one per folder), as `apps`: each app's live items in the folder and every folder under it, the walk stopping at
1000 items per folder so a deep tree costs what one of a thousand does.

**Narrowed to one app** (the header's Which apps on the app, Work Tracker 1681), a folder says only that app's: its
count and Details Size count the app's items directly inside (in its kind's words, "2 folders · 1 plan"), its
papers show the app's newest items, and its badges show the app's logo alone, counted through every folder inside. The cards ask the same previews with `app=`
(still one request per 60 cards), and `apps` already spans every app, so the badges narrow from what the answer
holds. Picking All Apps again asks the previews afresh, every app's.

**Holding only other apps' files** (Work Tracker 2056): while apps are chosen, a folder with none of their items at any
depth but with another app's is not empty, and never says so. "Empty" is kept for a folder with nothing in it at all,
whichever apps are chosen.

- **Its card** shows the logos of the apps with items inside, in a row where its papers would stand (40 px, 32 px on a
  phone; four, three on a phone, then "+N"), most items first, counted through every folder inside. It never previews those files, and
  its subfolders' papers step aside for the logos. The card is the plain surface, unlit, with no badge row on its
  pocket, which reads "No plans" (the chosen app's word) or its folders ("2 folders"). A press on the logos opens the
  folder; hovering, or a long press, names what is inside, and a screen reader hears "In other apps: 1 document and 3
  canvases".
- **Its row** (in Details View) keeps a filled or stacked glyph, in slate, with those apps' logos as its badges and the
  same words.
- **Opened**, it says "No plans in this folder" and what it holds from other apps, with a quiet **Show All Apps** link
  under New that lists them; Home's Folder widget says the same in its own space. The page asks the folder's own preview for this, only once its list has come back empty.
- **Several apps chosen**: the counts stay every app's (["Which apps, several at once"](#one-explorer-on-liveworkspaceapp)), but
  a card's papers are only the chosen apps' items, and a folder with none of theirs shows the logos as above.

#### The folder card: a prism folder

A folder card is drawn as a folder, in the Dashboard widgets' language, lit by the apps inside it (owner, 2026-12-15,
Work Tracker 1829, Direction C of the "Folder tiles, tinted by apps" canvas). One part draws it for every app's
Explorer and liveworkspace.app (`explorer/FolderPrism.tsx`):

- **The folder.** A tabbed back (18 px corners, the widgets' hairline border and faint shadow) and a frosted front
  pocket over its lower half that holds the name (16 px extra bold, the widgets' heading), the count in words ("1
  folder · 5 plans", "Empty"), the default folder's pin, the ⋯ menu and the app badges.
- **Lit by the apps inside.** The back is washed with the leading app's colour (7% light, 14% dark) and lit by a mesh
  of soft lights from its corners, one corner per app (the host's first, then by count), each sized by the app's share
  of what is inside (22% of the colour at rest in light, 30% in dark). The pocket takes a 5% wash (10% dark) of the
  leading app. A folder of one app glows in its colour; a mixed folder blends its apps' from their corners; an empty
  folder, or one holding only folders, is the plain surface. The colours are each app's accent (dark) and the step
  between its accent and its deep shade (light). They come from the `apps` the previews already carry, so a file
  moved in or out recolours the folder when the previews are read again, with no request of its own.
- **Papers.** The newest three things inside (items first, then subfolders) stand in the back like papers, fanned a
  few degrees, the host's own snapshots (a subfolder's paper is its glyph and name). They stay inside the back's
  border, even lifted or fanned, and never take the pointer: a press on them opens the folder, and its name on the
  pocket opens it too. Papers that arrive after the card is drawn (the folder previews answering) fade in (250 ms,
  opacity alone), and a subfolder's paper standing alone slides to its place as the items join it; each paper's
  picture then fades in over its skeleton as a file card's does. Papers already known when the card mounts show at
  once, and under reduced motion they all simply appear.
- **States.** Hovered (a pointer), the card rises 2 px, its papers rise 8 px and its light brightens. Under a dragged
  file, the back and tab take a dashed brand border, the light brightens again, the papers lift and fan apart, and a
  brand chip says "Move into <name>". Its menu open (the ⋯ or a right-click: the folder the menu acts on), it wears the
  brand ring, a brand tick before the name and a brand wash on the pocket. These states wear one step of the host's ramp, brand-700 (400 in dark), so the ring, the tick, the dashed border and the chip are one colour on every host, liveworkspace.app with no app chosen included. Keyboard focus is the Explorer's brand
  ring, 3 px out. Under reduced motion nothing moves or fans: the border, light and chip carry the states.
- **Contrast.** The name and count are the widgets' ink and slate-600 (slate-100 and slate-300 in dark) on a pocket
  at least 84% opaque, so they meet WCAG AA over every app's light in either theme (a test checks the worst case).
- **The frost stays cheap, and steady.** The pocket's backdrop blur is the costly part, so it is drawn only for
  cards on screen or within a screen's height of it; further off, and for a person who asks for less transparency,
  the pocket is a near opaque fill of the same colour instead. It never changes while the page scrolls: switching
  the blur off for a scroll and on again in each pause made the papers behind flash through the pocket under a
  finger on an iPad (Work Tracker 1867), and the screen's height of margin means a card has its frost before a
  fling brings it into view.
- **Rows.** In Details View a folder's glyph is filled with a gradient of the first three apps'
  colours inside it (slate for one holding only folders; the muted outline for an empty one), 18 px.
- **No empty row.** A folder with no app's items (empty, or holding only folders) has no badges, so its pocket holds
  no badge row: it shrinks to its name and count, and the papers behind show more (Work Tracker 1853). A view of only
  folders never keeps a row a file's marks would have used.

#### The file card: a dog-ear sheet

A file card is drawn as a sheet of paper with its top-right corner folded over, answering the folder's top-left tab,
so a grid of folders and files reads as one family (owner, 2026-12-15, Work Tracker 1857, Option 1 "Dog-ear" of the
"Explorer file cards redesign" canvas, with Option 2's faces and Option 3's capsule). One part draws it for every
app's Explorer and liveworkspace.app (`explorer/FileCard.tsx`), built from the folder card's own parts: its light
(`prismTint` of the item's app), its back, glow and frosted pocket (explorer.css `.lw-prism*`, and `.lw-dogear` for
what differs), and the frost's budget.

- **The sheet.** The folder's 18 px corners and size (258 px tall, 204 px on a phone), washed and lit from its
  top-right corner by its app's colour, as a folder of one app is. The corner is cut away and its fold lies on the
  sheet, the fold's underside in the app's colour (28 px, 22 px on a phone). The edge is an inside hairline, so it
  follows the cut; the shadow below is the folder's, drawn on a layer behind the sheet. No filter and no other blur.
- **The preview stands in it.** The host's real snapshot (`renderThumbnail`) stands in the sheet like the folder's
  papers, 10 px in from its edges (8 px on a phone), 158 px tall (120 on a phone, 112 compact), with the papers'
  corners and shadow. Every app's item shows its own picture there. An item with nothing to draw (`summary.empty`)
  asks for no picture: its app's prism on its own light says "No preview yet".
- **Previews fade in, never pop** (owner, 2026-12-19, Work Tracker 1974). While a picture is on its way its box
  shows the host's skeleton (an editor's sketch drawing itself, liveworkspace.app's soft pulsing wash). Once the
  picture has loaded and the browser has decoded it, never half drawn, it fades in over the skeleton while the
  skeleton fades out beneath it, a cross-fade on opacity alone over the long motion token (250 ms), in the same box,
  so nothing moves or changes size. A picture already in the page's cache when its box mounts (scrolling back, a view
  switch, coming back to a folder) shows at once with no skeleton and no fade. A picture that fails keeps the box's
  no-picture state (its fallback), never a blank box. Under reduced motion (the system's or the app's) the picture
  replaces the skeleton at once. One part does it for every host (`PreviewFade`,
  `@liveworkspace/explorer/preview-fade`, drawn by each editor's thumbnail and liveworkspace.app's preview): CSS
  over a data attribute the picture's own load sets, so a grid of hundreds of cards runs no timer and no render per
  card, and a faded-out skeleton's animation is paused. It covers every place a host's picture shows: the file
  cards, the folder cards' papers, Shared With Me's rows, Details' hover preview, Home and the panel.
- **The pocket.** The folder's frosted pocket over the sheet's foot holds the name (15 px extra bold, 13.5 px on a
  phone, two lines at most, then an ellipsis), the line under it and the coin row. It grows to fit a second line.
  The sheet is a link named "Open <title>" and the name a link named by its words, as a Details row's is.
- **The line under the name.** In sentence case, with what the item is: "Canvas · 10 days ago", "Slide deck · 2
  hours ago". The kind is the app's ("Canvas", "Plan", "Design", "Space", "Knowledgebase"), and a document's is its
  leading page kind ("Slide deck", "Article", "Infographic", "Flashcards"; "Document" until one is chosen) from
  `summary.pageKind`. When someone else changed it since you last opened it, a brand dot stands before the name and
  the line says who and when, strong: "Sam edited 2 hours ago" (your own edits never count). When people are in it now
  (a live call about it or in it), a live green dot and "Priya and Sam are here" take the line.
- **The coin row.** The app's coin (its prism in its accent on a white disc), then the marks, each a glyph on a quiet
  coin, named for a screen reader and on hover. Up to four marks on a desktop card, then "+N" (two on a phone, where
  more fold into one capsule, below).
  A coin is 24 px (20 px on a phone) and its glyph 12 px (10 px): an even gap, so the glyph never lands on a half
  pixel and reads low (the optical audit).
- **The marks.** Where it lives: Team (people), Shared (a link: it has a live share link, or you reach it through one)
  or Public (a globe, which wins over Shared). Private has no mark: most files are, so it is the quiet default, and
  hovering the app's coin and the Details view still say "Only you". Made by AI keeps its violet sparkle, the only
  mark with a colour. Pinned to Home (a pin, from the pins store). View only (an eye, when your access is View).
  Archived (the archive box, where Search lists it among live files).
- **Faces on the preview's corner.** When people are in it now, up to three faces stand on the preview's top-right
  corner in a near-opaque pill (no blur), named with the same words as the line.
- **On a phone, a capsule.** With more than two marks on a phone card, the marks leave the coin row and fold into one
  capsule on the preview's top-left corner, each glyph bare and named, so the row never overflows.
- **States.** Hovered (a pointer), the card rises 2 px, its light brightens and its fold lifts: the cut grows with
  the fold, so the corner the fold leaves bare shows what is behind the card, never the sheet or its preview's
  corner (Work Tracker 1871). Keyboard focus is the
  Explorer's brand ring, drawn on the sheet's own edge so it follows the fold. Its menu open (the ⋯ or a
  right-click), it wears the brand ring, a brand tick before the name and the brand wash on the pocket, as a folder
  does. Dragged onto a folder, its place in the grid holds as an empty dashed slot saying "<title> was here" while
  the folder answers ("Move into <name>"). Under reduced motion nothing moves.
- **In the Trash.** The sheet and its preview are greyed, the line says "Deletes in 12 days" ("Deletes today" in its
  last 24 hours, "Removed at the next clean-up" once its date has come; [how days are counted](#days-left-in-the-trash)), and Restore sits at the end of the coin row; its menu holds Delete Forever. A space's Trash keeps its own
  page (the band, the space's header, Empty Trash) and offers Card View and Details View as every list does: in Card
  View its items are these cards; in Details View each row has the same "Deletes in 12
  days" with its meter (amber near the end), when it was deleted, Restore and Delete Forever
  ([Card View and Details View](#card-view-and-details-view)).
- **Shared With Me and Home.** A Shared With Me row draws the same: a small dog-ear thumbnail, the app's glyph, the
  brand dot, the name and the bare marks, then the same line in its Updated column, leaving out Shared and View only,
  which the list and its Role chip already say. Home's Pinned tiles, Recent's cards and a Folder widget's are the same card,
  compact (the Live mark stays on the preview's top-left corner), their preview standing down into the pocket's top so
  a stretched row never opens a band between them (112 px tall at the card's least height); a phone's mini tiles drop
  the line and the coins, their preview standing down to a one-line pocket that leads with the app's glyph. Every
  small picture of an item on Home and in its dialogs (Recent's, Live Now's, a Folder widget's and Before That's rows,
  Replace a Pin's and Pick a Knowledgebase's choices) is Shared With Me's dog-ear thumbnail, its fold in the app's
  colour. Continue's large preview is the hero's own frame, not a card, and keeps it.
- **Cost.** The card asks nothing of its own: its marks and words come from the list read (`lastEdit`, `call`,
  `access`, `purgeAt`, `summary`) and the pins store, read once a page. Its one blur is the pocket's, under the
  folder's budget; the faces and the capsule are near-opaque fills.
- **Not yet.** Selecting several cards at once, and a bar of what they can all do, is a separate feature: the
  Explorer has no selection model.

#### Files

Any file can be kept in any space and folder beside the work it belongs to
([files.md](../006-media/files.md), Work Tracker 1709). It is an item of no app, so it wears **slate**, where every other
colour means an app, and its **sign** (an image, a film, a sound, a PDF, a document, a sheet, slides, an archive, code, or a
plain sheet) stands wherever an app's logo does, named by its word ("PDF", "Spreadsheet").

- **Its picture** fills its card and its row as an item's preview does: a photo or a frame of a film as it is, a film's
  with a play disc and how long it runs; a PDF's first page standing upright on slate; a sound's waves. A file with no
  picture shows its sign over its extension. A picture is asked for only where the file has one (`summary.file.thumb`),
  and by that version, so a rename never fetches it again.
- **Everywhere an item is listed** a file is: cards, Details (its word under Type, its size under Size), a folder's
  fan and badges, Recent, Shared With Me, Pinned, a space's Dashboard, Search, Archived and the Trash. **Opens in** has
  **Files** after the apps (`opens-in:file`).
- **Its menu** is an item's: Open, Open in New Tab, Share, Copy Link, Rename, Duplicate, Change Folder, Pin, Hide from
  Recent, Archive and Delete. What only an app's item has (History, tabs, calls, sign-off, a kit) is not there. Rename selects the
  name without its extension, which a file keeps. A copy, a rename or a move onto a taken name shows the name the index
  answers with ("Plan (1).pdf").
- **Share** offers Editor and Viewer, Viewer to start; there is no Community and no choosing tabs. Its links are
  liveworkspace.app's whichever app's page made them (`/file/share/<code>`).

##### Uploading

**Upload Files**, "Photos, PDFs or any other file", is a row of every New and Create menu that stands where a folder or a
space can take something new, after New Folder or New Subfolder, and of an empty folder's New. It opens the computer's own
picker, several files at once. An app's panel has it as a button, the arrow alone, beside New. A guest's leads to signing in,
since a file is kept by an account. Where nothing can be added, or the page does not know yet who is there, it is not drawn.

Files go three at a time and the rest wait. One over the limit is refused before it is sent. A file tried again goes under
the same id, so an answer lost on the way never leaves two. Each new file is in the list as soon as it is kept, with no
reload, and its picture follows once the browser has drawn and sent it. The list is read again at most every 600 ms, however
many land.

##### Dropping files in

Files dragged in from the computer are taken by what is under them, the innermost of two:

- **a folder's card or row**, which opens and says "Add to Site Photos";
- **the pane**, anywhere else in a folder or a space's list: a dashed edge, and a slate pill held in view that says "Add to
  Mill Lane Extension". A panel takes them too, into what its New makes things in.

A folder dropped gives the files straight inside it, without the ones a computer keeps for itself (`.DS_Store`, `Thumbs.db`).
Folders inside it are left out, and a toast says so. Nothing lights up where the person cannot add: for a guest, or on Recent,
Shared With Me, Search and the Trash. A file let go anywhere else on the page is refused, so the browser never leaves for it; in
an app that holds for the panel, the rest of the page being the app's own. A picture dragged off a web page is no file of
the computer's and is left alone.

##### The uploads panel

One small panel, in the bottom right corner, follows the person from folder to folder and, in an app, stays when the Explorer
panel closes. It stands over the page's own bar at its foot. It is there from the first file until it is closed:

- **Its head** says what is happening ("Uploading 6 Files", "To Site Photos · 2 of 6 done"), with one bar for all of them;
  then how it ended ("6 Files Added", "3 Added, 1 Too Large"), green or rose. It has **Make Smaller** and **Close**.
- **Each file** has its picture or its sign, its name, and a line: "Waiting", "24 of 38 MB" with a bar, its size once it
  is in, "Renamed, as that name was taken", or why it is not ("212 MB. Files can be up to 50 MB.", one barely over "Just over 50 MB.
  Files can be up to 50 MB.", "The connection
  dropped"). One on its way or waiting has **Stop**; one that may work a second time has **Try Again**.
- **Made smaller**, it is one line with the percent, and the page is free. It opens by itself when something goes wrong.
- **Close while files are on their way** asks first: "Stop These Uploads?", Stop Uploads or Keep Going. Leaving the page
  then warns as the browser does.
- **File Storage full** adds a notice under the list: nothing already kept is lost, **Manage Files** opens the space's files,
  and, with Pro on, **Upgrade to Pro** for whoever can take it or **Ask an Admin** for a member. With Pro off neither is drawn.
- **On a phone** it is a sheet from the bottom over a dimmed page; a tap on the page makes it smaller.
- A screen reader hears, politely, that they started and how they ended, never each step between.

##### Opening a file

A file opens in [the file viewer](../006-media/file-viewer.md) over the page. Next and previous walk the files of the list it
was opened from, in the order on screen, as that list was then: renaming or moving one on the way sends nobody somewhere else.
It can be shared, renamed, moved, copied as a link, opened in a tab and deleted there, each as its menu would; after a delete
the next one shows, or the viewer closes after the last. A file looked at for 800 ms counts as opened, so Recent has it and
one passed over does not. In an app's panel it opens over the app, and the page's address never changes; on a touch screen Back closes it, as it does any sheet there.

##### A file's own address

On liveworkspace.app a file has an address, `/file/<id>`. Opening one from a list adds it over the list's, so Back closes
it; next and previous replace it. Opened directly, the viewer is over the Explorer at the file's folder, and closing it leaves the
person there. A file that is deleted, or not theirs, says **File Not Found** and nothing of which it was.

`/file/share/<code>` is its link's, for anyone with it, an account or not: the viewer over an empty page, to look and download.
A password, a sign-in rule and a domain are asked as every share page asks them (a password that opened the file is
remembered in that browser, and forgotten once it is refused), and a link that is off says File Not Found. Both pages are kept from search engines (`noindex`) and send no other site their address (`no-referrer`). One static
page serves each, through the site's Worker.

##### Dragging a file into an app

A file's card or row can be dragged out of the panel onto what the app has open, by anyone who can open the file
([linked files](linked-files.md)). It is the browser's own drag, carrying `application/x-liveworkspace-file`
(`packages/files/src/drag.ts`) besides the Explorer's own. While it is dragged the panel's dimming lifts, so the page under
it is there to drop on.

#### Days left in the Trash

The words count **whole days, rounded down**, to the item's own purge date, so they never say more time than is left
(Work Tracker 2166). They change nothing else: the order, the meter's length and the purge keep to the date itself.

| Time left                                   | A card, and a row in Details View | The Dashboard's card, Offline's Trash, a deleted file's own page |
| ------------------------------------------- | --------------------------------- | ---------------------------------------------------------------- |
| The whole stay, to the first 12 hours of it | Deletes in under 7 days           | Under 7 days left                                                |
| 48 hours or more                            | Deletes in 2 days (or more)       | 2 days left (or more)                                            |
| 24 hours to under 48                        | Deletes in 1 day                  | 1 day left                                                       |
| Under 24 hours                              | Deletes today                     | Less than a day left                                             |
| Its date has come                           | Removed at the next clean-up      | Removed at the next clean-up                                     |

A stay is 7 days on Free and 30 on Pro. In its first 12 hours an item names the whole stay ("under 7 days"), since "6 days"
a moment after a delete reads as a day lost; from then on it is 6, 5, 4 and so on, with no number skipped.

#### Card View and Details View

Files are shown in **two views**, and no more: **Card View**, the default, and **Details View**. The third, List View,
was removed from every place that had it (owner, Work Tracker 2192: "card view, which is the default, and we've got
details view. List view just doesn't need it").

- **The switch** is two icon buttons at the top right of every list: My Work's Files, a folder, a team's Files, Recent,
  Search results, Archived, and a space's Trash and Archive. Each has a hover card saying what it is. Shared With Me and
  Offline keep a fixed list of their own, with no switch.
- **One choice for them all**, kept on the device (`liveworkspace:explorer-view-mode`, `card` or `details`). Someone who
  has never chosen gets cards. A phone always shows cards and has no switch; the choice made on a wider screen waits
  there.
- **Someone with List View saved gets Card View.** The saved `list` (this key's, or an app's older one) reads as cards,
  as any value that is neither view does, and is not written over until they next choose.
- **Card View** is the folder and file cards above. It says everything List View's rows did: the marks, who is here or
  changed it, where it lives, and on Recent and Search results whose it is.
- **Details View** is a table: Name, Type, Comments, Access, Size, Created and Updated, each column showing as the pane
  has room for it. A header sorts by its column and the sort is kept on the device; folders stay first. Resting on a row
  shows its picture.
- **In a space's Trash and Archive** the table has columns of its own, inside the page's own card. The Trash: Name, Type,
  Size, **Deleted** (a file the clean-up moved there says "was empty"), **Time Left** (the meter and its words), and
  **Restore** and **Delete Forever** at the row's end, the second asking first. The Archive: Name, Type, Size,
  **Archived**, **Bring Back** for whoever may, and the ⋯ menu. Each opens in the index's own order, what goes soonest
  first and the newest archived first; a sort there lasts while the page is open and never changes a folder's. A list narrower than 36rem
  keeps the name its room: the buttons are their icons alone, and the time left its words without the meter.
- **Telemetry**: a real switch sends `UI / Toggled / ExplorerViewCard` or `ExplorerViewDetails`. `ExplorerViewList` is
  retired: nothing sends it, and the dashboards drop what was counted before.

#### Cards on a phone

The Cards layout puts **two cards a row on a phone** (Work Tracker 1519), and more as the pane widens ([The page's width](#the-pages-width)):
one a row left most of a 390 px screen to empty picture and showed two folders a screen. Each card's picture is
144 px tall below `sm` (192 px from it) and the gap 12 px (16 px from `sm`). Compared on a 390 and a 320 px phone with
real folders: two across keeps the previews, the app badges and the names legible (a name cut to "Architect…"
at worst); three across cut names to a letter, so it was left out. A folder card is at least 204 px tall on a phone
(258 px from `sm`, an item card's height, so a row of both ends level), its papers 112 px tall and its pocket 108 px,
with three app badges.

#### The sidebar

Three groups, the same in every app's Explorer and on liveworkspace.app (`explorer/Sidebar.tsx`). A row with a tone wears its glyph at 16 px in its 24 px tile, so the glyph fills it (owner, 2026-11-24):

- **Overview**: Home, Inbox and Shared With Me.
- **Spaces**: My Work and its folders, **Offline** and its folders (while this
  browser holds anything, [below](#offline-a-space)), and Invites while one waits.
- **Row menus.** A folder, My Work and each team carry a ⋯ menu (also a right-click, Shift+F10 or the Menu key on the
  row). A team's (owner, 2026-12-12): Open, New Folder at its root, People, then for its admins Edit Team, Invite Link
  and Change Organisation, then Leave Team (when the person may leave) and, for its admins, Delete Team. Its role is
  read as the menu opens; each team action opens the team's page with that dialog open, so it behaves as there,
  and opens it just the same when that page is already open (Work Tracker 1783). An ask opens its dialog once: a
  later visit to the page doesn't open it again.
- **Each organisation** (owner, 2026-12-11, Work Tracker 1540): a group of its own after Spaces, headed by the
  organisation's name, listing the teams in it the person has joined and their folders, never a team they only
  entered as its admin ([organisations.md](../003-accounts/organisations.md#entering-a-team-you-are-not-in)). At the
  right of its heading, **Organisation** (its building glyph; opens [the organisation's page](#an-organisations-page))
  and, for its admins, **New Team** (a plus; makes a team in it). Organisations come in name order. One with none of
  the person's teams in it (its last moved out, or they run it from outside its teams) shows only to its admins,
  with its buttons and no rows, so they can delete it; anyone else's sidebar drops it (owner, 2026-12-12).
- **No Pro badge** on any space's row, My Work included (owner, 2026-12-11: the space's own page shows its plan). Inside a space the sidebar lists
  its folders and nothing else: a space's images, shapes, walkthroughs and Trash are tabs on the space's own page
  ([A space's tabs](#a-spaces-tabs), owner 2026-12-02; until then a folded **Library** row after the folders held
  them). New Team (a team in a new organisation of its own) is a plain plus
  at the far right of the **Spaces** heading (owner, 2026-11-15), an icon button named "New Team" whose tooltip
  says so to a mouse or keyboard (never on touch); it shows where New Team's row did (signed in, with a
  `teamsHost`).
- **More**: **Recent** and **Archived** (every space's archived files at once), each a row of its own (they span every space, so they belong to no
  space's tabs; the old global Library accordion that held them and the Trash is gone, Work Tracker 1551),
  then the host's own rows (liveworkspace.app's Offline link, below). (Its Timeline row and New count were retired
  in November 2026; an old `/explorer/timeline` address opens Home.)
- **No member counts.** A team's row carries no count of its members (Work Tracker 1554). Home's Spaces and the
  team's People tab still says how many are in it.
- **A team's icon is its logo** (owner, 2026-12-12, Work Tracker 1766). A team whose brand kit has a logo wears it in
  its row's tile in place of the team glyph, fitted whole on the logo's own ground (white for a light-page logo,
  near-black for a dark-page one), the dark logo in dark mode when it has one; the current team's tile gets a brand
  ring instead of the brand fill. A team with no logo
  keeps the glyph ([brand-kit.md](../003-accounts/brand-kit.md#a-teams-logo-is-its-icon)).

**A space opens and folds only when the person does it** (owner 2026-11-24, Work Tracker 1420: spaces opened on
their own, so the sidebar changed shape unasked and a space folded away came back open). A space's row (My Work,
each team, Offline) opens or folds only from the person's own act on it: its chevron (a click or a tap), Right and
Left in the tree, or a drag resting on it (below). Opening a space's page, a folder or an item inside it, from the
sidebar, a breadcrumb, an address or Back, never opens or folds a space, and opening one space never folds another
(this replaces "One space open at a time", owner 2026-11-15). Each space keeps its own state in this browser
(`liveworkspace:explorer-expanded`, in each app's own storage, so each app's Explorer remembers its own), restored on
the next visit; a space with no state kept starts folded, My Work too, and a team the person has left is simply
not drawn, its state ignored. Every open or fold is made to what this browser keeps at that moment, never to the
page's own older copy: another Explorer on the same origin (another tab, an editor's workbench frame) opens and folds
rows too, and a change written over a stale copy put back every space that copy still held open, so a space the
person had folded came back open on its own (owner, Work Tracker 1495). Another tab's change is heard (the `storage`
event) and drawn at once. Where storage can't be read or written, the page goes on from its own copy. If storage is blocked or empty the spaces start folded, without an error. Inside an
open space the folders down to the current folder open, so its row shows (that folder too, so its subfolders show),
this only ever adds, once per change of the rows a view needs, so a folder the person folds stays folded until the view (or
its place) changes (`rowsForView`, `useOpenCurrentRows`). Making a folder opens the rows above it, its space too, so
the new folder is in sight: the person made it there. **Where you are stays in sight:** while the current view sits
inside a folded space, that space's row is drawn as the current row, so the sidebar always shows where you are.

**A drag opens what it rests on.** A drag of an item, a folder or an offline item resting on a folded folder or space
for `DRAG_HOVER_OPEN_MS` opens it, so a folder inside is in reach. The sidebar holds no Trash: a space's Trash is its
page's **Trash** tab, which takes the drop there ([A space's tabs](#a-spaces-tabs)).

**From `sm` up** the sidebar stays on screen as the page scrolls, on every Explorer page: the aside is sticky just
under the header, no taller than the screen less the header and the bottom bar, and a tree taller than that (many
spaces) scrolls inside it (owner, 2026-12-01).

**On a phone** (below `sm`, 640 px) the sidebar folds into a drawer, and one bar is the way in (owner, 2026-11-10:
the menu button beside the page title was "too hidden"). The **sections bar** runs the full width under the page's
header and stays stuck under it as the page scrolls: the header and the bar share one sticky block, so they never
overlap or jump, with no scroll listener (`explorer/PhoneSections.tsx`). It shows the menu glyph, the current view's
name (the title its heading shows: Home, Inbox, Shared With Me, a folder's name, a space's name on any of its tabs,
Search results, Archived; cut with an ellipsis when long) and a chevron pointing right, the way the sidebar slides in from the left. The whole row is one button, 48 px tall,
named "Open Menu, Current: Inbox", with `aria-expanded` and `aria-controls`; the page title and Home's hero carry
no menu button of their own. It opens the sidebar as a drawer the full width of the screen (over the header too),
sliding in from the left (under reduced motion it appears): a top row naming it, **Menu**, with its Help (the Explorer Page article) and close in one pill
([close-button.md](../022-interface-design/close-button.md) "Help and the close, one well"), then the sidebar's groups. The drawer traps focus, locks the page's scroll behind it, closes on Escape, its close, a pick
or any change of view (Back included), and gives focus back to the bar. The editor's panel has no such bar and no
sections: it is a dashboard, and its foot's links lead to the full Explorer.

**The editor's panel** has no accordion, rail or sections (owner, 2026-12-15, Work Tracker 1858): it is the
open item's cards over Home's dashboard ("The editors' panel: Home's dashboard" below). A view picked from a shared menu (Open Containing Folder, a
heading's link) opens the full Explorer there. The editor's pickers show the open item's space first
([media.md](../006-media/media.md#team-galleries)).

#### A space's tabs

Every space's page (My Work, each team, Offline) opens with its header and one row of tabs (owner, 2026-12-02: the
space's pictures, shapes, recordings and Trash moved out of the sidebar's Library rows into the space itself, and My
Work got tabs as a team has). The tabs are one `tablist` (`explorer/space-tabs/SpaceTabs.tsx`), the arrow keys moving
between them, the same on every space and in every app's Explorer:

| Tab                                  | My Work                                                  | A team                                                                                                              | Offline                                                     |
| ------------------------------------ | -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| **Dashboard**                        | `/explorer/dashboard`                                    | `/explorer/team?id=<id>`                                                                                            | none (the index holds none of it)                           |
| **Files**                            | its root list (`/explorer/all`)                          | `/explorer/team?id=<id>&tab=files`                                                                                  | its root list (`/explorer/offline`)                         |
| **Assets**                           | where the host has any                                   | where the host has any, Brand among them                                                                            | none (it keeps no pictures)                                 |
| **Archive**                          | `/explorer/archived?space=mine`, while it holds anything | `/explorer/archived?team=<id>`, while it holds anything                                                             | `/explorer/archived?space=offline`, while it holds anything |
| **Trash**                            | `/explorer/trash`, while it holds anything               | `/explorer/trash?team=<id>`, while it holds anything                                                                | `/explorer/trash?space=offline`, while it holds anything    |
| **Courses**                          | none                                                     | `/explorer/team?id=<id>&tab=courses`, while it has any open course ([A space's Courses tab](#a-spaces-courses-tab)) | none                                                        |
| **People**, **Usage**, **Audit Log** | People `/explorer/people`, Usage `/explorer/usage`       | as before ([A team's page](#a-teams-page))                                                                          | none                                                        |

- **The person's own space** ([own-space.md](../003-accounts/own-space.md)). Once it is an ordinary space it has a name
  of its own ("Ada’s Space"), said wherever this spec says My Work names that space, and its page is any space's: a
  team's header, People, Audit Log and ⋯ menu (Edit Space, Space Logo, Invite Link), with nothing to delete it, leave it
  or put it in an organisation. It stands where My Work does, first in Spaces, at My Work's addresses, which a link
  naming it by its id opens too; its Audit Log is at `/explorer/team?id=<id>&tab=audit`. Until it has a logo it wears
  My Work's disc. Its files name no space to the person whose own it is. While they are alone in it its Dashboard is My
  Work's; with others it is a team's, People included. Someone else's own space is a team in every way but those three.
  The first time it has taken a name, a notice over whatever page is open says "My Work is now called Ada’s Space.
  Nothing in it has changed, and nobody new can see it.", with **Rename Space** for its admins, until it is closed.
- **Private or shared, by who is in the space.** A file's badge, marks and Share words, Empty Trash's warning, the
  Archive's line and New's line go by whether anyone else is in its space, never by which space it is: with one person
  in it a file is Private, with more it is Team. A space in an organisation is never private, since its admins can open
  it. In an editor so do live cursors, presence, mentions and the start screen's Sync switch, from the same list.
- **Adding the first other person** to a space made for someone, by an invitation or the join link, first opens
  **Share Ada’s Space?**: everyone added sees and edits everything in it, how many items that is, and that nobody owns
  it, so any admin can change roles or remove people. **Share This Space** goes on; Cancel adds nobody.
- **A guest's People** (Work Tracker 2194) is My Work's with only them in it. Nobody can be added to it, so nothing on
  it offers to: where Invite by Email stands for anyone else there is one **sign-up panel**, "Work on This With Other
  People", saying what an account lets them do (invite people by email or with a link, up to 5 people in their space for
  free while Pro is on, and that what they made as a guest comes with them), with **Create Account** and **I already have
  one**. Both come back to People, where Invite by Email is then ready. There is no Invite Link, Google Drive or Plan
  card, and the sidebar's Sign In to Use Teams nudge steps aside while the tab is open, so a guest is asked once and is
  never offered an upgrade before they have an account. Nobody owns the space: their row reads **Only admin**, with no
  Owner. The line under My Work's name reads "Everything you make, kept as a guest."
- **My Work's People**, before that (Thomas, Work Tracker 2069), at `/explorer/people`: the owner first ("You, owner", with no
  controls), then everyone they have added, with the same list, roles, Invite People, join link and invitations as a
  team's People. The first press of Invite People or Turn On Link opens **Share My Work?**, which says what anyone added
  will see and edit, everything already in it included, and how many items that is; **Share My Work** goes on to the
  invitation, Cancel adds nobody. On Free it says how many of 5 places are used. Someone else's My Work is a space in the
  sidebar named after its owner, with a team's tabs but no Brand, no logo and no ⋯ actions but Leave.
- **Order**: Files, then Dashboard (My Work's and a team's, [below](#a-spaces-dashboard)), a team's Courses (while it
  has one), Assets (a team's **Brand** one of its kinds), then Archive and Trash (each while it holds something), then a team's People, then Usage (My Work's and a team's, with Pro on) and a team's Audit Log (admins).
  **A space opens on its Files** (owner, 2026-12-16, Work Tracker 1895: "most of the time I actually want to go and
  find a file rather than look at the dashboard"; it opened on its Dashboard from 2026-12-10, Work Tracker 1673): the
  sidebar's My Work and team rows, a team's ⋯ menu's Open, a team made or joined, an invitation accepted, an
  organisation's Teams tab, Search's team results (the Explorer's and every editor's), the space's badge and name in
  one of its folders and the Trash's team crumb all open Files. **Addresses keep their meaning**: a
  team's Dashboard is still `/explorer/team?id=<id>` and My Work's `/explorer/dashboard`, so an old link or a
  bookmark to a Dashboard opens the Dashboard; the doors above name Files (`&tab=files`, `/explorer/all`). Nothing is
  remembered between visits to pick a tab. An organisation's page has neither tab (its Teams tab stays its first).
  Offline, which has no Dashboard, opens on Files as before.
  **A space with no files still has its Dashboard** (owner, 2026-12-13): a new team and an empty My Work show the
  Dashboard tab after Files, open on Files like any other space (its empty state, with New), and the Dashboard keeps
  each card in its own zero state (Recently Changed's
  make-something empty state with New, "No activity yet", Files 0, an empty Trash), never a blank or a broken figure.
  Nothing reads whether a space holds files to decide its tabs.
  Files counts what its root lists once loaded whole (items and
  folders, as the team's Library tab did); Assets and Trash read nothing to count. A page opened straight on another
  tab (`/explorer/trash`, `/explorer/images`, `/explorer/usage`, a team's) reads its root once to count Files, so
  the tabs read the same however the page was reached (`useFilesCount`); on Files the list's own read counts. The
  Dashboard reads it too, once its own read has answered or failed (so its read goes first), and only while the page
  knows no count for the space: the count shows on every tab once known (an unknown count's kept room after Files
  stood as a wide empty gap on the Dashboard, where it never came). Every tab sits the same gap from the next.
  **The Files count shows wherever it can be known, and never leaves an empty gap** (owner, 2026-12-19, Work Tracker
  1991: "quite often the "Files" tab badge just goes missing leaving a weird gap"): in a folder (opened from a link
  as much as from the space), on Files with a filter set, and after a list that couldn't count, the root is read once
  to count it, as on another tab; Offline counts the items and folders at its root from this browser's own list, with
  no read. A count is in one of three states: **known** (the badge), **coming** (a read is out: the badge's room is
  kept, unseen, so the count lands without moving the tabs) and **none** (a root past the index's count cap, a read
  that failed, or a host with no Offline list): no badge and no room, so Files sits the same gap from the next tab
  as every other tab. Once known, the count (or that there is none, past the cap) is kept for the page, so moving
  between tabs and folders reads nothing more.
- **Each tab is its own address**, so Back, a new tab and an old link all land where they should. **Assets is a
  folder of tabs in the row** (owner, 2026-12-11, Work Tracker 1717: "it should work like tab folders in the footer of
  the editor"): on any other tab the row shows **Assets** alone, folded, as a folder chip (the editors' stacked folder
  glyph, `FolderStackGlyph`, and its name on the folder's tinted shelf, the same shared parts as the editors' footer
  tab folders, `@liveworkspace/ui/tab-folder`). Clicking it unfolds the folder in place and opens nothing (owner,
  2026-12-12): the page stays where it is until a kind is chosen, and clicking the chip again folds it. Its
  kinds slide out beside the chip, in the same row, each a tab of the same `tablist`, the open one selected, as an
  open tab folder's tabs do: **Images** (`/explorer/images`), **Shapes** (`/explorer/shape-libraries`) and
  **Walkthroughs** (`/explorer/walkthroughs`), a team's adding `?team=<id>`: the Library pages' old addresses, so
  every old link lands on the same page, with the folder open at that kind. **A team's Brand is the folder's last
  kind** (owner, 2026-12-11, Work Tracker 1720: "Also move Brand under Assets"), after Images, Shapes and
  Walkthroughs, at `/explorer/team?id=<id>&tab=assets&kind=brand`; there is no Brand tab of its own. **My Work's Brand** (owner, 2026-12-12) is likewise its Assets folder's last kind, at `/explorer/brand`: the person's own kit, theirs to change, which was Settings › Brand Kit. A space's page addressed with the Assets
  tab and a kind lands there too (Work Tracker 1717): `/explorer/team?id=<id>&tab=assets&kind=images|shapes|walkthroughs|brand`
  a team's, and My Work's `/explorer/dashboard?tab=assets&kind=…` (or `/explorer/all?…`), read as that kind's own
  address; no kind, or one it doesn't know, is Images. Choosing another kind there moves the
  page; leaving for any other tab folds the folder again. On an Assets page the chip folds the folder too, the
  page staying on its kind, and the folded chip then reads as the selected tab. A space with only some kinds shows only those (a team
  whose host keeps only its brand kit has an Assets folder of Brand alone); one with none has no Assets tab. There is no other switch above the Assets pages. The chip is named "Assets" (its description says how many kinds it holds) and
  says whether it is open (`aria-expanded`); the arrow keys move across the chip and the open folder's kinds as
  across every tab. On a phone the row scrolls as before, and opening the folder scrolls it so the chip and the open
  kind both show. **Images shows in every app's Explorer, in every space** (My Work and each team; Work
  Tracker 1572): images are the platform's, kept by the media service for every app, and every app's API keeps the
  whole gallery (`imagesPath`, [media.md](../006-media/media.md#team-galleries)), so each app's Explorer reads its own
  API with the person's token for that app, never another app's (Work Tracker 1612: a token minted for one app is
  refused by another's API), and a space with none shows the Gallery's empty state, never a missing tab. The Gallery lists a space's images the same from every app's Explorer (an image
  belongs to its space, not to an app); the Show chips narrow it to one app's uses. Shapes and Walkthroughs show where
  the host keeps them; Offline has no Assets tab. Opening Assets from the tabs goes to Images, else the space's first
  kind. Each kind's own toolbar (Find an image and the Show chips, Import, Help) heads its page.
- **Each kind keeps its own page's content** under the tabs: the Gallery's grid and chips, My Work's Saved to Your
  Library and imported shape libraries (a team's Library items alone), and the walkthroughs on the space's items, as
  [media.md](../006-media/media.md#team-galleries), [libraries.md](../006-media/libraries.md#in-the-explorer) and
  [walkthroughs.md](../006-media/walkthroughs.md#the-explorers-walkthroughs) say. Who may do what is unchanged:
  every member sees, uploads and places the team's pictures; only its admins delete one; Shape Libraries' team items
  are tidied by admins alone; anyone may play a walkthrough, and deleting one stays with its recorder or an Editor of
  its item.
- **Brand, in Assets** is a team's [brand kit](../003-accounts/brand-kit.md): its logos, colours and fonts and the
  **Start new team documents branded** switch, in the shared editor (`teams/page/TeamBrandTab.tsx`), at
  `/explorer/team?id=<id>&tab=assets&kind=brand`, where the host can read a team's kit. The older
  `/explorer/team?id=<id>&tab=brand` (saved links, help links) opens the same page, the Assets folder open at Brand.
  Every member sees it; its admins edit it in place and the rest see it read only, "Admins edit · everyone uses"
  beside its title (owner, 2026-12-09: the approved design). It reads the kit only when it is opened. A person's own
  kit is Settings › Brand Kit, so My Work's Assets has no Brand.
- **Switching tabs keeps the page still** (owner, 2026-12-11, Work Tracker 1719: "when I change tab on a space, it
  jitters the screen, it needs to be seamless and smooth transitioning between them"). The head, the tab row and the
  page's edges never move when a tab is chosen: the switch is drawn at once, in the same frame as the click, and only
  the open tab's content changes, fading in over the shared micro duration (`animate-fade-in`, 150 ms; none under
  reduced motion, the layout still held). What holds them: a team's header and tabs are drawn from the team's last
  read while it is read again, never its loading skeleton (`useTeamDetails`); the page keeps a scrollbar's room
  whether or not it scrolls (`scrollbar-gutter: stable`), so a tall tab after a short one never narrows it; the pane
  is held at least as long as the scroll position needs while the next tab loads, so a short tab never pulls the
  page up under the pointer (`useSteadyTabSwitch`); a tab's count keeps a badge's room while it is unknown, so the
  Files count landing never pushes the tabs after it; the Dashboard's Most Used Images draws its last read at once on
  a return; and a loading tab shows a skeleton of its content's size (the Audit Log's included), never an empty pane.
- **The Trash tab** is the space's Trash ([The Trash](#the-trash)). **It shows only while the
  space's Trash holds something, or while it is the open tab** (owner, 2026-12-11, Work Tracker 1716: "don't show the Trash tab if there is nothing
  in the trash"), in My Work, every team and Offline alike. It is hidden until the count is known, so the row never
  shows it and then takes it away; it appears at once when something of the space is deleted (the Explorer's own
  delete counts it before the index answers, and takes it back if the index refuses), and an empty one goes when the
  person leaves it. The count comes from reads the page already
  makes, never a request of its own on each open: the Dashboard's answer (`trash.count`, below), the Trash list
  itself once loaded whole, and Offline's list in this browser; a page opened straight on Files, Assets or Usage
  that has neither asks for the Dashboard's answer once for the page's life (the same answer the Dashboard draws
  at once when opened). **An empty Trash stays open** (Thomas, 2027-01-01, Work Tracker 2193): a link or a remembered
  `/explorer/trash` on an empty one, and the tab once its last item goes, show its empty state rather than moving the
  person to another tab. At rest it is text alone, as every other tab is (owner 2026-12-04, Work Tracker 1581). It is also the
  space's drop target, **hidden or not**: while something of its space drags on the page it appears in its place in
  the row and wakes (dashed, its bin icon, "Drop to Trash"), fills with the brand
  colour while the drag is over it ("Let go to trash it") and swallows the item, as the sidebar's Trash row did.
  **Each Trash takes only its own space's things**: My Work's an item of the person's own (no team) or one of their
  folders, a team's an item of that team, Offline's an item kept in this browser; a drop does what it did (an item
  through its Delete with its Undo, a folder through Delete Folder, an offline item deleted for good after asking).
- **The header**: a team's is the team's ([A team's page](#a-teams-page)). My Work's is its sky disc, **My Work**
  with the Pro badge while the person has Pro and a "Free Plan" pill while they are on Free (owner, 2026-12-12), a link to
  upgrading ([subscription.md](../019-subscription/subscription.md#what-people-see), Work Tracker 2104), beside it a
  "Sync Enabled" pill with Google Drive's logo while My Work has a Google Drive sync, as every space's header has
  ([drive.md](../005-drive/drive.md#a-spaces-sync-enabled-pill), Work Tracker 1782), and one line, "Your personal space, unless you share a pass to open a file". Offline's is its teal
  disc, **Offline** and "Kept in this browser only". Inside a folder the head and tabs stay, Files lit
  ([below](#a-folder-keeps-its-spaces-head)).
- **The toolbar**: under the tabs, one row: the lens's chips (Made by AI, Edited, People, ...) on the left and the
  layout switch, Help and Create on the right (Work Tracker 1607), as every list's toolbar is
  ([explorer-filters.md](../../../liveplanner/docs/specs/013-workspace/explorer-filters.md#the-chip-row)); a view
  that draws no chips (Assets, the Trash) keeps its controls on the right of the row. From `lg`, under a space's tabs, the controls move up into the tab bar's right end, beside the tabs
  (owner, 2026-12-12), leaving the chips (if any) a row of their own; narrower, they stay on the toolbar row. Below `sm` the chips take a
  line of their own under the controls. The row keeps its height while the chips' code loads. A place with no files and no filter set shows no chips (owner, 2026-12-12): there is nothing to
  filter; a filter that leaves nothing keeps them, so it can be cleared.
- **The sidebar** keeps the space's row lit on every tab, and while the space is folded too. A space's row has a
  chevron only while it has folders.
- **The phone**: the tabs scroll sideways under the header, the Assets folder unfolding inside the row.
- **My Work's Usage tab** (Work Tracker 1633): the person's own usage against their limits, the same list as
  Settings' Your Usage and a team's Usage tab (`UsageList`), in the same card as a team's
  (`explorer/space-tabs/MyWorkUsage.tsx`), under the line "Items in your personal library count toward these
  limits.", so it never reads as a team's. It reads the subscription the page already holds (`useSubscription`'s
  `me.personal`): no request of its own. It shows while usage can be shown: with Pro on, signed in, once the service
  has answered; not with Pro off, signed out or offline, and Offline has none. Until then, or after, its address
  (`/explorer/usage`) lands on My Work's Files, as a team's Usage link lands on its Files.
- **Loaded when opened.** Nothing about a space's assets is read until its Assets tab or its Dashboard is open, and
  My Work's Usage list loads from its own chunk when its tab opens ("The sections most visits never open load when
  shown", below).

#### A space's Courses tab

A team's page and an organisation's page each have a **Courses** tab (owner, 2026-12-15: "Courses", not Learn, as the
footer's tours button is Learn): the open courses of the knowledgebases they hold, read from the index's course rows
(one-explorer-contracts.md "[Courses in a space](one-explorer-contracts.md#courses-in-a-space)"), the course itself
staying the knowledgebase's ([Courses](../../../../liveknowledge/docs/specs/030-knowledgebase/courses.md)).

- **A team's**: `/explorer/team?id=<id>&tab=courses`, after Files. Every open course in the team's knowledgebases
  whose audience holds the person, and for the team's admins every open course in them.
- **An organisation's**: `/explorer/organisation?id=<id>&tab=courses`, after Teams. The courses assigned to The
  Organisation, from any of its teams' knowledgebases; for its admins, each course's progress team by team.
- **Shown** while the space holds at least one open course (as Trash shows while it holds anything); its badge counts
  the person's courses not yet passed, as the knowledgebase's Courses tab does.
- **Each course** says its knowledgebase, its pages, its due date, and the person's own state (Not Started, In
  Progress with how many pages done, Passed, Overdue); **Start**, **Continue** or **Look Back** opens the knowledgebase
  at the course (`itemHref` with `?view=courses&course=<id>`). To an admin it also says the space's progress (passed,
  in progress, not started, overdue) and **Results** opens the course in Build with Results open.
- **Its layout** (owner, 2026-12-15: option 4, "List and Course", of four drawn): a short list beside the open
  course, as a mail client's (`explorer/courses/SpaceCoursesTab.tsx`, loaded only when the tab opens).
  - **The list**: a team's grouped To Do, Passed and, for its admins, Not Assigned to You (an organisation's one
    group, Asked of the Organisation), each with its count; Find a Course over five or more. A row is the course's
    tinted tile (one of six tints, by its id), its name, the reader's state in words and colour (Not started, 2 of 4
    pages, Overdue, Passed; an organisation's: how many passed or overdue) and when it is due; an admin's row ends with
    the share passed. The arrow keys walk the rows, the course opening as each is reached.
  - **The course**: its tinted cover with the dot field and dashed rings, its tile on a plate, its name and what it
    covers; four facts (Knowledgebase, Pages, Due, For: "Everyone in <team>", The Organisation, or how many people);
    the reader's pages as steps (Your Progress, its state pill, the next page named); one large **Start**,
    **Continue**, **Look Back**, or **Open** for an admin's course not theirs, "Opens the course in <knowledgebase>"
    beside it. An organisation's has no steps or button of the reader's: it is about the teams.
  - **The space's progress** (admins): a ring of the share passed and four figures (passed, in progress, overdue,
    not started; they don't overlap: past the due date everyone not passed is overdue), with **Results**, which opens
    the course with Results open (`&panel=results`: in Build for its Editors, else Study). An organisation's adds
    **By Team**: each team's tile, people, bar, share passed and what is left, overdue first.
  - **A narrow pane** (under 48rem, or a phone): the list and the course are two screens, **All Courses** going back.
  - **Loading**: the list's rows and the course's shape; **a failed read**: "Courses Didn't Load" with Try Again.
- **Telemetry**: `Courses.Opened`, `Courses.Results`, `Courses.Unread` (the tab's read failed, shown) and
  `Courses.Retry` (its Try Again), through the host's `onWorkspace` (below).
- **Empty** (the tab hidden) never shows; a space whose last course closes loses the tab, an open Courses address
  falling back to the Dashboard.

#### A folder keeps its space's head

Owner, 2026-12-15 (Work Tracker 1836): "when I am in a folder in a space, we don't have the team header anymore, I want
to keep that it helps me to know where I am, put it above the folder name etc, make sure it looks nice." Of the three
directions drawn (the full header with the tabs, a compact space bar, the space merged into the path) the owner chose
the first, on desktop and phone alike. A folder sits inside its space's Files tab, so the page in a folder is the
space's page on Files:

- **The space's own head, unchanged**: a team's header (its badge, name, plan, facts line, the members' discs, Copy
  Link, Invite People and the ⋯ menu, as [A team's page](#a-teams-page)), My Work's or Offline's disc, name and line.
  An organisation's team wears its own header, the organisation named in its line. In a folder the badge and the name
  **open the space** (its first tab, Files at its root), each a button named "Open <space>", and never
  the logo's dialog (an admin changes the logo from the space's own page or the ⋯ menu); the space's name is no longer
  the page's heading.
- **The tabs stay, Files lit**, with the list's controls at the bar's right end from `lg` as on Files. Pressing Files
  there opens the space's Files root; every other tab goes where it always does.
- **Then the folder**: Back and the folder's name, the page's `h1`, as before. Back opens the level above, as
  [The way back](#the-way-back) says. There is **no breadcrumb** (owner, 2026-12-15: "I never asked you to add a
  breadcrumb"): the space's head says where the folder is, and Back goes up. Then the toolbar and the folder's files.
- **Nothing moves going in and out of folders**: the head and tabs are the same elements from the space's Files to a
  folder and between folders, so they never flash, fade or redraw; only the title and the list change.
- **No extra reads**: the head reads the team's details the page already holds (`useTeamDetails`'s last read).
  Moving from the space into a folder, or between folders, asks for nothing more; a folder opened straight from a link
  reads what the space's Files tab opened from a link reads, once.
- **Who sees what**: a team folder's head is the team's page's, so a person not in the team sees the not-found card
  alone, never the team's name, members or actions, and an organisation's admin who entered the team sees what its
  page shows them.
- **The phone**: the same head, its buttons filling the width under the name, the tabs scrolling sideways, then
  Back, the folder's name and New on one line.

Built once in the shared Explorer (`explorer/ItemsPane.tsx` and `ThisBrowserPane.tsx` draw a folder inside
`space-tabs/SpacePage.tsx`), so it shows in every app's Explorer and the site's.

#### One set of widgets

Home's widgets and a space's Dashboard cards are one set (owner, 2026-12-12). A widget draws its data from where it
is shown: on **Home** across every space the person is in (My Work and each of their teams), on **My Work's**
Dashboard from My Work, on a **team's** from that team.

Seven more widgets join the set (owner, 2026-12-13), each off by default and offered by Add Widget:

- **Waiting on Me**: open comments that mention the reader or an assistant's question to them, open actions on them
  (not a card's), suggested edits on their pages and access requests, the newest first. Each opens its place as its
  Inbox row does, a card's comment on the card. A row says what it is on, who and when: "WI-12 Fix login · Priya · 5
  min ago", the card where it is about one, else the file ([Who and what a row says](#who-and-what-a-row-says)). Its
  icon says why it waits: **@** for a mention, the Inbox's Needs your response icon for an assistant's question, the
  action icon for an open action, so the line leaves those words out ("mentioned you", "asks", "Action for you"). The
  row's accessible name and tooltip still say them: "WI-12 Fix login · Priya mentioned you · 5 min ago". A suggested
  edit's line stays whole ("Claude suggests an edit").
- **Due Soon**: the reader's open cards due in the next seven days or already past, the soonest first.
- **Calls**: the live calls on the work the Dashboard's read holds, the busiest first, then the reader's call invites.
- **Pinned**: the reader's own pins in the space, in their order (`GET /space-dash` `pins`).
- **Form Responses**: forms with responses the reader hasn't seen, the newest first.
- **Automations**: what the space's rules' Notify steps told the reader, the newest first (a notice now carries its
  item's `itemTeamId`).
- **Most Used**: what the reader opened most in the space over 14 days (`GET /space-dash` `used`, at most 6).

##### Who and what a row says

Two rules, each written once, for every list of comments (Comments Here, Waiting on Me, the arrival notices, the
browser extension's popup, an app's Collaborate panel, a card's feed; Work Tracker 2144):

- **Who wrote it.** The assistant when an AI wrote it ("Claude Code"), never the person whose token it used; **You**
  for the reader's own; else the person's name; else **Someone**. A comment that mentions the reader names whoever
  mentioned them, whatever was written after it, and an assistant that mentioned them is named as the assistant.
- **What it is on.** The card's number and name ("WI-12 Fix login"), else the file's name. Comments Here, whose rows
  are all on the open file, names the card alone.

The row's second line gives way in that order when it is too long: what it is on is cut first, down to its card's
number and about ten letters of its name, then who, each with an ellipsis, and **the time is always whole**, down to a
360 px phone. A screen reader hears the full line, and a pointer held on a cut or shortened one, or keyboard focus on
its row, shows it. Every widget row that opens a place draws this line (`PlaceRow`), so Form Responses,
Automations and Calls keep their time too.

The editors' panel is the set's third place ([The editors' panel: Home's dashboard](#the-editors-panel-homes-dashboard)):
it draws Home's own dashboard, from Home's layout, under the cards about the open item, which are in no layout.

Waiting on Me, Due Soon, Form Responses and Automations narrow the Explorer's one Inbox read to the space (an
item's team, or none for My Work); Calls, Pinned and Most Used ride in the Dashboard's one read (`calls`, one bounded
statement over the answer's items). Each lists six rows at most and loads only when a layout holds it. Home offers
Waiting on Me, Due Soon, Calls, Form Responses and Automations across every space; Pinned and Most Used are Home's
own widgets already.

They follow the header's **Which apps** too (owner, 2026-12-13): one app chosen reads only its items, its counts
included (`GET /space-dash?app=`, which an app acting for a person can't widen past its own); several chosen narrow
the rows on the page, the counts staying every app's.

- **Where each is offered.** Recently Changed, Shared by Link, Trash and Activity are offered everywhere; on Home they
  read every space at once (`GET /space-dash?all=1`, one bounded read, contracts "[A space's
  dashboard](one-explorer-contracts.md#a-spaces-dashboard)"), their headings leading to Recent and the Trash. Folder
  and Ask Knowledge are offered everywhere too. **People** is for a space others can be in (the person's own once somebody is); the **Inbox**, **Live Now** and **My
  Cards** are Home's only, as they belong to a person, not a space. Most Used Images and File Storage stay a
  space's, as no read spans every space's gallery.
- **Edit Layout on a space's Dashboard**, as Home's ([Edit layout](#edit-layout)), from two columns (a pane 42rem and
  wider). From `lg` it sits at the right end of the space's tab bar, level with the tabs, in the slot the Files list's
  controls use ([The toolbar](#the-toolbar)), so the widgets start straight under the tabs (owner, 2026-12-15, Work
  Tracker 1854); it is there only while the Dashboard is the open tab, as the Dashboard draws it. While arranging,
  Reset, Add Widget, Cancel and Done take its place there (Reset's word hidden below `xl`, the "Escape leaves without
  saving" hint shown from `2xl` and otherwise read to assistive technology as the group's description); the tabs
  scroll, never wrap, if the two meet. Narrower than `lg` the same controls keep a bar of their own over the widgets,
  and in one column there is none: a pane that narrows to one column while arranging leaves it without saving, as
  Home's does. Pressing Edit Layout moves focus to the first of the arranging controls, and Done or Cancel (or Escape)
  puts it back on Edit Layout. The one bar (`home/LayoutBar.tsx`) draws Home's and every space's; editing gives each widget a bar naming its column with Move Up, Move Down, Move Left,
  Move Right and Remove, all real buttons, each announced; A Free space's **Upgrade to Pro** card is one of the widgets: on by default at the top of the last column, removable like the rest, and offered again by Add Widget (owner, 2026-12-12); on Pro, or with Pro off, it is neither shown nor offered. **Add Widget** (the categorised gallery, [Widgets you add](#widgets-you-add)) lists every card the space can
  show, those on it marked Added (Live Now among them: off by default, it lists the space's items edited in the past
  hour, read with the Dashboard, owner 2026-12-13), then Folder and Ask Knowledge, landing at the top of the right
  column; **Reset** puts the default back; **Done**
  saves; **Cancel** or Escape drops the changes. Upgrade to Pro moves and goes like any other widget. Each widget's bar has a grip to drag it by, as on Home: it follows the pointer, the columns make room, and the move is announced. The grip is the only move control on Home and the space dashboards alike (owner, 2026-12-12: no arrow buttons); focused, its arrow keys move the widget (Up and Down in its column, Left and Right across), and Remove stays beside it.
- **The default** is the Dashboard as it always was: My Work's Recently Changed and Shared by Link, Most Used Images
  and File Storage, Trash and Activity; a team's the same with Live Now at the top of its right column (owner, 2026-12-13), People over its Trash and Activity under File
  Storage (under the Trash where the space keeps no images). While a space is on its default the phone stack keeps
  its order (Recently Changed, Trash, Shared by Link first, Activity last); an arranged one stacks in reading order.
- **Each person's own.** Every person arranges their own view of My Work and of each team (owner, 2026-12-12). Kept
  in the account's shared settings as `spaceLayouts` (`@liveworkspace/settings/space-layouts`): a map from the space
  (`personal`, or the team's id) to its three columns, bounded to 60 spaces and 16 widgets a column, the least
  recently saved dropped first; a space with no entry shows its default, and Reset removes its entry. The map is written
  whole, one write at a time, so of two quick changes the newest is what stays. A layout the account would not keep
  stays on the page and says so. A guest's stay
  in this browser. A card the space can no longer show (People once it isn't a team, the images with no gallery) is
  skipped, never a gap.

#### A space's Dashboard

The second tab of My Work and of every team, after Files (Work Tracker 1895; it was the first, and the one the space opened on, from 2026-12-10, Work Tracker 1673:
design A, "Bento overview", picked from three): what is going on in the space at a glance, each part of it leading to
the tab that holds its detail (`explorer/space-dash/`, from its own chunk, `lazy-panes.ts` `SpaceDashboard`).

- **Where it lives.** My Work's at `/explorer/dashboard`; a team's at the team's own address,
  `/explorer/team?id=<id>` (its Files moved to `&tab=files`). An older team link that carries a lens (`q`) and no tab
  is Files, where a lens belongs. A breadcrumb back from a folder, Open Containing Folder, a moved item's Open, the
  editor panel's space and the sidebar's space rows all go to Files, where the folders are (Work Tracker 1895); the
  Dashboard tab, and a link that names it, go to the Dashboard. The space's
  header is as on its other tabs; the sidebar keeps the space's row lit.
- **The stats**, one row of cards over the widgets, each a real number or left out (a card is never a guess, owner's
  design note): **Files** (the live items in the space, "+12 this week" for those made in the past seven days),
  **Changed This Week** (items changed in the past seven days, "5 today"), **People** (a team's: its joined members,
  "2 editing now" while anyone edited in the past five minutes, else how many are invited, else nothing) and
  **Trash** (owner, 2026-12-11, Work Tracker 1687, design option 2 "Trash and Sharing Cards": the File Storage stat
  repeated the File Storage card, so the Trash took its place). Trash counts what the space's Trash holds and says
  when the next go, by the real rule (each item's own purge date, its space's owner's tier: 7 days on Free, 30 on
  Pro, [The Trash](#the-trash)): "3 leaving by 14 Dec" in amber while any are leaving soon (in the last quarter of
  their stay, at most a week, as the Trash's meters turn amber; the date the last of those goes), "20 go at the
  next clean-up" when any are due, as many as the Trash marks "Removed at the next clean-up", counted by the index over
  the whole Trash (Work Tracker 2090; "2,000 or more go at the next clean-up" past the most it counts, and "4 or more"
  from an index too old to count them, when the four on the card are all due and the Trash holds others), moving at
  once with a Restore or Delete Forever, else "Next goes on 2 Jan", and, empty, "Kept for 30 days" (7 on Free).
  A count stops at 999 and reads "999+". Numbers are tabular. Each card is
  a link to its tab: Files to Files, Changed This Week to Files narrowed to Edited in the past 7 days
  (`edited:7d`), People to People, Trash to the Trash while it holds something (an empty Trash's tab is hidden, so its
  stat is a plain card then, leading nowhere). The design's "Edits this week" with its change on last week is not drawn: the index keeps no
  count of a space's edits it could read within its bounds, so Changed This Week stands in its place.
- **The widgets**, each a card (white, a 1px slate-200 border, 16px corners; slate-800 on slate-700 in dark) with a
  heading at its left and, at its right, the tab it leads to ("Files ›"). One rhythm in every card, on every screen
  (Work Tracker 1868): the heading sits 16 px in from the top edge, as from the side (18 px both ways from 64rem of pane), 12 px above the body, and the body
  ends 16 px above the bottom edge. The heading's link keeps a 28 px pill; on a touch screen its 44 px press area
  reaches past the pill (`touch-target`) and never makes the heading row taller:
  - **Recently Changed**: up to eight of the space's items, the last changed first: the app's mark, the name and "Ada
    edited · 12 min ago" (who made the item's newest edit, an agent for its person as Live Now names one, "You" for
    the reader; "Changed" when no one is known). A press opens the item, as any card does (a modified click a new
    tab); its ⋯ menu and right-click are the item's. **Files ›**.
  - **Most Used Images**: up to six of the space's pictures placed by the most items, three to a row, each with a use
    badge ("9×", how many items place it), the heading saying how many items place any ("in 38 files"). A press opens
    Assets › Images at that picture (`/explorer/images?at=<id>`, a team's adding `&team=`): its tile is scrolled into
    view and ringed, as an item arrived from its editor is (`arrived-item.ts`). Pictures nothing places are left out. **Assets ›**.
  - **File Storage**: the total ("3.2 GB of 10 GB" with Pro on), then a bar split by format (PNG, JPEG, SVG, GIF,
    WebP, the rest as Other, then **Files**), with a legend naming each and its size. The space's pictures and the
    files it keeps count, those in its Trash and Archive too; what is made in the apps takes none. **Usage ›** while the Usage tab shows, else **Assets ›**.
  - **Shared by Link** (Work Tracker 1687): what in the space is open to people outside it. The heading counts the
    items with a live share link ("9 files"); a bar split by each item's most open link (**Editor** orange,
    **Participant** sky, **Viewer** slate, **Public**, a Community post's link, the brand's 700, deeper than
    Participant's sky, of a piece with its pill's ink), with a legend counting each
    as File Storage's names its formats; then up to five of those items, the ones to look at first (an Editor or
    Public link, or a link expiring within the week, "Expires in 3 days" in amber, today and tomorrow by the
    reader's calendar), then the last changed: the app's
    mark, the name and its level as a small pill (a globe for Public, a link glyph otherwise). A row opens the item,
    as any card does, where its Share holds the links. "+4 more" unfolds the rest the read holds in place (up to
    twenty); past them, "and 12 more" says how many. Empty: "No share links", "Only people in this space can open
    its files." (My Work: "Only you can open your files, unless you share them."). Expired links are not counted.
  - **Trash** (Work Tracker 1687): the next four items to go, the soonest first: the app's mark, the name and the
    Trash's own day meter and words ("1 day left", amber near the end, "Removed at the next clean-up"), with
    **Restore** in place (the arrow-round glyph, "Restore Q3 Roadmap"), which does what the Trash's Restore does
    (back where it was, its toast) and obeys the same rule: whoever may open the space's Trash may restore from it,
    a person their own, every member a team's. Delete Forever stays in the Trash. A row opens the Trash. Under them,
    "Kept for 30 days. The next ones go on 12 Dec, at the daily clean-up." Empty: the bin, "Trash is empty",
    "Deleted items wait here for 30 days, then they are removed for good." **Trash ›** while the Trash holds
    something; an empty one has no link (its tab is hidden).
  - **People** (a team's only): its joined members, up to eight, those editing now first, then the most recently
    active, then by name: the face (picture or initials, a dot at its corner, green while editing now, grey
    otherwise), the name ("You" after the reader's), and what they are doing: "Editing Q3 Roadmap" within five
    minutes, "Active 1 hr ago" from their newest change or event the read holds, else their role. "+3 more" leads
    to People. A press opens People at that person (`&tab=people&at=<memberId>`): their row scrolled into view and
    ringed the same way. **People ›**.
  - **Activity**: up to twelve of the newest events on the space's items: the face, "**Ada** edited **Q3
    Roadmap**", and when (the clock time today, "Yesterday", the weekday this week, else the date, in the reader's
    locale). The item's name opens it. **Audit Log ›** for a team's admins; nothing for anyone else, whose way to more
    is each item's History.
- **No stats on a Dashboard with People** (owner, 2026-12-12: its cards say the same, better); the person's own space
  keeps its row while they are alone in it.
- **Lit cards** (owner, 2026-12-12: illustrated, modern, on brand, never tacky): no pictures of things. Each card is
  lit in one app's colour as the Living Prism is: a hairline of it along the top edge, a soft glow from the top right
  corner, and the prism's isometric lattice faintly over the glow, only where the light reaches
  (`space-dash/dash-art.tsx`). Each card carries a different app's light, so the page reads as one family. Home's
  widgets are lit the same way (owner, 2026-12-12); a folder or knowledgebase widget takes an app from its id
  (liveknowledge for a knowledgebase), so it keeps its light.
- **The layout.** From `lg` (64rem of pane): My Work's stats three across, then three columns (Recently
  Changed over Shared by Link; Most Used Images over File Storage; a team's People over Trash, My Work's Trash over
  Activity; a team's Activity under File Storage, or under its Trash when there are no images, so no gap opens
  above it). From 42rem: two columns. From 28rem (a tablet beside the
  sidebar): the stats two by two. Narrower, on a phone: the stats one row that scrolls sideways (snapping card by
  card, the next card cut by the edge), then the widgets stacked: Recently Changed, Trash, Shared by Link, Most Used
  Images, File Storage, People, Activity. 16px between everything; every card's heading sits on the same line as its
  neighbours'.
- **Upgrade to Pro** (owner, 2026-12-12, Work Tracker 1757: "Dashboard should have an upgrade to Pro if the space
  (team or my work) is on the free plan"): a card like the other widgets, at the top of the last column (owner,
  2026-12-12: never the full width), on a space whose plan is Free, so Pro is met before a limit is
  (`explorer/space-dash/ProCard.tsx`, its rules in `pro-offer.ts`). It reads the space's true plan, the tier the
  limits use (`/me`: the person's own for My Work, the team's row for a team, which is Pro while it pays
  itself or its organisation covers it), never an organisation's choice of teams. The one card in the brand colour:
  a deep brand gradient with soft glows, a "Pro" chip and "You're on the Free Plan", a heading
  ("Do more with Pro", or "Take this space further" for a team), one line on what Pro adds, then the four biggest steps
  up, each with an icon (owner, 2026-12-12), its figures from the tiers' own table: **Unlimited Version History**
  (from 7 days), **6× the AI** (300 credits a month a member, up from 50), **5 GB of Storage Each** (up from 500 MB) and **Publish to the Web** (public roadmaps and knowledgebases). The organisation's
  Teams tab's Pro advert names the same four.
  Its action, a white button on the brand:
  - **My Work on Free:** "Pro makes room for more people and raises the space's limits in every app." and **Upgrade to Pro**, the upgrade dialog with My Work chosen, whose button is the checkout (as the account menu's Upgrade to Pro).
  - **A Free team, for its admins:** the same line and **Upgrade to Pro**, the upgrade dialog with this team chosen, its button the team's checkout. When the reader also runs the team's
    organisation and the organisation already pays for Pro (its Billing read says so; this team is not
    among those it covers), the line is "<Organisation> pays for Pro. Include this space from its Teams tab."
    and **Open Teams** goes to the organisation's Teams tab, where its Pro switch is once it subscribes. Nothing shows while that read is
    out; if it fails, Upgrade to Pro.
  - **A Free team, for its members:** no card (owner, 2026-12-12): only its admins see it, and a member can't add it
    back from Add Widget.
    Who is an admin is the team page's own live read when it says so: `/me` takes the role from the sign-in's token,
    which can be older than the role (a team made, or an admin made, since), and never shows an admin Ask an Admin.
  - **An X removes it** (owner, 2027-01-01, in place of 2026-12-12's "No Not Now": it is an advert, so it must be easy to
    be rid of). The shared close button ([close-button.md](../022-interface-design/close-button.md)) in its dark tone, at
    the card's top right after "You're on the Free Plan", named and tooltipped **Remove from Dashboard**, on every form
    of the card. One press takes the card away at once, with no question asked, and the widgets close up.
    - It is the layout's own removal: saved at once in the person's layout of that space (one write), so it is theirs
      alone, stays gone after a reload and on their other devices, and leaves every other space's card. Add Widget and
      Reset bring it back. A save that fails says so, as any layout's does.
    - The live region says where it went: "Upgrade to Pro removed. To bring it back, choose Edit Layout, then Add
      Widget." (in one column, which has no Edit Layout, "on a wider screen" too). Focus goes to the next widget's
      heading, or the page's heading with no widget left.
    - While arranging, the X is hidden: the widget's bar has the one Remove.
    - Until the person's saved layout has been read the card waits, so one they removed never shows for a moment, and
      a press never writes over a layout not yet known.
    - A default layout with only this card gone keeps the default's phone order, so no other widget moves.
  - **Never shown** while the space is on Pro or covered by its organisation, while the plan is loading
    or couldn't be read, for a team `/me` doesn't list, with Pro off in the build (a self-hosted deployment), or
    without a subscription provider. It goes at once when an upgrade lands (the page's subscription is read again).
  - On a phone it is the first widget in the stack. Never a banner or a warning colour.
- **Loading** draws each card's skeleton in its own shape (rows, tiles, a bar), never a spinner; the stats draw
  placeholder numbers. A space opened again draws its last answer at once and reads again quietly.
- **Empty** widgets use the shared compact empty state (`CompactEmptyState`): Recently Changed "Nothing here yet"
  with **New**, the Create menu's rows (the space's New, then New Project; Work Tracker 1784), on a space's Dashboard
  and on Home alike; Most Used Images "No pictures in use yet"; Activity "No activity yet"; Trash "Trash is empty"; Shared
  by Link "No share links"; People never empty (the reader is in it). **A failed read** keeps the cards with "Couldn't load this dashboard." and
  **Try Again** over them: Recently Changed, Activity, Trash ("Couldn't load the Trash.") and Shared by Link ("Couldn't load share
  links.") say they couldn't load (never their empty states), and the Files, Changed This Week and Trash stats are
  left out. The gallery failing leaves its two widgets to say so on their own,
  and pictures whose uses couldn't be checked read "Couldn't check which pictures are used", never "No pictures in use
  yet".
- **Who sees what.** Only what the reader may open: the index answers a team's dashboard only to its members
  (checked now, not from an hour-old token: a removed member gets 404 and the Team not found card), and every live
  item in a team is every member's; a person's own space answers only to them. Pictures are the space's gallery,
  which every member sees; people are the team's members, as its People tab lists them. Nothing reached through a
  link, and nothing archived. The Trash card and stat show the space's Trash as its Trash tab does, to the same
  people (a person their own; every member a team's; each with what was archived and then deleted), and the share links
  are those of the space's own items, which whoever may manage the item sees in its Share (the owner of a personal
  item, every member for a team's): nothing anyone sees here they couldn't see there.
- **The read** (contracts "[A space's dashboard](one-explorer-contracts.md#a-spaces-dashboard)"): one bounded index
  request, `GET /space-dash?team=<id>` (none for My Work; `all=1` for Home's, every space the person is in), whose statements ride one batch; the team's members from
  the team page's own read (no second request); the subscription the page already holds; the editors' names from
  the people store; and the gallery's list and usage, the same two reads the Assets tab makes, through one cache kept
  for a minute (`library/gallery-cache.ts`), so Assets opened from the dashboard reads nothing again. The dashboard's
  answer is kept per space for the page's life (at most twelve), drawn at once when the space opens again, and read
  again then, and on [coming back to the page](#coming-back-to-the-page). Each picture's bytes load only as its
  tile nears the screen, four at a time across the page, as the Gallery's do.
- **Keys and screen readers.** Each widget is a `section` named by its heading; every row and tile is one link or
  button named by what it opens ("Q3 Roadmap", "Logo.png, used in 9 files", "Ada Kowal, editing Q3 Roadmap");
  presence never rests on colour (the words say it). Focus rings as everywhere.
- **What a space has configured, audited** (Work Tracker 1687): beside what the cards show, a space holds its share
  links (now **Shared by Link**), its Trash (now the Trash stat and card), open approvals, access requests, paused
  connections, expired invitations and the plan's usage (the runners-up design, "Needs Attention" and "Plan and
  Usage", not picked), its brand kit (its own tab), its invite link (People), automations (each plan's own),
  calendar feeds (personal): those stay where they are.
- **Telemetry**: `Home·Selected` with `Dashboard.Recent`, `Dashboard.Images`, `Dashboard.People`,
  `Dashboard.Activity`, `Dashboard.Trash`, `Dashboard.Links`, `Dashboard.Stat` or `Dashboard.Heading`, sent through the host's Home reports (`onHome`), on
  every app's Home picks chart; never an id or a name.
- **Telemetry, the newer controls** (owner, 2026-12-12): liveworkspace.app's own `Workspace·Selected`, through the
  host's `onWorkspace`, by control only: `Apps.One`, `Apps.Several`, `Apps.All` (Which Apps); `Dashboard.Edited`,
  `Widget.Added`, `Widget.Removed` (Home's or a space's dashboard); `Pro.Upgrade` (the Pro card), `Pro.Badge` (a Free Plan badge); `Invitation.Joined`,
  `Invitation.Declined` (the Inbox's Space Invitations); `Organisation.Restricted`, `Organisation.Unrestricted`,
  `Organisation.AiOff`, `Organisation.AiOn`, `Organisation.CommunityOff`, `Organisation.CommunityOn` (its two switches),
  `Organisation.TeamRemoved`, `Organisation.UpgradeTeam`; `Courses.Opened`, `Courses.Results`, `Courses.Unread`,
  `Courses.Retry` (a space's Courses tab's Start, Continue, Look Back or Open; Results; its read failing; Try Again). Never a team, a domain or a person. The All Apps
  dashboard's **Explorer Controls** tab counts each, against the span before.

#### Offline, a Space

What an app keeps only in this browser is a **Space** of its own (owner, 2026-11-10: "Make This Browser a Space
instead, so it isn't hidden in the Library, but only show it when it contains at least 1 item. Also let me create
folders in it."). It used to be a row under More, after the Library.

**Its name in the Explorer is Offline**, the same word as the editor's badge on such an item (the pill at the top
of an open item) and its other copy: the Space's sidebar row and view title, Home's tile, the pill on Explorer rows and
cards (Archived, the Trash, Most Used and Recent, the Inbox, the editor's Explorer panel), the Trash's and Archived's
groups, menus, toasts and labels for assistive technology ("Moved “X” to Offline.", "Nothing is kept Offline.",
"3 kept Offline"). The owner renamed "This Browser" to "Browser Storage" in the Explorer on 2026-11-10, for clarity,
and the editor's "This Browser" to "Offline" on 2026-11-19. "Browser Storage" renamed to "Offline" by the owner on
2026-11-19, in every product: the Space, pills, labels, help and copy. The code keeps its names (`thisBrowser`,
`ThisBrowserItem`, `BROWSER_STORAGE_COPY`, `/explorer/offline`). Old links keep working: the address never changed.

- **Where.** The sidebar's Spaces group, after My Work and the teams and before Invites and New Team, with the
  browser glyph (`BrowserIcon`) on the teal tile, its count of live items as its badge ("3 kept Offline" to a
  screen reader). It folds and opens like My Work: its children are its folders, nested as My Work's are. Its
  page has the tabs Files and Trash ([A space's tabs](#a-spaces-tabs)).
- **Only while it holds something.** It shows while this browser keeps at least one live item (out of the app's
  Trash and out of Archived), at least one local folder, or at least one item in its Trash (so nothing in its Trash
  is out of reach), and goes when the last goes. It is read from this
  browser's storage once and heard as it changes (no request, no polling, `useThisBrowserSpace`). When it empties
  under a person on its view, the view stays, with the shared empty state: **Nothing kept Offline**, "<Kind>s you keep
  only in this browser show up here.", New (the app's kind kept Offline, and New Folder) and a quiet **Go to My Work**,
  and the row stays while that view is open, so the highlight never vanishes, as Invites' does.
- **Folders.** **New Folder** (the view's header, the row's ⋯ and right-click) makes one, in Offline's root
  or inside the open local folder; each folder's menu (as My Work's folders') has **Open**, **Rename** (in place),
  **New Subfolder**, **Move Folder** (within Offline, never into itself or below it) and **Delete Folder**, which asks first and says
  its folders and items move up a level, to its parent, as an account folder's delete does; nothing is deleted with
  it. They nest as deep as My Work's. Names are trimmed, at most 120 characters, and need not be unique (as My
  Work's). At most 200 folders are kept; New Folder past that says so.
- **A change this browser won't keep.** Its storage can be full or blocked: a move, rename, new folder, delete or
  archive it refuses changes nothing and says "Couldn't save that change. This browser's storage is full or blocked.",
  never "Moved".
- **Moving items.** A live item has **Move to Folder** (a folder button on its row, beside Move to Archived, and on
  its card's menu on Home), which picks among Offline's root and its folders (the placement browser's tree, Offline's
  own); signed in, the account's places are offered too, and choosing one goes through Sync (below). A drag of a
  Offline item onto a local folder (its sidebar row, its card) or onto Offline's own row moves it there, quietly as
  any drop does ("A drop moves quietly", below); Move to Folder still says "Moved “X” to Y." with an
  Undo. Onto an account folder, My Work or a team it asks to Sync, as before. Offline's
  folders are not moved by dragging.
- **The view.** `/explorer/offline` is Offline's root, `/explorer/offline?folder=<id>` one of its folders (an
  unknown id shows the root). The header names it (Offline, or the folder's name) after the header's Back (below), **New Folder**, and the help. The folders show
  first, as folder cards (My Work's card: up to four of its items' local pictures, or the folder glyph while it
  holds none, its name, its count of folders and items, its ⋯), sorted by name; then
  the items as rows, newest change first. The lens narrows both at that level (a folder by its name, an item as
  before), matched in the browser, as My Work's lens narrows its own place. An empty folder is the shared empty state (above,
  "Every empty folder, in every space, is the one empty state"): **This folder is empty**, its line, New and a quiet
  **Delete Folder** link.
- **New in Offline.** A host that can make the app's kind straight into Offline has `create(folderId)`
  (`ThisBrowserHost`): the header's Create and the empty states offer New <Kind>, "Kept Offline, in this browser",
  made in the open local folder (null: Offline's root). The editor's panel and the Explorer page on the app's address
  open the app's new-item route with `?offline=<folderId>` (`root` for the root; `thisBrowserNewHref`,
  `readThisBrowserNew` in @liveworkspace/explorer/this-browser), which keeps the new item in this browser whoever is
  creating and files it in that folder once it is made (`moveThisBrowserItem`; a folder gone by then leaves it at the
  root). It is a full page load, as every other New is, so it makes one from an item /new itself opened in place too. The registry's `offlineNew` says which apps' routes read it: every app's does (each keeps its items Offline). One of
  an app's other ways to make its kind rides along as `?as=` (`create(folderId, variant)`: livehuddle's Start a
  Meeting). A host without `create` offers New Subfolder alone.
- **Sync keeps its place.** Syncing an item that sits in a local folder offers the account folder of the same name
  in the person's own space (matched ignoring case, the shallowest first, then by name; a team's folder is never
  offered), or the top of that space when there is none: the Sync dialog names where it will go. The own space is
  called by its name ([own-space.md](../003-accounts/own-space.md)), My Work until it has one, and its folders count
  as its own whether the index answers them with no space or with that space's id. Both ways of syncing, this dialog and the app's action page
  ([below](#offline-on-liveworkspaceapp)), find the place and put the item there by one shared piece of code
  (`@liveworkspace/explorer/sync-into-place`): sync, read the item back from the index, and move it only when it isn't
  already there. **Pressed before the account's folders are in**, the dialog opens at once and says it is finding
  that folder; Sync waits for them, 8 seconds at most, and Cancel works meanwhile. When they can't be read (or
  take longer), it says so and that the item goes to the top of their own space, with **Choose Folder** to pick another place. Once a
  place has been offered it never changes by itself, whatever loads later. In the editor's panel it syncs and then moves there in place (the `sync-local` path, as a
  drop does). On the page, where Sync hands over to the editor, the Explorer notes the place in this browser
  (`liveworkspace:this-browser-sync-place:<app>`, the item's id and the folder's, for a day) and moves the item there
  the next time an Explorer on this address loads and finds it in the account; a note it can't use (the folder gone,
  the item not synced within the day) is dropped and the item stays in My Work's root. liveworkspace.app's own Offline
  list shows no folders, but the app's action page it sends Sync to reads the item's folder from this browser, and
  offers the same place there. **A folder whose last item
  syncs is kept**, empty: folders are the person's own structure, and one that vanished on its own would surprise
  them. They delete it when they are done with it (the folder's ⋯, and a quiet Delete Folder link on its empty view).
- **The store.** The folders live in the same localStorage list as the items (`liveworkspace:this-browser:<app>`),
  now version 2: `{ v: 2, items, folders }`, each folder `{ id, name, parentId, createdAt, updatedAt }` and each item
  its `folderId` (absent or null at the root). Never content. A version-1 list reads as version 2 with no folders
  and every item at the root, and is written as version 2 at its next write. The app's offline store republishes its
  records, which know nothing of folders, so every write keeps the folders and each item's `folderId` the list
  already held, as it keeps the archive marks; an item whose folder is gone reads at the root, and a folder whose
  parent is gone reads at the root too.
  A tab still running the version-1 code (opened before the deploy and never reloaded) reads a version-2 list as
  empty, and its next write stores version 1 again, so the folders and placements go (never an item: the app's next
  page load lists every record again). Known and accepted: it lasts only while such a tab stays open.
- **On Home.** Offline's opened items are among Continue's and Recent's ([Offline on Home](#offline-on-home)); its
  folders and Trash are reached from the sidebar and the panel.
- **liveworkspace.app** can't read an app's origin storage, so it knows what Offline holds only from the pointers
  each app sends ([Offline on liveworkspace.app](#offline-on-liveworkspaceapp)), and shows it as a Space only while
  they name a live item, by the rule above (owner, 2026-11-25: Offline is in Spaces when it holds something, and not
  shown at all when it doesn't). Its view there, `/explorer/offline`, is flat: no folders, New Folder or New in
  Offline (those are the app's own, in its editor's panel), and its Sync, Delete, Move to Folder and Move to Archived
  go through the app's action page. No app serves an Offline view of its own any more; the editors' panel has no
  Offline of its own (its foot's Explorer link is the way there) beyond an Offline open item's This <Kind> card.

#### The Trash

Deleted items wait in the **Trash** for as long as the space's owner's tier keeps them: 7 days on Free, 30 on Pro
and 30 for everyone with Pro off ([one-explorer-contracts.md](one-explorer-contracts.md) "How
long the Trash keeps an item", Work Tracker 1582). The index's daily sweep removes each one on its own date. It is
the same in every app's Explorer and on liveworkspace.app (owner, Work Tracker 1492: it looked basic, so it was
redrawn):

- **One box at the top** (Thomas, 2027-01-01, Work Tracker 2193): a calendar leaf with the days on it, "Kept for 7 Days"
  or "Kept for 30 Days" (the space's plan, read from the space itself so an empty Trash knows it too; 7 for a guest, 30
  with Pro off and for Offline) and "Then removed for good. Restoring an item puts it back where it was." While the plan
  can't be read, the stay the newest item was given stands in, and with nothing in it "Kept for 7 days on Free, 30 on
  Pro".
- **On Free, Pro's offer is part of that box**, on Upgrade to Pro's ground beside it (under it on a narrow pane): "30
  Days With Pro" and "What's in here now gets the longer stay too.", which the index does when a space gets Pro; empty,
  "Three more weeks to change your mind." **See Pro** for whoever may put the space on Pro, **Ask an Admin** for its
  members. It is not drawn on Pro, with Pro off, for a guest or for Offline.
- **The list's header** says how many it holds ("4 items", "12+ items" while more pages wait) and, in amber, how many
  are leaving soon ("2 leaving soon"), with **Empty Trash** at its right (My Work's and a team's), emptying that space's
  alone. The space's name is not repeated: its page's own header says it. An item is leaving soon in the last quarter of its stay, at least 1 day and at most 7: the last 2 of Free's 7 days,
  the last 7 of Pro's 30, so nothing turns amber the moment it is deleted.
- **Empty**, the box stays, and under it an open bin over "Nothing in the Trash" and "Delete an item and it waits here
  for 7 days, so you can restore it." Narrowed by Which Apps to apps with nothing in it, it says so instead and offers
  Show All Apps.
- **One space's Trash** (Work Tracker 1551): each space has its own, its **Trash** tab ([above](#a-spaces-tabs)),
  listing only what was deleted from that space (`GET /trash?team=<id>`, or `team=personal` for My Work's, which holds
  the space's archived items' too; no new data: a trashed item keeps its team and folder). Anything that lists several
  spaces' deleted items together still names each one's space. Offline's Trash lists what the app's own Trash holds in this browser; each opens in its app, which restores
  or deletes it. Deleting an item anywhere puts it in its own space's Trash, and restoring it puts it back where it
  was, as before.
- **In the order they go** (Work Tracker 2089): the item deleted for good soonest is at the top and the last at the
  bottom, by each item's own date, ties by name, across the whole list however many pages it has
  ([one-explorer-contracts.md](one-explorer-contracts.md) "How long the Trash keeps an item"), in Card View and, until
  a header is pressed, Details View, and in Offline's Trash. Restoring or deleting one takes out its row alone: the rest keep their order and the page its
  scroll position.
- **Rows**, in Details View: the item's glyph, the app's mark, the name, its type and size, the day it was deleted (and
  that an empty one was tidied away) and **a meter of the days it has left**, a
  short bar with its words ("24 days left", "Removed at the next clean-up"), counted to the item's own `purgeAt` and
  filled against its space's days, slate while it has time and amber while it is leaving soon (above). Then **Restore** (with its icon) and **Delete Forever** (the bin,
  named in full and in its tooltip), which asks first. A card has Restore on it and Delete Forever in its ⋯ menu. Every action, its words and who may take it are
  unchanged: the index decides, as before.

#### Archived

**Each space has an Archive, as each has a Trash** (owner, 2026-12-30, Work Tracker 2080): a file somebody in the space
has finished with but wants to keep goes there, out of the way everywhere, still the space's, and closed until it is
brought back (the index's side is [one-explorer-contracts.md "Archived"](one-explorer-contracts.md#items)). The same in
every app's Explorer and on liveworkspace.app.

- **The Archive tab.** Each space's page (My Work, every team, Offline) has an **Archive** tab, before Trash. **It shows
  only while the space has something archived**, by the Trash tab's own rule ([above](#a-spaces-tabs)): hidden until the
  count is known, there at once when something is archived, gone with the last file brought back or deleted, and an address
  to an empty one lands on Files. The count comes in the same answer the Trash's does (`archived` on the Dashboard's
  read), so it costs no request of its own. It takes no drop. Its address is `/explorer/archived?team=<id>`, `?space=mine` or
  `?space=offline`.
- **What it shows.** Drawn as the Trash is: the **band** (`ShelfIntro`: the archive box in an amber tile, "Out of the way,
  kept safe", what is kept here and who can bring one back, and how many), then one card under the space's header with its
  disc, name and count. In Details View each row is the file's glyph, the app's mark, its name, type and size, the day it was archived, **Bring Back**, and
  its ⋯ menu; in Card View, file cards with **Bring Back** on the card, where a Trash card has Restore, for whoever may bring it back (`canBringBackItem`), on desktop and phone. The tab has a **Help** button, as the Trash's has, opening the article on Archived. There is no time limit, so no meter. In someone's own My
  Work a file only they can see there says **Only you can see it**, on its row and on its card, its tooltip why ("A file only its maker sees there" in
  the contracts).
- **Archived, in the sidebar** (under More, after Recent, `ArchiveIcon`) is **everything archived that the person can
  reach**, every space's at once, newest change first, each named by its space ("Design · Archive", which opens that Archive; a long name is cut, never the word "Archive"), its card with Bring Back as in its space's Archive, with what is archived Offline in a group of its own. Its address is `/explorer/archived`, as it always was, so
  old links, an editor's card (`?move=<id>`) and a Search result (`?open=<id>`) land as before. It has no menu, can't be renamed or
  deleted, and takes no drops. It takes no lens: typing opens Search. Empty, it says **Nothing Archived**.
- **Moving one there.** **Move to Archived** (the archive-box icon) in an item's ⋯ and right-click menus, beside
  Change Folder, for anyone in its space who can edit it (`canArchiveItem`, the one rule the index holds), or for one
  kept only Offline (below). Not for a folder or an item reached through a link. It moves at once, the card leaves where it
  was, and a toast says "Moved “<title>” to Archived." with no Undo: what archiving deleted (its links, everyone's Recent
  rows) can't come back, and Bring Back is the way out. Change Folder offers the same as a space of its own.
- **Archiving the open item.** Archived is closed, so archiving the item open in an editor (from the Explorer panel's
  menus, its Current card, or Change Folder's Archived; an account's or one kept Offline) leaves the editor
  for the Explorer, as deleting it does (owner, 2026-11-17, Work Tracker 1240). The panel hands the item to its host
  (`onArchivedCurrent`) once the archive is taken, and says nothing itself; the editor leaves for
  `/explorer?archived=<id>&title=<name>` (`leaveArchivedItem`, `@liveworkspace/workbench/lib/archived`), and the
  Explorer says "Moved “<title>” to Archived." once on arrival (`archivedOnArrival`), with no Undo, then drops both
  from the address. A workbench frame's Explorer takes the same item from sessionStorage, kept for one page load and
  30 seconds (`arrivedArchived`). Archiving any other item keeps the person where they are, with the usual toast.
- **Archived from elsewhere while open.** An archive made anywhere else (another tab, the Explorer on another device,
  MCP `archive_document` or `archive_project`, the CLI) closes the item for everyone who has it open, as a trash does
  (Work Tracker 1242). The index's standing push (one-explorer-contracts.md "Where an item stands") reaches the app,
  whose room closes every session with **4010** (`ITEM_ARCHIVED_CLOSE`, `@liveworkspace/api-schema/room-wire`, reason
  `item-archived`), with no op sent first, since nothing more of an archived item goes to anyone. The editor stops (no
  reconnect) and leaves for the Explorer (`leaveArchivedElsewhere`, `@liveworkspace/workbench/lib/archived`): its
  owner's tab, and a team member's, the way archiving it in place does, with "Moved “<title>” to Archived."; anyone else's
  with `?ended=archived`, which says "That <noun> was archived, so it is closed. If you’re in its space, it’s in the
  space’s Archive." An MCP live
  view says "This <noun> was archived." and the CLI's room stream ends. Its links are revoked only once the standing
  push has been answered, so a visitor who came in by a link hears it was archived, not that the link was revoked. A
  move between folders, a bring back and a restore close nothing.
- **Put away while open in an embed.** An embed is a file shown inside another page: a share link's `/embed` frame, a live
  embed's frame in another file, and the Inbox's card page. Its reader never asked for an app, so it never leaves for the
  Explorer (Work Tracker 2121). When its file is archived, **or deleted**, while it is open, the frame stays where it is,
  the file goes from it, and it shows the card a dead link shows there: **No Longer Shared**, "This <noun> is no longer
  shared at this link. Ask whoever shared it for a new one." It names no file, space or person, in the frame or its
  title, and offers no button, whoever is reading: not Bring Back, not Restore. A reload shows the same card, since
  archiving deletes the link. The room is left for good, with no reconnect. An embed whose connection was down at that
  moment finds out when it next tries to join, from a link that opens nothing. A live embed's frame also tells its host,
  whose element says "This file is no longer there." ([live-embeds.md](live-embeds.md#what-a-reader-sees)), and the Inbox's
  card page says the card can't be opened, as it does for a file already gone. One rule decides
  for every app (`putAwayAnswer`, `@liveworkspace/workbench/lib/archived`): the full editor, in its own tab or in a
  developer tool's workbench frame, leaves for the Explorer as above and shows its deleted card as it always has.
- **Gone from everywhere else.** Home (Most Used, Recent, the hero's count), Recent, Shared With
  Me, the Inbox, every folder and team, and the panel's lists leave it out. Archiving deletes its
  Recent, Most Used and Inbox rows for everyone, so moving it out starts fresh: not in Recent until it is opened
  again. Its own open comments, actions and suggested edits, and a plan's cards and published forms, are back for everyone
  in its space on their own, with no edit (Work Tracker 2091, Work Tracker 2093). Its share links (and password) are
  deleted for good.
- **Search.** Search results and the Search panel find archived documents, each space's, each with an
  **Archived** badge (`ArchivedBadge`, slate, the archive-box icon) beside the title, so it reads as archived. A
  Search panel result says Archived as its hint and goes to `/explorer/archived?open=<id>`, which opens its dialog.
- **Opening one.** It can't be opened: a click, Enter or Open on an archived card doesn't navigate. It opens a
  dialog, "“<title>” is archived", saying archived documents can't be opened or edited, with **Cancel** and **Bring Back**. Its menu offers **Open** (the
  same dialog), **Bring Back**, **Rename**, **Change Folder**, and **Delete <Kind>** (to its space's Trash, from where a restore puts it back
  in the Archive); never Duplicate, Share, Hide from Recent, History, an app's own verbs or Move
  to Archived. An editor address reached directly shows [the editor's archived card](#the-editors-archived-card). `/explorer/archived?move=<id>`, which that card once linked, still opens Change Folder on it.
- **Bringing one back.** **Bring Back** puts it at the top of its own space's Files, open again, and says so. One kept Offline goes to Offline's Files, out of any local folder it was in. Change
  Folder, or a drag onto My Work, a folder or a team in the sidebar, puts it there instead, by the rules any move follows. A drag onto the Trash deletes it as any document.
- **Offline.** A document kept only in this browser archives in this browser alone: its record in Offline's
  list (`liveworkspace:this-browser:<app>`) takes `archivedAt` (`setThisBrowserArchived`) and nothing is
  uploaded: from its Offline row (an archive-box button beside Sync and Delete) or its card's menu on
  Home (**Move to Archived**), on the page and in the panel. Every write of the list keeps the marks it held, since the app republishes its records without them.
  It leaves Offline's view, Home's Recent and Offline's Trash, and shows in Offline's Archive tab and in Archived with the
  **Offline** pill and its local picture (`LocalPreview`). The Explorer's open shows the archived dialog, and the
  app's editor reads the mark (`isThisBrowserArchived`) and shows its archived card instead of opening it. **Bring Back** is a button on its row (`bringBackThisBrowserItem`: the mark and its local folder cleared in one write). Change Folder from Archived offers **Offline** (the mark cleared) and, signed in, the account's places, through Sync as an offline drop does (`sync-local`). **Rename** (a pencil button on its row) edits the name in place: the
  Explorer writes the record's `name` and `savedAt` into the app's offline store (`renameThisBrowserRecord`, as the
  editor's own rename writes them; the page shares the app's origin), then its row in the list, the mark kept. Where
  it can't reach the store, a toast says it couldn't rename. Delete deletes it for good, as any Offline item. On liveworkspace.app, which can't read an app's store, Offline's Archive tab and Archived list the archived ones from the pointers each app sends ([Offline on liveworkspace.app](#offline-on-liveworkspaceapp)): Bring Back, Change Folder and Delete go to the app's action page, and Rename isn't offered.
- **A person going into a team is said first** (livemanage, whose files are private notes about someone): Change Folder
  says **Continue**, then who will see how many records, and moves only from **Move to the Team**; a drop on a team opens
  that step, and syncing one kept Offline into a team says the same (`dialogs/shows-a-team.ts`,
  [sharing.md](../../../../livemanage/docs/specs/013-workspace/sharing.md)).
- **Move Folder** offers what Change Folder does: "Choose a Space" (My Work and every space the person can add to, New
  Team), then the folders of the one chosen, and New Folder. The folder itself and what is under it are never offered,
  and neither is Archived. It opens on the space the folder is in. A person in no team is shown My Work alone, headed by
  its name, unless New Team can be made there.
  - **Within its space** Move Here moves it at once and says "Moved “<folder>” to <place>." with an Undo.
  - **To another space** everything in it goes too, and who can open it changes, so **Continue** takes the place of Move
    Here and the dialog turns to its second step, in the same frame, before anything moves. It says what goes and where
    (the folder, "412 files and 18 subfolders", from one space to the other), **Gains access** and **Loses access** with
    how many people and the first few names ("Nobody" when there is nobody), and only when they apply: share links keep
    working, Community posts stop showing (only into a team whose organisation has publishing off), what is in the Trash stays in the space's
    Trash. **Back** returns to the places; **Move Folder** moves it.
  - **What it says while it can't.** Reading: the step's shape, still, with "Checking what will move…". Files the person
    may not move: how many, each file by name and why, no Move Folder; nothing moves. No longer in one of the spaces:
    said, with Back. Accounts can't be reached: "Couldn't check who gains or loses access", and the move is still
    offered, since the rules hold either way. More than one move holds (5,000 files or 2,000 subfolders): "Move its
    subfolders one at a time." Changed since it was read (somebody added a file): it reads again, says so, and asks again.
  - **While it moves** the button is busy and a bar runs with "Moving 412 files…"; the dialog can't be closed. It moves
    whole or not at all, so there is never a half folder: a failure says nothing moved, with **Try Again**. An answer
    lost on the way is looked up before anything is said.
  - **Then** "Moved “<folder>” to <place>." with an **Undo** that puts the folder and everything in it back. Undo is
    refused, with why, once somebody has added a file to it there. Community posts show again with it.
  - Who may, what each file becomes and what is logged: [one-explorer-contracts.md "Moving a folder to another
    space"](one-explorer-contracts.md#moving-a-folder-to-another-space). Offline's folders keep to Offline ("Offline",
    above), and Archived holds no folders.
- **Change Folder.** "Choose a Space" lists My Work and each team, then, under a divider, **Archived** ("Out of every
  list, and closed") as a space of its own that holds no folders: choosing it and Move Here archives the document.
  It is offered only where Move to Archived would be. For an archived document Archived is where it is now, so the
  dialog opens on the spaces with Archived chosen, and any other place moves it out.

##### The editor's archived card

An archived file's own address, in its app, opens no editor. It shows one card, the same in every app (`ArchivedCard`,
`@liveworkspace/workbench`, drawn by `NotFound`'s `archived`), headed "<Kind> Archived" with the archive box and no 404:

- **For someone who may bring it back** (`canBringBackItem` of the item the index answers them): "This <kind> is in its
  space's Archive, so it can't be opened or edited. Bring it back to its space's Files to work on it again.", with
  **Bring Back** beside Open Explorer. It brings the file back there and then (`PATCH {folderId: null}`, as the
  Explorer's does) and loads the address again, which opens it.
- **For anyone else in the space**, or when the index can't be asked: the same first sentence, then "Anyone in its space
  who can edit it can bring it back.", with Open Explorer alone. While the index is being asked only the first sentence shows.
- **One archived in this browser alone**: "This <kind> is in Offline's Archive in this browser, so it can't be opened or
  edited. Bring it back to Offline to work on it again.", with Bring Back, which clears the mark here
  (`bringBackThisBrowserItem`) and loads the address again.
- **Bring Back that fails** says "Couldn't bring it back. Try again." on the card, and the button stays.
- **Inside someone else's page** (an embed, a workbench frame) nothing can be brought back: the card says who can
  ("Open it in its own tab to bring it back." for one kept in this browser), with the frame's way back where it has one.

#### Favourites removed

Favourites are gone (owner, 2026-11-16, Work Tracker 1155). There is no star anywhere: no **Add to Favourites** or
**Remove from Favourites** in an item's menu, no star marker on a row, card or the panel's rows, no Favourites row
in the sidebar's Library, no Favourites view, filter or sort, and no `favourited` kind in
History. What replaced them is what was always beside them: Home's Most Used and Recent, Search, and folders.

- **Old addresses.** `/explorer/favourites` (with or without a lens) opens My Work, as the retired Unsorted address
  does; on liveworkspace.app it is a retired address that replaces itself with `/explorer/all`
  (`RETIRED_TARGETS`). A panel left on Favourites opens on My Work.
- **The index.** `GET /favourites` and `PUT/DELETE /favourites/:itemId` are gone (404), `view=favourites` is refused
  (400), and an item no longer carries `favourite`. The `favourites` table, left unread when they went, is
  dropped with its rows by migration `0023_drop_favourites.sql` (Work Tracker 1199), so nothing about a favourite
  is stored any more. Old `favourited` events stay out of every History until they age out.
- **Offline.** A local record's `favourite` mark is no longer read or written; an older record keeping one is
  harmless. Take Offline and Sync carry no star either way.
- **Agents.** The MCP and CLI never had a favourite verb; the archive verbs no longer mention favourites.

#### One Explorer, on liveworkspace.app

The Explorer lives on liveworkspace.app alone (owner, 2026-12-12: "consolidate and have the explorer only on
liveworkspace.app and all traffic to explorer goes there"). An app's `/explorer/…` answers a `302` to the same page on
liveworkspace.app (`explorerRedirect` in `@liveworkspace/sites/workspace-proxy`): path and query kept, `?from=<app>`
added so the page wears that app's colours and New makes its kind; the browser keeps the hash. Nothing stays on the
app's address: every `/explorer/…`, Offline's view and a page's payloads (`….txt`) included, answers the `302` (owner,
2026-12-28: "we should never show the explorer on the individual apps except liveworkspace"). Every door from an app
to the Explorer (the editor's logo, Open Explorer, the phone's Apps drawer tile, the account menu, the panel's links)
lands there. Each app keeps its in-editor Explorer panel, which reads the app's own Offline list.

#### Offline on liveworkspace.app

A guest's new item is kept Offline (each app's Save Locations), in the app's own browser storage, which
liveworkspace.app, another origin, can't read: before this a guest who made a mind map and went to the Explorer found
Home empty and the work looked lost. So each app sends the index a short list of **pointers** to what it keeps
Offline, never content, and the Explorer on liveworkspace.app lists them (owner, 2026-12-28). Uploading the items
themselves was ruled out ("guests and bots will create tons of server copies we don't need"), and carrying the list in
the address's fragment (Work Tracker 2018) was fragile and is gone.

- **What is sent.** Per browser per app, one entry: that app's live Offline items in this browser whose first change has been saved, and apart from them its archived ones (touched or not: archiving one is a choice), each list newest change first and at most 50 of its own (`OFFLINE_POINTERS_MAX`, `OFFLINE_POINTERS_ARCHIVED_MAX`), so an archived item never takes a live one's place. Nothing in its Trash is sent. Each is
  only its id, title (cut to 200 characters) and last change; the index adds the app and its kind
  (`{ id, app, title, kind, updatedAt }`). That it is archived is said only by the list it is in. Never content, folders, pictures or when it was archived.
- **When.** The app writes the whole entry from its actual Offline list, never a change on its own
  (`OfflinePointerBoot` in `@liveworkspace/workbench`, mounted once in each editor's root layout):
  - when an item gets its first change after it was made (`updatedAt` past `createdAt`): an untouched new item is
    left out, so a visit that makes nothing, or a bot that opens `/new`, writes nothing;
  - when one is renamed, archived or brought back, or leaves the list (deleted, synced or trashed);
  - at most once a day on any visit to the app (`OFFLINE_POINTERS_REFRESH_MS`), so an entry that expired heals at the
    next visit.

  A change is sent about two seconds after the list settles (`OFFLINE_POINTERS_DEBOUNCE_MS`), once per change, never
  at render. The page remembers what it last sent in this browser (`liveworkspace:offline-pointers:<app>`: who and
  which browser, a digest of the list, and when), so an unchanged list within the day sends nothing. Two empty lists delete the entry; nothing is sent while nothing was ever sent from this browser for that person.

- **Where it is kept.** The index Worker's KV namespace (`OFFLINE_POINTERS`), under `<owner>:<browser>:<app>`,
  for 45 days from its last write (`expirationTtl`, `OFFLINE_POINTERS_TTL_SECONDS`, the same 45 days as a guest token,
  accounts.md "Guests"). Each write starts the 45 days again, so a person who keeps coming back never loses theirs and
  one nobody comes back to goes by itself. Closing the account deletes every one of its entries at once.
- **Owner and browser come from the token**, never the body. A guest: both are the guest id (`guest_…`, one per
  browser and the same on every app and on liveworkspace.app, accounts.md "Guests"). Signed in: the account, and the
  accounts session the token was minted under (its `sid`). One sign-in in one browser is one session on
  liveworkspace.app, shared by every app's tokens (each app's sign-in runs through it) and by liveworkspace.app's own
  workspace token, which carries `sid` too (accounts.md "liveworkspace.app's own token"). A token with no session
  (an older one, minted before `sid`) is refused (`403 forbidden`) on both routes, and its app tries again with
  the next token.
- **Limits.** `PUT /offline-pointers/<app>` is limited per owner (`OFFLINE_POINTER_LIMITER`, 30 a minute; over it
  `429` with `Retry-After: 60`). A list of more than 50, an item without an id of at most 200 characters, a title that
  isn't text or a date that isn't a number is refused whole (`400 invalid_body`). The app's own limits
  (`THIS_BROWSER_MAX`) are far over 50; it sends the newest 50.
- **What the Explorer shows.** On liveworkspace.app the Explorer reads the person's entries once as it loads
  (`GET /offline-pointers`) and shows each as an Offline item: Offline's Space in the sidebar with its count,
  `/explorer/offline` (flat: the local folders stay in the app's own list), and Home's Continue and Recent (so Home is
  no first run), each with the grey Offline pill (`VISIBILITY_TONE.browser`; its name is always Offline), its own
  app's mark and kind. Each opens in its app, on the app's own address. An editor's open-item door
  (`/explorer?item=<id>`) naming one opens Offline with it marked, as on the app's address before.
- **What is archived.** Offline has an **Archive** tab there while any browser's entry holds an archived item, and Archived in the sidebar lists them in its Offline group. They show nowhere else: not in Offline's Files or its count, Home, Recent, Continue or the lists Search reads. Offline keeps its row in the sidebar while it holds only archived items, with no count, so they are always one press away. A door naming one (`/explorer?item=<id>`) opens Offline's Archive.
- **When the pointers can't be reached** (the first read failed: no connection, or the index down) the Explorer can't say Offline is empty, so it doesn't: Offline keeps its row, with no count, and its page and Archived each say "Couldn’t check what’s kept Offline", with **Try Again**, in place of "Nothing kept Offline" and "Nothing Archived". Home says nothing of it. A later read that fails keeps what was shown. A refusal (an older token, an index without the route) is no such failure: Offline lists nothing.
- **Another browser's.** Entries another of the person's browsers sent (signed in: another session) are listed too,
  marked **Offline on another browser**, and can't be opened (their link, card and menu's Open are disabled and say
  why): what they point to is in that browser alone (owner, 2026-12-28). Only this browser's open. An id this browser
  sent hides the same id in another entry, so an item never shows twice. A guest has one browser, so a guest never
  sees another's.
- **Sync, Delete, Move, Archive and Bring Back** (owner, 2026-12-28): liveworkspace.app can't write the app's storage, so each
  goes to a small action page on the app, by a top-level navigation:
  `<app origin>/offline-action?do=sync|delete|move|archive|unarchive&id=<id>&return=<the Explorer's address>`
  (`offlineActionHref`, `@liveworkspace/explorer/offline-action`). It is no Explorer page: it says what it is doing
  ("Deleting…"), does the one thing on the app's storage, sends the app's entry again, and goes straight back to
  `return`. The entry is sent only once the page knows who is here (at most `IDENTITY_WAIT_MS`, 5 s), so a signed-in
  person's list goes as theirs. `return` must be one of liveworkspace.app's addresses as seen from that app's environment
  (`platformOrigins`: production's two hosts, staging's, the local site's) under `/explorer`, else the page goes back
  to liveworkspace.app's Offline instead, so it is no open redirect; `do` must be one of the five, and `id` one this
  browser keeps, else it does nothing and says so with the way back. Delete keeps the Explorer's own confirmation
  (`thisBrowserDeleteCopy`) before it leaves. Sync (signed in only) has none there: the Explorer can't know the item's
  local folder, so whatever needs asking is asked once, by the action page, with the place named (below). The
  action page runs without asking again only when the Explorer on liveworkspace.app sent the person there (the
  referrer's origin is one of those origins; liveworkspace.app sends it, `strict-origin-when-cross-origin`); reached
  any other way it asks first, so a link alone never deletes, syncs, moves or brings back anything. **Move to Folder** picks among
  the app's own Offline folders there (liveworkspace.app doesn't know them), then goes back. **Archive** marks it in
  this browser (`setThisBrowserArchived`), and it moves to Offline's Archive on liveworkspace.app. **Bring Back** (`unarchive`) clears the mark and puts it at Offline's root (`bringBackThisBrowserItem`); one no longer archived is left as it is. A failure says what failed, with
  Back to the Explorer.
- **Where Sync puts it** (Work Tracker 2176). The action page follows "Sync keeps its place" above, as the editor's
  panel does:
  - **An item in a local folder** is asked about first, even when liveworkspace.app sent the person: the place is an
    offer the Explorer could not make. Under "Sync “X” to Your Account?" it says "Into Trips, in <own space>"; "Into <own space>" and that there is no Trips folder there; or "Into <own space>" and
    that their folders couldn't be loaded. While the folders load it says it is finding Trips, **Sync <Noun>** waits
    for them, 8 seconds at most (`FOLDERS_WAIT_MS`), and **Cancel** goes back. Once offered, a place never changes by
    itself. A screen reader hears the offer once, as it settles.
  - **An item at the top of Offline** sent from liveworkspace.app syncs at once, with no question and no folders read;
    its working line says "Into <own space>."
  - **Reached any other way** it asks first, the place named, whether the item is in a folder or not.
  - **Once it has moved** into the folder the page sends the app's entry and goes back, so the Explorer shows the item
    where it is. Pressing twice syncs once.
  - **Synced but not moved** (the folder gone since, the connection lost): the item is safe in the own space. The page
    says so, "Synced, but not moved into Trips" and "It's safe in your account, in <own space>.", with **Try Again**, which
    only moves it and never syncs again, and Back to the Explorer. An item whose place was the top of the own space has
    nothing to say: it is there.
  - A sync that fails leaves the item in this browser, in its folder, and says so. An archived item syncs the same way,
    and is in no Archive once in the account.
- **How the action page looks** (owner, 2026-12-29, Work Tracker 2054): one designed card on the app's page colour,
  the same in every app (`OfflineActionPage`), headed by the app's logo and an Offline pill. Under it sits a small
  inline drawing in the app's own colours of what the verb does to the item, drawn as a sheet carrying the app's
  mini-diagram motif (the empty states' style): **Delete** drops it into a bin whose lid tips open, **Sync** carries
  it along a dotted arc from a browser window up into a cloud, **Move to Folder** lifts it into an open folder, **Move to Archived** lowers it into an archive box whose lid lifts, and **Bring Back** lifts it out of the open box, whose lid closes after it. Every state is drawn and names the item (the
  file's name in a chip with the app's mark): **One moment** (the app's prism, floating) while the page reads the
  address; **the question** (Delete, Sync or Bring Back reached from elsewhere, and Sync of an item in a local folder) shows the drawing at rest, before the act, and for Sync where the item will go, in a framed line with a folder glyph that keeps its height as it goes from finding to found;
  **the folder pick** the folder drawing over a list of Offline and its folders, each with a folder glyph, the chosen
  row in the app's colour; **working** the drawing in motion with a thin running bar ("Deleting…"); **done** the end
  of the drawing with a green tick ("Deleted"), shown only for the moment the page takes to go back (no wait is
  added); **stopped** the item where it was with an amber mark and what went wrong, and Back to the Explorer (with Try Again above it when only the move into the folder failed). The
  drawings are inline SVG (no images); under reduced motion (the system's, or the app's Reduce Motion) they hold
  still on their key frame. On a phone the card fills the width and its buttons stack, the main one on top.
- **Consistency.** Workers KV is eventually consistent: a write is read at once where it was made (the person's own
  nearby location) and within about a minute elsewhere. This browser's entries are read by their keys, never through
  a list, so what this browser just sent shows; another browser's may show up to a minute late.
- **Signing in** moves nothing Offline (each app's "Moving offline items after signing in"): the next visit writes
  the same list under the account and this session, and the guest's entry lapses at the end of its 45 days.
- **The privacy policy** says what is sent, why, where, for how long, and what removes it
  ([site.md "Privacy and terms"](../010-site/site.md#privacy-and-terms-privacy-terms)).

The header is liveworkspace's alone (owner, 2026-12-12): the liveworkspace logo with no second app logo beside it,
and the site header's Product and Support menus, whichever app the person came from; which apps are shown is the Which
apps picker's to say. The page's colours follow the picker too: one app
chosen wears that app's colours, several or All wear liveworkspace's (owner, 2026-12-12).

Signing in is unchanged: an app's sign-in still ends with the one-time hop to liveworkspace.app (accounts.md "Signing in
on the app's own address"), so the session the Explorer needs is already there. A brand-new account whose welcome is
due is sent from that hop to liveworkspace.app's `/welcome?next=<the app's own address>` first (not its callback, whose one-time code would expire meanwhile) (onboarding.md "Who sees
it"), and a sign-in on liveworkspace.app's own page for an app does the same.

**Which apps, several at once.** The header's two-sided switch is now one button showing the chosen apps' logos
(liveworkspace's for All Apps), opening a list to tick: **All Apps**, then each app. Any number can be ticked; none or
every one is All Apps. The choice rides in the address (`?apps=livediagram,liveplanner`), so a reload, a link and Back
keep it, and it shows on liveworkspace.app reached from no app too. One app chosen narrows the lists at the index, as
before; several are read as every app's and narrowed in the page. Counts and Home's widgets narrow for one app and
show every app's for several. **Home's hero** follows it: one app chosen shows that app's hero (its backdrop, words and
kinds); several or All show liveworkspace's (owner, 2026-12-12), and the hero's tiles come from the ticked apps
(["What you can make, on Home's hero"](#what-you-can-make-on-homes-hero), Work Tracker 1831). The button shows up to three logos, then a "+N" for
the rest, and its chevron; on liveworkspace.app's header under 450px, where it shares the row with Product and Support,
it is the first chosen app's logo alone, with no chevron, in a round button; its name ("Which apps: 5 Apps")
still says how many (Work Tracker 1786). Each logo fills its disc (24px on the button, 20px in the list) whatever
mark the host hands in: a host's mark has no size of its own, and Safari drew it at 300px, a grey prism over the header,
the hero's Help and its close on an iPhone (Work Tracker 1832).

**Where Which apps starts** (owner, 2026-12-29, Work Tracker 2051: "when I open the explorer from the landing page of an
app - it should filter the all apps to that app by default. But not when I come from the editor"). An app's own pages (its
landing page, help centre and telemetry dashboard: the header's Explorer or Open Explorer, the footer's Explorer and the
account menu's Explorer) open the Explorer with `?apps=<app>` beside `?from=<app>` (`explorerHomeHref` in
`@liveworkspace/sites/workspace-proxy`, `explorerLandingHrefHere` in `@liveworkspace/account-menu`), so it starts on that
app alone. An editor's links (the panel's Open Explorer, the logo, the account menu, the phone's apps drawer) carry
`?from=<app>` alone and start on **All Apps**; `?from=` never filters. It is only where the page starts: the person
changes it as ever, and nothing is stored, so the next Explorer opened from an editor, a bookmark or liveworkspace.app
starts on All Apps. Automatically Open Explorer's homepage redirect (`OPEN_EXPLORER_TARGET`) skips the landing page, so it
starts on All Apps too.

#### The Explorer on each app's address (before 2026-12-12)

What follows is how the router forwards the routes it still serves: the account reads, signing in and the site's
assets. Offline's pages and payloads were forwarded too until 2026-12-28; they redirect now
([Offline on liveworkspace.app](#offline-on-liveworkspaceapp)), and the Offline bullets below describe the page as it
was on the app's address.

Each app's router answers `/explorer/*` by fetching the same page from liveworkspace.app, so the address bar
keeps the app's name (`liveplanner.app/explorer/recent`): path, query and hash unchanged, no redirect. The
routing is one shared helper, `@liveworkspace/sites/workspace-proxy`, the same for all four apps: livediagram,
liveplanner, livedocuments and livedesign.
What it forwards:

- `/explorer`, `/explorer/…` and the page's payloads (`/explorer.txt`, `/explorer/….txt`) to the same place on
  liveworkspace.app, the app's cookies left behind and liveworkspace's never set on the app's origin. The page is
  never cached (`no-store`, as every page).
- The site's build assets under `/_liveworkspace/…` (the site's `assetPrefix`), a path that never meets the app's
  own `/_next` or `/live`. They are content-hashed and cached for a year. Each router names its environment's
  liveworkspace.app (`WORKSPACE_ORIGIN`: `http://localhost:3000` in local dev, `https://staging.liveworkspace.app`
  on staging, production's by default), so the chunks always come from the build that made the page; a test in
  `@liveworkspace/sites` (`workspace-proxy.test.ts`) holds all four routers to it.
- `/api/workspace/account/…` to liveworkspace's `/api/account/…`: what the page asks of the account (people's
  names, their settings, and their teams: reading them and running them, [Teams](#teams-are-run-in-the-explorer)),
  with the page's bearer token. The editors' panels, on the same address, use the same route.
- `/community`, `/community/…` and their payloads, the same way and with no cookies: liveworkspace.app's Community
  page, which on the app's address is the app's Community (every app's).
  The router's Community step runs first, making the page's head the app's own
  ([007-community](../007-community/community.md) "One page for every app").

In local dev, `next dev`'s overlay font (`/__nextjs_font/…`, requested from the page's origin, not under the asset
prefix) is not forwarded: the router sends it to the app's own editor dev server, which serves the same file. A 500
on it means that dev server is unhealthy (a Turbopack cache error, for one), and restarting the app's `pnpm dev`
clears it. Staging and production never request it.

The page reads where it is from its own address and there is that app's page: the app's live, `www.` and `staging.`
hosts, and locally any `localhost` port in the app's block (livediagram 3100–3199, and so
on, the root AGENTS.md), so the page an app's E2E stack serves on its own port (`:3102`) is that app's too. A local
page can also be told outright: a `<meta name="liveworkspace-app" content="<app>">` in its HTML names the app whatever
the port. An app's E2E stack adds it to every Explorer page it serves, as the router stands in for that app, so its
suites run on any port (an agent's own block, a CI runner's) and never read as another app's. Only a `localhost` or
`127.0.0.1` page reads it: on a live host the host alone decides.

- **Who it reads as.** The app's own session: the app's access token (`POST /api/auth/token`, from the app's
  refresh cookie, asked only while the app's signed-in hint says there is one, and never twice at once), else the
  app's guest token, both of which the index takes. The accounts Worker takes the same token on its account reads.
  The app's silent sign-in runs on the page, as in the app's editor.
- **The header.** The liveworkspace logo leads to liveworkspace.app, the app's logo to the app's home, and the
  account menu is the app's: Sign In and Sign Out are the app's, and its Settings opens the Settings panel here,
  in place. The logo's site switcher marks the app, and each row opens that site's landing page
  ([site-switcher.md](../010-site/site-switcher.md#on-an-explorer-page)).
- **Links.** Items of that app open on the same origin; other apps' items open on their own sites.
  Nothing in Settings links away: the Account section's Profile, Sign-in Methods, API Tokens and Your Data
  draw in place, over the app's token ([site.md "Settings"](../010-site/site.md#settings)), and the Explorer's
  search opens Profile and API Tokens here too.
- **Offline.** The app keeps a small list of its offline items (id, title and dates, never content) in
  localStorage under `liveworkspace:this-browser:<app>` (`@liveworkspace/explorer/this-browser`), written by its
  offline store as it writes. The Explorer reads it: Offline's Space in the sidebar with the count and its
  folders ([Offline, a Space](#offline-a-space)), `/explorer/offline`, its tile on Home, Offline's own
  Trash in its Library, and the opened ones in Home's Recent. Each opens in the app's editor.
  liveworkspace.app can't read another origin's list; it lists the pointers the apps send instead
  ([Offline on liveworkspace.app](#offline-on-liveworkspaceapp)). The apps' old `/offline` pages send people to
  liveworkspace.app's Offline, and a `?convert=…&item=…` they still carry to the item's editor. Each of its rows has **Sync** (signed in) and
  **Delete**, asked first and for good, since nothing else holds the item: the same verbs and confirmation as the
  panel's Offline rows. The confirmation says it deletes only this browser's copy, the one there is, and that
  nothing in the account changes (`thisBrowserDeleteCopy`, the editors' handed-over Delete words it the same). Every
  host has `remove`, so Delete is never missing in one app and there in another, and both delete **in place**: the
  person stays where they pressed it (Offline's view, Home's Recent, the Trash drop) and the item leaves
  the list there, with no page opened and none left (owner, 2026-11-04: Delete used to open the item in the editor,
  delete it and come back). The editor's panel uses its offline store's delete; the page, on the app's own address
  and so the same origin, deletes the record itself (`removeThisBrowserRecord`, @liveworkspace/explorer/this-browser,
  below). Each row says when it last changed in relative words ("Changed 3 hours ago"), its full date
  and time in the browser's locale on hover (`title`), as the panel's rows do; with none, the page and the panel both
  say "Nothing is kept Offline." The view takes the filter lens like My Work (the field and chip
  row), matched in the browser over the list, since the index never sees these items.
- **Offline in the Inbox.** The Inbox's rows from those offline items (actions, cards and threads, which the
  index never holds) are worked out by the app's own code. The editor's panel reads them from the offline store
  directly; for the page, the app also keeps a snapshot of them in localStorage under
  `liveworkspace:this-browser-inbox:<app>` (`@liveworkspace/explorer/this-browser`): the ids of the person they are
  for (the account, and this browser's guest), at most 100 actions and 100 threads, newest first. The app works it
  out again about 1.5 s after its offline store last writes, once a page load and as the panel's Inbox reads, and
  drops it when no offline items are left. The page lists it, with the Offline pill, only to the person it
  names, and hears it change. liveworkspace.app can't read it, as it can't read the list.
- **Take Offline, Sync and Delete.** Where the app's editor runs them (the registry's `offlineConversions`), each of
  the app's own items the person edits and holds themselves has **Take Offline** on its menu, and each live Offline
  row has **Sync** for a person signed in and **Delete** for anyone. Take Offline and Sync copy an item's
  content, which only the app's code knows, so in the editor's panel they run in place and the page hands them over
  to the app's editor at the item's own address (`<itemPath><id>?convert=take-offline|sync&item=<id>`,
  `thisBrowserConvertHref`), which takes the request out of the address, checks the item is the person's to move,
  asks them to confirm, and runs the app's own conversion. **Delete runs on the page**, in place: removing a record
  needs no knowledge of what it holds. The registry names each app's offline store (`offlineStore`: its IndexedDB
  database, which is also the name of the app's offline-ids BroadcastChannel, and its object store; the editors read
  their names from it, so the two never drift). `removeThisBrowserRecord(app, id)` opens that database at whatever
  version it is (never creating or upgrading it), deletes the one record in a single transaction, tells the app's open
  editor tabs on its channel (`{ kind: 'remove', id }`, as the editor's own delete does) so none keeps routing writes
  to it, drops it from Offline's list (so every view hears it go) and its rows from the Inbox snapshot. The last edits a
  closed editor page left on it (`<database>:unsaved:<item id>:…`) go with it. It goes
  for good, as the editor's Offline delete does; nothing goes to a trash. A page can close before that write lands (an
  IndexedDB write needs several events, and a closing page gets none), so a confirmed Delete, here or in the editor's
  panel, and the Rename of an archived item are first kept in localStorage (`<database>:pressed:<item id>`,
  `@liveworkspace/explorer/this-browser-pressed`) and dropped once they land. One left behind is finished as an
  Explorer next lists the app's items: a delete only where the record has not been saved since it was pressed, a rename
  only where the name is still the one it replaced. Each is read again at its turn, so one pressed since is what is
  finished, never put back to the older. The rename never moves the item's time back. Where the record can't be removed that
  way (the database or store isn't there yet, an editor not opened since an upgrade renamed its store, or IndexedDB
  fails), Delete falls back to the hand-over: the page leaves a note for that one item in this tab's session storage
  (`markThisBrowserDeleteConfirmed`) and opens the item's address with `?convert=delete`, and the editor takes the
  note (once, for that item) in place of asking again, deletes it and comes back to `/explorer/offline`. A
  `?convert=delete` link without the note asks first. A request that
  reaches Offline's view instead (`/explorer/offline?convert=…`, an older `/offline` link) goes on to the
  editor the same way. A link alone never moves or deletes anything.
- **Offline on Home.** An opened Offline item is one card among Recent's others, the same size and
  shape as the rest of its group (a thumbnail area, the title, and a line with the **Offline** badge and when it
  was opened). It has no server snapshot (none leaves the browser), so its thumbnail is the drawing its app keeps in this
  browser ([Offline previews](#offline-previews)), else the logo of the app that owns it, in its accent
  (`LocalPreview`): the same picture on its Offline rows, on the page and in the panel. The **Offline** badge, in teal (no app's accent and no status colour, with its icon and words), says where it lives; the logo says whose it is. It has the same ⋯ menu and right-click as any card, with Offline's own verbs: **Open**, **Sync**
  (signed in, as Offline's rows offer it: in place in the panel, handed over to the editor on the page) and,
  where the host has `remove`, **Delete**, asked first and in place (the card leaves Recent where it was). It drags as
  the others do, and each target means what it can for an item the account doesn't hold. On **Offline's Trash** it
  is deleted for good after a confirmation, since nothing else holds it; a host without `remove` (none today, kept for
  a host that can't reach the app's editor) makes the drop say so and offer Open, as Offline's Trash does. On a **folder**, My Work
  or a team it has to be synced to the account first, so the drop asks to Sync: in place, it then moves there; on
  the page Sync hands over to the editor, and the dialog says it can be moved once it's in the account. Signed out,
  the drop says to sign in and sync it first.
- **Teams.** Made, run and answered here, as on liveworkspace.app: the accounts Worker takes the app's token for
  them ([Teams](#teams-are-run-in-the-explorer)). After a change the app is asked for a fresh token, which names
  the teams as they now are.
- **The Library and Settings.** The Image Gallery, Shape Libraries and Walkthroughs are read from the app's own API on
  the same origin (`imagesPath`, `shapeLibrariesPath`, `libraryPath`, `walkthroughsPath`), for the space the page is
  in ([A space's tabs](#a-spaces-tabs)). My Work's Gallery lists the person's images from every
  app (a team's, the team's), and its "Used
  in" badge counts every app's items that place one: another app's item is named with its app and opens there
  ([media.md](../006-media/media.md#usage)). Over its grid, a **toolbar** (owner, Work Tracker 1491: two filters made
  one picture hard to find): **Find an image**, a field that keeps the images whose name holds every word typed, in
  any order and case ("logo dark" finds "Dark Logo v2.png"; an unnamed one is "Untitled image"), cleared by its ×
  or Escape; and the **Show** chips, one row that scrolls sideways on a phone: **All**, **Unused** and one chip per
  app whose items place an image (its logo and name, in the Explorer's order of apps), each with how many. An app's
  chip keeps the images that app's items place, the Trash's too (another app's use names its app; an older api's
  unnamed use is the host's). Pressing the chip that is on goes back to All; the field and a chip narrow together.
  Unused keeps only the images checked and found placed nowhere ("Not used"). All of it reads the list and usage the
  Gallery already loads, so it costs no request, and the counts are worked out once per read or delete, never per
  keystroke. With nothing left the grid says why: no name matches (with Clear Search, and Show All Images under a
  chip), no image left in that app (after a delete), or no unused image (below). An image whose usage could not be checked reads "Couldn't check" and is
  never counted or shown as Unused ([media.md](../006-media/media.md#usage)); nor is one a Library item holds,
  which reads "In Library". It starts on All each visit, applies to the grid as it stands (a delete takes the
  card out at once), and when every image is in use it says so with an empty state that offers All again (when some
  could not be checked, the empty state says that instead of calling them all in use). The
  field shows once the gallery has images, the chips once it has images and the host reads usage; the editor
  panel's compact Gallery has no toolbar and stays on All. An upload is checked against the media service's types and 10 MB cap
  (`@liveworkspace/api-schema/image-limits`) before the file is read or decoded, so an oversized file is refused
  at once rather than after it is sent. Signed in, the bottom bar has a Settings button beside Appearance,
  opening the Settings panel in place, filtered to the app with All beside it ([site.md](../010-site/site.md#settings)), as the
  account menu's Settings does; `?settings=` addresses open the same panel here, on the section they name
  ([site.md](../010-site/site.md#the-explorer-explorer)).
- **Telemetry.** Every event counts for the app, sent to liveworkspace.app's telemetry service.

The extra hop cost one Worker-to-Worker fetch on the HTML and payloads (assets cached at the edge); since
2026-12-28 there is no hop: an app's `/explorer/…` redirects to liveworkspace.app
([site.md](../010-site/site.md#on-an-apps-own-address)).

The editors' floating Explorer panel and move-to-folder picker use the same package, inside each app.
The panel is never docked and never open on its own: in every editor it starts closed, is never reopened
from a remembered state, and opens only as a popover from the app's logo at the canvas's top left (Work Tracker
2042, owner 2026-12-29: "remove the hamburger menu and make it so the logo click on desktop opens the explorer panel
rather than the explorer page navigation"), closing on a press outside, Esc, the logo again or opening an item. The
logo is a button named **Explorer** (with the Inbox's count, as the hamburger beside it was before), `aria-expanded`
while the panel is open, and focus goes back to it when the panel closes; it no longer goes to the Explorer page,
which the panel's **Open Explorer** does. On a phone the logo keeps opening the Apps drawer, unchanged. Its code loads the first time it opens (fetched ahead
once the editor is idle). The editors' status screens (deleted, couldn't load, not found) show neither the panel
nor the menu button.

##### The editors' panel: Home's dashboard

The panel keeps the person in the editor and shows what is about the open item, then **Home's own dashboard** (owner,
2026-12-30, Work Tracker 2057: "I want it to exactly use them. I don't want it to duplicate them and rebuild them. I
want it to be the same widgets", "if I edit the dashboard on the Explorer home, I get that same dashboard in the Explorer
panel"). It replaces the mini dashboard of Work Tracker 1858, which kept a layout of its own and drew its own Recent,
Live Now, Waiting on Me and Due Soon. It has no Inbox list, rail or sections: the Inbox, the spaces, their folders,
Libraries and Trash, and Offline are the full Explorer's, one link away in the panel's foot.

- **About the open item**, on top and outside the dashboard: **This <Kind>** ("This Diagram", "This Plan"), the open
  item's card ("This <Kind>" below), across the panel; under it, side by side, **Comments Here** (open comment threads
  and actions on it from the Explorer's one Inbox read, the newest first, each opening the exact place it is on, as its
  Inbox row does: a card's comment opens the card on that thread, whichever column and tab the card is in; only where
  the app has an Inbox. A row about a card names it, "WI-12 Fix login", before who wrote and when, and a long card name
  is cut first, the time never; Work Tracker 2123, [Who and what a row says](#who-and-what-a-row-says)) and **Here Now** (its live call, who is in it and
  Join, from `GET /items/:id/calls`; and who else edited it
  in the past hour, from the every-space Dashboard read). They make no sense on Home, so they are never in its layout,
  never moved or removed, and have no widget menu. With nothing to show each is one quiet line ("No open comments
  here", "Nobody else here now"), so the dashboard stays in sight. An item kept only in this browser has This <Kind>
  alone: no index knows its comments or calls.
- **Your Dashboard**, under a heading line that says **Same as Explorer Home**: the very component Home draws
  (`HomeDashboard`, `explorer/home/`), with Continue, Pinned and every widget, in the order, columns and settings Home
  has them. Nothing is copied: a widget added to Home, a look changed or a setting made is in the panel with no work of
  its own. One read fills both ([The read](#the-read)).
- **One layout.** The panel and Home read and write the one saved layout ([Edit layout](#edit-layout), "Saved"): add,
  remove, move or customise a widget in either and the other shows it, in every app's editor. The panel reads it each
  time it opens and when the person comes back to the page, and so does Home. The panel's own layout
  (`liveworkspace:explorer-panel-layout:<person>` in the browser) is retired: Home's wins for whoever had both, and the
  old one is cleared as the panel opens.
- **The same person.** Every editor tells the panel who the person is, a guest included, as the Explorer page does, so
  their own edits are never "Someone" and every widget Home offers a guest is offered here.
- **What differs in the panel**, and nothing else does:
  - **The open item is left out** of Continue, Recent, Live Now and Most Used, as This <Kind> shows it: Continue would
    otherwise always offer the item already open. A pin of it stays in Pinned.
  - **Two columns from 50rem** of dashboard (Home's from 60rem), so the popover draws two columns on a small laptop too.
    Narrower it is Home's one column, main then side.
  - **The top row is two halves**, Continue's preview over its words, so at the panel's width the preview is a wide
    picture and a pin's tile is as broad for its height as on Home (Work Tracker 2094: they came out "really tall, but
    really not very wide").
  - **Edit Widgets** is Edit Layout, in the panel's header under the name the owner gave it there, and it works in one
    column too, so a narrow window can still arrange. Leaving with Escape closes the arranging, never the panel.
  - **The widget menu** (below), which the editors have and the Explorer page doesn't.
- **New <Kind>.** The panel header's first control (owner, Work Tracker 1915: "add a New Canvas button to the left of
  Edit Widgets"), makes a new item of the app's kind without leaving for the dashboard: **New
  Canvas** in livediagram, **New Plan** in liveplanner, **New Document** in livedocuments, **New Design** in
  livedesign, **New Knowledgebase** in liveknowledge, **New Site** in livesites and **New Person** in livemanage; in livehuddle, which makes a Space or a Meeting, it is **New**
  with a chevron opening the same choice as its dashboard's New. It is Home's New (`NewItemButton`, with no place):
  the panel is no place of its own, so the item lands where Home's New puts it, through the editor's own create path, the same `/new` flow, defaults and `Created` event, and opens.
  It looks like Edit Widgets after it (a ghost button: the plus and its words, 14 px icon, the same height, weight and
  spacing, hover, focus ring and pressed wash, light and dark); once pressed it reads busy until the new item opens.
  On a phone's sheet it is the plus alone, named in full, 44 px square. It hides while Edit Widgets is on ("Don't
  show it when Edit Widgets mode is on") and comes back when arranging ends, and it is not drawn where the editor
  offers no New (`canCreate` false, as its ⋯ menu then has no New <Kind>).
  Every visitor who can open an editor can make their own item in it (a guest has the full feature set; a view-only
  share's viewer makes their own), so it shows for them: it is never a button that fails.
- **Open Explorer.** After New <Kind>, before Edit Widgets (Work Tracker 2042, owner 2026-12-29: "Add Open Explorer
  between New Plan and Edit Widgets"): the panel's way to the whole Explorer, now the logo opens the panel. It looks like New <Kind> (the Explorer's four-tile icon and its words; the icon alone on a phone's
  sheet, named in full, 44 px), and is a link, so a middle-click or Cmd-click opens it in a tab of its own. It goes to
  the one Explorer on liveworkspace.app, opened from the app (`?from=<app>`) on the place that holds the open item
  (`?item=<id>`, "Opening from an open item"), from `explorerItemHrefHere` (`@liveworkspace/account-menu`), never to an
  Explorer of the product's own. The ⋯ menu no longer has an Open Explorer row: the header shows it. Like New <Kind>
  it steps aside while Edit Widgets is on, the header then holding the arranging controls alone.
- **The header's order** (owner, 2026-12-29): **New <Kind>**, **Open Explorer**, **Edit Widgets**, then the ⋯ menu.
  New <Kind> and Open Explorer show at once, before the dashboard's code has landed.
- **Edit Widgets** (Work Tracker 2053, owner 2026-12-29: "bring the Edit Widgets button back beside the right-click
  menu, as a clear way into rearranging") arranges with Home's own controls ([Edit layout](#edit-layout)): the header
  holds the hint "Drag by the grip. Escape leaves without saving.", **Reset**, **Add Widget**, **Cancel** and **Done**,
  and each widget wears its edit bar. Done saves to Home's layout; Cancel or Escape drops the draft. As on Home, Recent,
  Inbox, Live Now and Most Used move but are never removed.
- **The widget menu** (Work Tracker 2039). Every dashboard widget opens the one widget menu every app's widgets share
  ([widget-menu.md](../011-workbench/widget-menu.md)): a right-click, a touch long press, the Menu key, Shift+F10, or
  Enter on the widget itself (each is a stop in the Tab order, a named group with the focus ring). Its header names the
  widget; then **Customise…** where the widget has a choice to change (a Folder's folder, Ask Knowledge's
  knowledgebase); **Move Up**, **Move Down** and **Move to Side Column** (**Move to Main Column** from the side), a move
  that can't happen greyed in place; **Add Widget…** and **Reset Widgets** (greyed while the layout is the default); and
  **Remove** last, on Continue, Pinned and any widget the person added. A right-click something inside already took (a row's or a card's own ⋯
  menu) keeps it, and text being typed keeps the browser's menu. Outside Edit Widgets each change is saved at once: a
  move is said ("My Cards moved to place 2 of 5 in the side column."), and **Remove** and **Reset Widgets** say so in a
  toast with **Undo** ("Removed My Cards.", "Layout reset to the default."). While arranging they change the draft. From
  the keyboard the focus stays on a widget that moved, and after a Remove goes to the next widget. While a widget's menu
  is open Escape closes the menu first.
- **No panel on a phone.** A phone opens no Explorer panel at all: its logo opens the Apps drawer, whose Explorer tile
  goes to the Explorer page ([phone-apps-drawer.md](../011-workbench/phone-apps-drawer.md) "The rule", Work Tracker
  2023). The panel's sheet form (`popoverSheet`, which a phone drew before) keeps its layout: everything in one column,
  Home's phone look, the widget menu a bottom sheet on a long press. As on a phone's Home there is no arranging mode, so
  no Edit Widgets. Every control there is at least 44 px.
- **The foot** keeps the product's links (Home, Explorer, Community, Help) and adds **Inbox** with its count at the
  right, which opens the full Inbox.
- **Cost.** The panel's code still loads the first time it opens. This <Kind>, New <Kind> and Open Explorer are in that
  chunk; Comments Here and Here Now are one chunk of their own, and Home's dashboard another, fetched as the panel mounts
  and shown with a loading look meanwhile, its widgets each a chunk of their own as on Home. The widget menu is the
  editor's own code (it already ships the workbench's ContextMenu), opened from one opener for the whole panel. Its reads
  are Home's one items read, the Explorer's one Inbox read (as the foot's count reads it), the open item's read and its
  calls, and the every-space Dashboard read Here Now shares with any widget that needs it.

**The editors' panel: its size and the scrim.** On a desktop or tablet the popover is roomy: up to **64rem** (1024 px) wide (Work Tracker
2094), the first width whose dashboard passes the 60rem Home itself needs for two columns with a scrollbar beside it. It
leaves 10rem of the window to the editor on a smaller laptop, down to 44rem wide, and is always kept 1rem inside the window, and up to **45rem** (720 px) tall, kept on the canvas below its button and 24 px short of the
canvas's bottom edge; the dashboard fills what the header and foot leave, never shorter than 18rem, and scrolls when
its widgets are taller. The canvas stays in sight beside the popover at 1280 px (a fifth of the width), and the size
lives once in the package (`EXPLORER_POPOVER_WIDTH`, `EXPLORER_POPOVER_HEIGHT`) for every editor. On every screen size a **scrim** sits behind it: translucent
slate (lighter in light mode, deeper in dark), fading in where motion is allowed, over the canvas and its chrome but
under the panel and everything the panel opens (its menus, dialogs and legends); the editor's header keeps its own
layer above, its menus live. A press on the scrim closes the panel, as a press outside always did, and never reaches
the canvas under it; Esc still closes it wherever the focus is (an open widget menu closes first, and while arranging,
Esc leaves the edit first); either way focus goes back to
the logo. While the panel is up no editing key reaches what lies behind the scrim: Delete deletes nothing there, a letter
takes no tool, undo waits. Only the search chords (Cmd/Ctrl+K, Cmd/Ctrl+.) still answer, since search opens above the panel.

**This <Kind>** (the Current card) shows the item open in the editor on top of the panel whenever there is one: a
dashboard card headed "This <Kind>", **Share** at its heading's right (the item's Share dialog; none for an Offline
one), then its picture (a 16:9 frame 64 px tall), its name (click to rename), where it lives and when it changed, and
its ⋯ menu. The host's notice (the sign-in bar) sits under it. The index's copy
draws it when the index has the item. An item kept only Offline, which the index never holds, is drawn from
Offline's list instead: its title, the app's picture of a local item (`LocalPreview`), the **Offline** pill
and "Updated <relative time>". Its name renames it through the editor's own rename (the app's offline store, which
writes Offline's list), and its ⋯ menu and right-click are Offline's (**Open**, **Rename**, which opens the same name field, **Sync <Kind>**
signed in, **Delete <Kind>** asked first, for good; Thomas, 2026-12-29: "I can't rename my site in the ... menu"). Nothing about it is sent to the index. The editors read the index's copy
through the package's `useOpenItem`, which reads again when its host says the item changed: a move can save after the panel
has closed, or be undone from its message.

- **Which card.** The editor says whether the open item is kept only in this browser (its own offline check, the
  same that draws its header's Offline badge). While it is, the card is Offline's, whatever the index
  answered before (a Take Offline while the panel stays mounted), and the index is not asked for it. When Offline's
  list does not hold it yet (a fresh **/new** item before the list has heard of it), the card is drawn from
  the editor's own title, with the **Offline** pill and Offline's menu all the same (Work Tracker 1165).
  Signed in or out makes no difference: only Sync needs an account, and its row is there only then.
- **Asking again.** The index is asked for the item on every opening of the panel, again when the item stops being
  local (a Sync in place), and again when the page comes back into view while the panel shows (a rename, a move or an
  edit made in another tab). So the card's name, place, picture and "Updated" time are the index's as of the opening,
  never a copy from an earlier one: a rename made anywhere (the Explorer page, another app, an agent) shows the next
  time the panel opens or the page is looked at again, with no reload, and the picture is asked for at the item's
  current version (Work Tracker 1461, 1471). While a read is on its way the card keeps the copy it has; a read that
  fails keeps it too, and one that finds nothing (an item the index has not registered yet) draws no index card.
- **Its name follows the newest rename.** The index holds the item's title, and tells the item's app each rename
  ([contracts](one-explorer-contracts.md) "An item's name", Work Tracker 1567), so the editor's name and its browser
  tab follow a rename on the Explorer page or of a row in the panel too. The editor's title can still be older for a
  moment (the call is off the rename's path, and one lost twice leaves it until the next rename, Work Tracker 1461).
  So the card shows the index's title as read, and the editor's only once the editor's changes after that read: a
  collaborator's or an agent's rename that reaches the editor through its live room shows on the card at once, while
  the panel is open, with no read of the index (Work Tracker 1028). A rename from the card or a menu lays the
  Explorer's overlay over it while the index takes it, as on every row.
- **Rename from the search.** Each editor's command palette offers **Rename <Kind>** (Rename Canvas, Plan, Design,
  Document, Space). The editors have no header bar, so the card's name is where the open item is renamed: the command
  opens the panel from its menu button (left open when it already is) and the card's name field opens with the name
  selected, as a click on the name does. The editor hands the panel a request (`renameCurrentRequest`, a number, 0 for
  none) and clears it once the card took it (`onRenameCurrentHandled`), so the field opens once per command, including
  when the panel's code is still loading. A request the panel closes on before the card shows is dropped, never kept
  for a later opening. Someone who may not rename the item gets the panel open on its card and no field. The command
  is left out where the panel cannot open: in Zen mode and in a workspace frame, where an app has them (on a phone, upright or held sideways,
  which withholds the panel, it opens nothing).

#### Opening on the Explorer

**Automatically Open Explorer** (`autoOpenExplorer`, a common setting kept in `all`,
[accounts.md](../003-accounts/accounts.md#common-settings)) is a switch in every app's **Settings › Explorer**, directly
above **Show Home Banner**, off by default: "Opening the homepage while signed in takes you straight to your
Explorer. A link to the homepage from inside the app still shows it." While it is on, an app's homepage
(`www.<app>.app/`) and liveworkspace.app's answer with the Explorer's Home (`/explorer/home`) on the same address.

The homepage never waits for the account. The setting is mirrored into one first-party cookie on each address,
`lw_open_explorer=1` (host-only, `Path=/`, `SameSite=Lax`, `Secure` on https, `Max-Age` 400 days), by every page
that reads or writes the person's settings there (`syncOpenExplorerCookie`, `@liveworkspace/sites/open-explorer`):
the editors' preferences on each write and each server read (not the editor in a workbench), and the Settings
panel's store (`@liveworkspace/settings-ui`) on each read of `all` and each change it holds, which covers the
Explorer and the panel on every address. Off, the cookie is cleared. A change made in one app or on one device reaches
another app's address the next time its Explorer or editor reads the settings there, and that address's homepage
follows from then on.

- **On an app's address** the router answers before anything else it routes, after the bare domain's `301`
  (`openExplorerRedirect`): a `302` to `/explorer/home` with `Cache-Control: no-store` and `Vary: Cookie`, only for a
  `GET` of `/` exactly, with no query, that is a page navigation (`Sec-Fetch-Dest` absent or `document`), carries
  `lw_open_explorer=1` and the product's signed-in hint at `1` (`SIGNED_IN_HINT_COOKIE`, so signing out brings the
  homepage back without touching the switch), and arrives from outside the site (`Sec-Fetch-Site` anything but
  `same-origin`; without it, no Referer on this origin). It is a string test on the request's headers, constant
  time, with no fetch. The marketing page's own HTML is `no-store` already ([stale-builds](../../../livediagram/docs/specs/016-platform/stale-builds.md)),
  so no cache can hand one person's redirect, or another's homepage, to anyone else.
- **On liveworkspace.app**, a static site with no router in front of its homepage, the root layout's second head
  script (`openExplorerBootScript`, after Trusted Types' boot) applies the same test before anything paints and calls
  `location.replace('/explorer/home')`, so Back skips the homepage. It has no signed-in hint to read (the session
  cookie is HttpOnly); the Explorer asks a signed-out person to sign in.
- **The way back to the homepage.** A link inside the site (a logo, the marketing header or footer, a help page) is a
  same-origin navigation and always shows the homepage, so no link needs changing. Any query does too, `/?home` the
  one to bookmark. Reaching the homepage from another site, a bookmark or the address bar opens the Explorer.

#### Opening from an open item

Work Tracker 686. Every editor's door to the Explorer from an open item (the header's logo, and **Open Explorer** in the
editor's Explorer panel's ⋯ menu) opens the place that holds that item, so its neighbours are one look away rather
than a click down from Home. The editor knows only the item: its door is `/explorer?item=<id>`
(`explorerItemHref` in `packages/workbench/src/lib/explorer-href.ts`), and the Explorer works out the place, from
Offline's list or the index, the same way for every app (decided on the card, 2026-11-14: the Explorer, not each
editor, resolves it).

- **Where it lands** (`viewOfItem` in `packages/explorer/src/item-view.ts`), first match wins:
  - kept only in this browser (in Offline's list, read on the app's address): **Offline** at its local
    folder (`{ kind: 'offline', folder }`), or its root. On liveworkspace.app, Offline's list is the pointers the
    apps send ([Offline on liveworkspace.app](#offline-on-liveworkspaceapp)): an id among them opens Offline with it
    marked, once they are read (the lookup waits for them);
  - in the Trash: the **Trash** of its space (a team's the person is in, else My Work's); archived: that space's
    **Archive**, the same way;
  - in a team the person is in: that **team's library** at its folder (`{ kind: 'team', id, folderId }`), or the
    team's root;
  - the person's own: its **My Work folder** (`{ kind: 'folder', id }`), or **My Work** when it is in none;
  - anything else they reach (shared with them, or a team item reached through a link): **Shared With Me**.
- **Then the item itself.** The place opens with the item marked: its row or card is scrolled to the middle of the
  list and wears the selected ring (the host's brand, `data-arrived`, with `aria-current`), until the person leaves
  the view. An Offline row wears a soft wash of the brand instead, with no ring (owner, 2027-01-01: in liveworkspace.app's
  slate the ring read as a stray black border). Lists draw only the rows on screen, so each view (Card, Details, Shared With Me) first brings
  the item into its window: it loads further pages until the item is in the list (at most ten more), reveals the card
  batch that holds it, and scrolls to where its row will be (`useRevealArrived` in
  `packages/explorer/src/explorer/arrived-item.ts`). No single look is trusted: a card grid draws every card before it
  measures and then keeps only the first rows, so until the arrival settles (the person scrolls, presses or types, or
  15 seconds pass) a view brings the item back whenever a render leaves it out (at most twelve times), and every row
  or card of it that is drawn is marked and scrolled to. Once settled the ring stays on whatever is drawn and nothing
  moves the page; an item never found leaves the place open as usual.
- **Past ten more pages** (decided on Work Tracker 852, 2026-11-14): the reveal stops at ten pages past the first, and
  an item further down opens its folder (or view) without the ring, as an item never found does. Nothing searches
  further: a folder that deep is rare, each page is another `GET /items` the person waits behind, and the place is
  the point of the door, the ring only a help within it.
- **The address.** While the item is looked up (one `GET /items/:id`, none for an offline item) the page shows the
  Explorer's skeleton, never Home first. The moment the place is known the Explorer opens on it, and the address is
  replaced with the place's own (`?item=` dropped) alongside, not before: the page does not wait for the router's
  move. So Back returns to the item in its editor, and a reload stays in the place. An item the index can't answer
  (gone, or not theirs to reach) opens Home as before.
- **How long it takes** (Work Tracker 852, measured 2026-11-14 on a local production build of the site under Chrome's
  network throttling, every api answer after 60 ms, 20 runs each; staging is still to measure): from `GET /items/:id`
  going out to the item painted in its place, p50 204 ms and p95 214 ms on Fast 4G (281 and 284 ms while the page
  waited for the router's move), and p50 564 ms and p95 573 ms on Slow 4G (568 and 572 ms before: there the place's
  own list is the wait). Opening the place's own address paints 117 ms (Fast 4G) and 319 ms (Slow 4G) after the
  person is known, so the door costs about one `GET /items/:id` more. Opening Home at once and switching when the
  item answers was not taken: Home would flash first and fetch lists nobody looks at, and the place would paint no
  sooner.
- **Everywhere else** (Home, the Explorer itself, a page with no item, an item's trashed card) the doors stay plain
  `/explorer` and open as they always did.

#### Open Containing Folder

Work Tracker 1569. An item shows up away from its own folder in many places (Home's Continue, Pinned, Recent, Live
Now and Most Used, Search results, Recent, Shared With Me, Archived, the Inbox and every app's Explorer panel), and
nothing there said where it lives. **Open Containing Folder** goes there: it opens the item's space and folder, scrolls
to the item and marks it, the way an editor's door marks the open item ("Opening from an open item" above).

- **Where it is offered.** In an item's ⋯ and right-click menus, directly under **Open**, with the open folder glyph
  (`FolderOpenIcon`), in every view and in every app's Explorer panel (its Current card's menu too); in Offline's
  menu for an item kept in this browser (Home's cards, the panel's rows); and in the Inbox's reading pane, as an icon
  button in its "Where it is" line beside Mark Read, once the pane's own read of the item is in (no read is made for
  it). It replaces **Open Team**, which opened a team item's folder without marking the item: Open Containing Folder
  does that for every space.
- **Where it opens** (`containingPlace` in `packages/explorer/src/explorer/containing-folder.tsx`, the same rule as
  `viewOfItem`): a team item the person is in the team of opens that team's library at its folder, or the team's
  root when it is in none; the person's own opens its My Work folder, or My Work; one kept in this browser opens
  Offline at its local folder, or Offline's root; an archived one opens its space's Archive. The Explorer page opens the place's
  own address (Back returns to where the person was); the panel opens the place in its own pane, never the site.
- **Then the item.** The place opens with the item marked as the editor's door marks it: its row or card is brought
  into the list's window (further pages loaded if need be, at most ten), scrolled to the middle, and wears the
  selected ring (an Offline row its wash) with `aria-current`. The ring is brief: it goes after six seconds (`CONTAINING_RING_MS`), or as soon
  as the person leaves the place.
- **Where it is hidden.** Where it would do nothing or show what the person can't reach:
  - inside the place already (the open folder lists the item; a lens typed there still counts as the folder);
  - an item reached only through a link whose space the person isn't in (someone else's My Work, or a team they
    are not in): its folder isn't theirs to see, so the menu never names or opens it. Being shared an item never
    reveals the sharer's folders;
  - an item in the Trash (its menu is the Trash's: Restore and Delete Forever);
  - a host with no place to open (a list drawn outside the Explorer and its panel).
- **Roles.** It is about where an item is, not what the person may do to it, so an Editor, a Participant and a
  Viewer of an item in their own space or a team they are in all have it alike.
- **Cost.** Nothing is read for it: the place comes from the fields the row already holds (`teamId`, `folderId`,
  `ownerId`, `archivedAt`), worked out only while that item's menu is open.

#### Teams are run in the Explorer

A team is the account's, the same in every app ([accounts.md](../003-accounts/accounts.md#teams)), and the Explorer is the one
place it is made and run: on liveworkspace.app/explorer, on each app's own `/explorer`, and in each editor's
Explorer panel. liveworkspace.app has no Teams page of its own any more. The host hands the Explorer the
operations as a `TeamsHost` (`teamsHost`, as it hands over `share` and `inbox`), built by one shared client,
`createTeamsHost` in `@liveworkspace/explorer`, over the account API (`/api/account/teams…`). liveworkspace.app
sends its session cookie; an app's page and its editor send the app's access token through the app's router
(`/api/workspace/account/…`). A guest, an embedded workbench frame and a deployment without accounts get no
`teamsHost`, so none of this shows.

The journeys, one way each:

1. **Make a team.** Sidebar › Spaces › **+** (**New Team**, at the right of the Spaces heading, signed in): a dialog asks for the
   name and an optional organisation, and **Create Team** makes it with you as its admin and opens its view, where
   you invite people; a toast says "“<team>” is ready. Bring people in with Invite People." (the button beside its
   name). The Move dialog
   keeps its **New Team** tile, a shortcut for filing the item being moved into a team made on the spot (name
   only); it is the same team and the same request. When accounts doesn't answer in time the team may still have
   been made, so either place says "The team may have been made. Refresh to check." with **Refresh**, which opens
   the team if it was made and otherwise says none was, never a bare "try again" that could make a second one
   ([accounts.md](../003-accounts/accounts.md#when-the-accounts-site-doesnt-answer)).
2. **Run a team.** Choose the team in the sidebar. Its page opens (see [A team's page](#a-teams-page)
   below): a header, then the tabs **Files** (where it opens), **Assets**, **Trash**, **People**, **Usage** (with
   Pro on) and, for its admins, **Audit Log**. A quiet vertical rule sets People, Usage and Audit Log (running the
   space) apart from its work (owner, 2026-12-12), in a team and in My Work alike. People
   is where the team is run; by role:
   - **Invite by Email** (admins): one or many addresses, typed or pasted (commas, semicolons, spaces or new lines; a
     pasted `Name <address>` keeps the address), each a chip, a role for them all, and **Send Invite** ("Send 3
     Invites" for several, at most 50 at once). Each address is invited on its own request, one after another, so a
     refusal (already in the team, the team full) never stops the rest: what was refused stays as a chip, with why.
     A word that isn't an address is a red chip and holds the send. The invitations are emailed.
   - **Invite Link** (admins, a card of its own; a member sees none, as accounts gives the link to admins alone): On or
     Off; on, what it does and the day it ends, the link, **Copy Link** as the card's one filled button (it turns green
     and reads **Copied** for a moment, said to a screen reader too), **Make a New Link** (the old one stops working)
     and **Turn Off**; off, **Turn On Link**. It lasts 7 days. Turned on or off from the card, the keyboard goes to the
     button that took the pressed one's place. The header's **Copy
     Link** copies it, or opens Invite by Link while it is off.
   - **Google Drive** (a side card, and for admins **Google Drive Sync** in the ⋯ menu): the space's one
     sync, connected, paused and disconnected by any admin; members see that it is on and whose Drive it copies to
     ([drive.md "The space's card"](../005-drive/drive.md#the-spaces-card)). My Work's People has the same card.
   - **Roles and removal** (admins): each member row's role select (on a phone, the role is a pill and its change
     is in the row's ⋯ menu, with Remove Member), each confirmed in words that say which. The only admin's own row
     is pinned (no select, no menu), marked "Only admin".
   - **Waiting to Join**: the invitations not yet answered, each with its address, a pill (Invited, Expired,
     Declined) and "Member · invited by Maya · ends in 5 days" (an invitation ends 28 days after it was last sent).
     An open one offers **Resend** (`POST /teams/:id/members/:member/resend`, at most once in 10 minutes, and it
     restarts the 28 days) and **Withdraw**; an ended or declined one **Invite Again** and **Remove**.
   - **The ⋯ menu** in the header: Edit Team (name and organisation; admins), Invite Link (admins), Leave Team
     (anyone but the only admin while others remain; leaving alone deletes the team, and says so), Delete Team
     (admins). Both ways to delete it say where its work goes: "Work kept in the team goes to whoever made it, or to you
     if their account is closed." **Leave Team** also stands under the side cards, off with why for the only admin and for
     someone's only space. Each asks once; the person's own space, and the one their new files go to, ask more
     ([ending-a-space.md](../003-accounts/ending-a-space.md)).
     Leaving or deleting goes to the person's own space, with a toast, and the keyboard lands on its row in the sidebar.
   - **Removed elsewhere.** A team the person is removed from (by an admin, or from another device) leaves the
     sidebar without a reload: the page reads the person's teams again when they come back to the tab (at most
     once in 30 seconds, as the Inbox does), and a team's page that finds they are no longer in it drops the team
     from the sidebar there and then, showing Team not found. A team left here comes back only when a read of the
     list made after the leave names it again (the person was added back elsewhere). Team not found stands alone:
     no tabs, filters, layout toggle or Create, since nothing can be made or found in a team the person is not in.
3. **Answer an invitation.** In the **Inbox** (owner, 2026-12-12: folded in beside what organisations ask), a
   **Space Invitations** group above its rows, counted in the Inbox's badge, each with **Join** and **Decline**;
   `/explorer/invites` (an invitation email's link) goes to the Inbox once signed in, and signed out still asks to sign
   in. An app with no Inbox keeps Sidebar › Spaces › **Invites** (shown while any wait, with their count): a card per
   invitation with **Accept** and **Decline**. Accepting opens the team; declining takes the card away. Each says
   so in a toast. With none waiting it says where the teams are (Spaces) and offers **New Team**. When the teams
   couldn't be read (offline, refused) it says so, with **Try again**, rather than waiting for ever.
4. **Join by link.** The link (`liveworkspace.app/join?token=…`) lands on a thin page that shows the team and
   joins it, then opens the team's view in the Explorer. Signed out, it signs in and comes back. A long team or
   organisation name wraps inside its card, broken anywhere when it has no spaces, so a phone never scrolls
   sideways; the Explorer's team card and Invites cut theirs to one line instead.
5. **Decline from an email.** The email's Decline link (`/join/decline?token=…`) is a thin page that declines
   without an account, and points at the Explorer's Invites to accept instead.

The team dialogs (New Team, Edit Team and Invite by Link) wear the dialog hero header
([dialog-hero-header.md](./dialog-hero-header.md)), drawn as people gathered with one being welcomed in, through an
open door at the left; Invite by Link's newcomer carries a link. Their lines are short enough for one line at the
dialog's width: Members "Who is in it, their roles and who is invited.", New Team "One home for your work, in every
app.", Edit Team "Saved for the whole team, in every app.", and Invite by Link "Anyone signed in who opens it joins
<team>." once on, "One link to join <team>, for 7 days." while off, the full sentence then in the dialog's body.

Old addresses keep working: `liveworkspace.app/account/teams` goes to `/explorer/invites`, and
`/account/teams/<id>` to that team's view, `/explorer/team?id=<id>` ([site.md](../010-site/site.md#your-account-account)).

#### An organisation's page

`/explorer/organisation?id=<id>` (`&tab=people`, `billing`, `requests`, `audit`), opened by the Organisation button on
its sidebar heading, is built like [a team's page](#a-teams-page) (owner's design, Option 1,
[organisations.md](../003-accounts/organisations.md)). Its sidebar heading is lit while it is open. One the reader
can't reach says Organisation not found; a read that fails says "Couldn't load this organisation." with **Try Again**,
and a page already up (an organisation's or a team's) stays as last read when reading it again fails.

- **Header**: the organisation's logo ([organisations.md "The organisation's logo"](../003-accounts/organisations.md#the-organisations-logo)), else its initial tile, its name, an **Organisation Admin** pill for its admins, and one
  line: how many teams · how many people · "Pro for N teams" (with Pro on). For admins, **Invite People** (a team, an
  address and a role: the team's own invitation) and **New Team**, and a ⋯ menu with **Rename Organisation**, **Organisation Logo**,
  **Add a Team**, **Merge Organisations** (another organisation they run) and, once it has no team left,
  **Delete Organisation** (after a confirm; refused while it still pays, until its subscription is cancelled on
  Billing). A member who runs a team elsewhere has **Add a
  Team** there instead, which asks the organisation's admins.
- **Tabs**, for admins: **Teams**, **People**, **Billing** (with Pro on), **Join Requests** (with the count waiting)
  and **Audit Log**. A member sees **Teams** alone, as the directory, and a team's admin also **Join Requests** while
  someone asks to join their team.
- **Teams**: **Find a team**, then one card of rows (owner, 2026-12-12: no tables on the organisation's page),
  headed with the count ("8 teams · 3 on Pro"). Each row: the team's 40 px tile (as in the sidebar, its own logo,
  else its brand kit logo, else its initials on a coloured tile; the logos come from the one read the sidebar makes,
  so a team the reader is not in shows its initials), the name (which opens or enters the team)
  over "N members · Run by A, B +N", the reader's role (Admin, Member, or "Not in it"), its Pro Tier with Pro on, and
  **Open** (a team you are in), **Enter** (one you are not) or for a member **Ask to Join** ("Requested"), with a ⋯
  menu for Members, Rename and Delete, and for a Free team **Upgrade to Pro**, which opens Billing (owner,
  2026-12-12). Pro Tier is read only here (owner, 2026-12-12): the one Pro badge used everywhere, or a Free pill, a link to upgrading (Work Tracker 2104), or a Pays
  itself pill; which teams are Pro, and "Pro for" All teams or Chosen teams, are Billing's alone; a change there reads the person's subscription again, so every Free and Pro mark updates
  without a reload. Under it, while
  subscribed, "N Pro seats across M teams. Someone in several Pro teams counts once." and a link to Billing. Before
  the organisation subscribes, or once its subscription has ended, no team reads as Pro (Work Tracker 1754), and
  under the list an advert for Pro: "Give Your Teams Pro" with the Pro badge, a line on one subscription covering the
  teams chosen, the four things Pro adds most, and **See Plans**, which opens Billing. The advert shows only while at
  least one team reads **Free** in the Pro column (Work Tracker 1773, owner 2026-12-13: "dont show the Give Your Teams
  Pro advert on the organisation teams screen if they all are Pro"), judged by the same tier the column draws
  (`teamTier`: Pays itself, Pro, or Free); with every team paying for itself, or no teams, it is left out. While any team is on Free, the
  organisation's ⋯ menu offers **Upgrade Space to Pro** ("Spaces" for more than one), to Billing. **Add a Team** lists
  the teams the person runs in other organisations: added at once by an admin of both, else asked for.
- **People**: one card of rows like Teams, headed "N people · N admins": everyone in it (its admins and the joined
  people of its teams), each a round coloured tile, name over email, with their teams (the first two as chips, the rest behind **+N**, which lists
  every team with the person's role in it, so 10+ teams never break the row) and their role,
  and **Make Admin** / **Remove Admin** (never the last).
  **Import From CSV** sits beside **Find a person** (and Invite People links to it): many people at once from a
  spreadsheet, checked and reported before anything is saved ([organisations.md "Importing people from a
  CSV"](../003-accounts/organisations.md#importing-people-from-a-csv)).
- **Billing**: the organisation's subscription ([subscription.md](../019-subscription/subscription.md#organisations)):
  its state, **Subscribe** or **Manage Billing** (the portal: payment method, invoices, cancelling), "Pro for" (read
  "Pro for, once you subscribe" before it subscribes), and the seats and cost of each covered team and in total.
  A plan hero first (the brand gradient once subscribed): the plan, the monthly total large, the seats line and the
  action. Then one card of rows, a tile and "N members · N seats" each with its monthly cost, and a Total foot.
  Before it subscribes, the rows are the teams it would cover. Under Chosen teams, before and after subscribing, it
  lists every team with a switch to include it: this is the only place a team's Pro is turned on or off (owner,
  2026-12-12). A read that fails says so with Try Again, and a change to the organisation's teams or people reads it
  again.
- **Join Requests**: each open request (who, which team, asking to join it or to move it in) with **Accept** and
  **Refuse**; the person who asked sees theirs as Waiting. A team's admin sees the requests to join their team.
- **Audit Log**: the organisation's log ([team-audit-log.md](./team-audit-log.md)).

On a phone the tabs scroll sideways and the tables drop their quieter columns (Members, Admins, a person's teams). In
the Teams table a team's name is the row's tap target (Open, or Enter for an organisation's admin), so the Open and
Enter buttons fold away and a row fits a 390px screen with no sideways scroll; Ask to Join stays a button.

**Entering a team.** A team its organisation's admin is not in opens as its own page with, under the header, a sky
banner: "You're here as a <organisation> admin. You can do anything a team admin can, but you aren't a member, so
<team> stays out of your sidebar." and **Join Team**. The team stays out of the sidebar; its breadcrumb starts at the
organisation.

#### A team's page

`/explorer/team?id=<id>` is its **Dashboard** ([A space's Dashboard](#a-spaces-dashboard)), the second tab; every door
into the team names `&tab=files`, the first tab, which it opens on (Work Tracker 1895, [A space's tabs](#a-spaces-tabs));
`&tab=people`, `&tab=usage` and `&tab=audit` open the others, `&tab=assets&kind=brand` (and the older `&tab=brand`) its Brand, and Assets and Trash are the team's Assets and Trash
addresses ([A space's tabs](#a-spaces-tabs)) (an unknown tab, Audit Log for a Member, Usage with Pro
off or before the subscription service answers, or an older link's `&tab=library`, is the Dashboard; an older link
with a lens and no tab is Files). Until November 2026 the page opened on People, then on Files (called Library until
then), from 2026-12-10 to 2026-12-16 on its Dashboard, and since then on Files again. A tab is part of the address, so Back returns to it; the Files lens
(`q`) stays on the Files tab alone. The sidebar keeps the team lit on every tab. The Explorer's own header, sidebar and bottom bar
are as on every view.

- **Header**: the team's badge (its logo, [accounts.md "The team's logo"](../003-accounts/accounts.md#teams), else its initials on the brand; for its admins the badge is a button that opens **Team Logo**, as the ⋯ menu's **Team Logo** does; inside one of its folders the badge and name open the team instead, [A folder keeps its space's head](#a-folder-keeps-its-spaces-head)), its name, its plan ("Free Plan", a link to upgrading, or the Pro tier, with
  Pro on), and one line: the organisation · how many members · how many invited · "You're an admin". At the right,
  the joined members' discs (four, then "+N"), one button for every role ("Show people", a hover card "People")
  that opens People as its tab does, address included, **Copy Link**, **Invite People** (admins: opens People and puts the
  keyboard in Invite by Email) and the ⋯ menu. On a phone the buttons fill the width under the name and the discs
  are left out; with no button to show (a member, the team's link off), the ⋯ menu stays at the right of the name
  rather than alone on a line under it.
- **The open tab stays in view**: on a phone the tabs scroll sideways, and the open one is scrolled fully into view
  when it opens and again when the counts land (their badges widen the tabs; People was left cut at the edge).
- **Tabs**, in this order: Files (how many items and folders its root lists, so a library of folders alone never
  reads 0; owner, Work Tracker 1504: the items counted by the index beside the root's first page, so a root longer than
  one page counts too, Work Tracker 1899; none past 2,000 items), Dashboard, Courses (while it has one), Assets (its Brand among its kinds, where the host
  can read a team's kit), Trash, People (how many rows), Usage
  (with Pro on) and Audit Log (admins). A `tablist`; the arrow keys move between them.
- **People**: Invite by Email (admins), then one card: the chips **Everyone**, **Admins**, **Members** and
  **Pending** (shown while any invitation waits; the list goes back to Everyone when the last one goes), each with its
  count, and **Find a person** (name or address). A hovered chip that isn't chosen lifts to slate-50 under slate-900
  text in light mode and to slate-700 at 60% under white text in dark, its count slate-500 (400 in dark), so its
  label and count keep AA on the hover in both looks (Work Tracker 2043);
  then the members as a table (Name with "you" and the address, Role, **Added**, the ⋯ menu) and Waiting to Join.
  Added is the day the person's row was made (the invitation, or the team for its maker), as accounts keeps no
  separate joined date. Then the cards ([below](#a-teams-page)): Invite Link (admins), Google Drive, Plan,
  **What Each Role Can Do** and Leave Team. On a wide screen the page has no cap: the members and Waiting to Join stand in two or three columns
  as the Trash's rows do ([The page's width](#the-pages-width), Work Tracker 1997).
- **The People tab's cards** (Thomas, 2027-01-01, "Pictures on Every Box", Work Tracker 2188 to 2191). Each opens with a
  picture of what it is about over its title, state and one action, and the picture's ground says how things stand:
  Upgrade to Pro's own gradient (the Dashboard's card) where Pro is what is missing, slate while nothing is set up, soft
  indigo once it works, amber where something needs somebody, green for a moment after a copy. The pictures are
  decoration, drawn once as SVG and CSS in the app's own colours and hidden from a screen reader: everything they say is
  in words beside them. None moves but a spinner, which stands still under reduced motion.
  - **Order.** On a wide pane (56rem) Invite by Email and the list stand on the left and the cards on the right, 20rem
    wide: Invite Link, Google Drive, Plan, What Each Role Can Do, Leave. Narrower, one column: Invite by Email, Invite
    Link (the other way to invite), the list, then Google Drive, Plan, the roles and Leave. The keyboard and a screen
    reader follow the one-column order at every width.
  - **Invite Link**: a ticket with the space's logo or initials, its name, "Joins as a Member" and a bar of the seven
    days with those left lit; greyed while the link is off.
  - **Google Drive**: files on their way into a Drive folder ([drive.md "The space's card"](../005-drive/drive.md#the-spaces-card)).
  - **Plan**: the people in the space; on Free each of its places, the open invitations as envelopes and the rest empty
    ([subscription.md](../019-subscription/subscription.md)). Only Google Drive's Upgrade to Pro is filled, so the two
    side by side read as one offer. With every place taken the notice over Invite by Email says so with no button of its
    own, since the Plan card has it.
  - **What Each Role Can Do**, on a phone too: Admin's box holds what only an admin may do (Invite and remove people,
    Change roles, Connect Google Drive), then "And everything a Member can:" around Member's box (See and edit its files,
    Share a file with a link, Restore or empty the Trash), so what a member can't do is what stands outside their box.
    Each row is a glyph and its words, short enough for one line down to a 320px phone at the ordinary text size. Each
    follows the server's own check: accounts refuses a member's invite, removal and role change (`403 admin_only`), the
    Drive service a member's connect (`403 not_team_admin`), and the index lets every member edit, share, restore and
    delete a space's items.
- **Files**: the team's list, as before, under a toolbar in place of the pane's title: **All** and a chip per
  app the library holds, each its app's logo and name (livediagram, liveplanner, ...) and how many, in one row
  that scrolls sideways rather than wrapping, which set the
  lens's Opens in (`opens-in:plan`, so the Filter field and the address agree; the chips hide while only one kind is
  there). A chip's number is what pressing it lists: **All** counts the whole root (what All lists, not only the page
  loaded), and each app's chip that app's items in the whole team at every depth, as its Opens in lists them. The index
  counts both beside the root's first page (`counts=1` on `GET /items`: the root's own list counted, and the team's
  `view=all` list, the one Opens in reads, grouped by app, each bounded and in the same reach as its list, so a member
  never counts what they can't open; Work Tracker 1899), so a root longer than one page shows its chips too. They stay
  while a chip narrows it; a change made here takes its item off at once (a Trash or a move to another space off both,
  a move into a folder off All alone), and the next read of the root counts again. Past 2,000 the All chip reads
  "2,000+", and past 2,000 in the team each app's chip shows no number; **Sort** (Last
  Changed, Name; kept on this device) in Cards; Cards or Details; Help; and **New** (the Create menu: New <Kind>,
  **New Folder** and New Project, as the empty Files tab's New offers them; Work Tracker 1659). It lists every app's
  items, or the app the header's Which apps narrows to.
  On a phone the toolbar is one calm row at every width from 320px up, nothing wrapping (Work Tracker 1516): at the
  left **Sort** as an icon button that opens a
  sheet of the orders with the current one ticked, wearing a small accent dot while an order other than Last Changed
  is on; and at the right **New**, the one filled button, its chevron opening the Create menu. Both are 36px
  tall (44px to a thumb) with one corner radius, left aligned with the cards below. Help leaves the row: on a phone it is the **Help**
  row of the team's ⋯ menu, beside Invite People. The kind chips, when there are two kinds or more, sit on their
  own row under it, scrolling sideways. From `sm` up the toolbar is as above, unchanged.
  **No room is kept for kind chips that aren't there** (owner, 2026-12-16, Work Tracker 1898: "there's no badges, but
  the space is still used up"): a root of folders alone, of one kind of file, or with nothing in it draws no chip row
  at all, so the folders sit straight under the tabs. While the root is still loading (its counts not yet known) the
  row keeps its height, so the chips arriving never push the list down; a root counted before keeps its last counts
  while it reads again, so going back to it never collapses and reopens the row.
- **Usage** (owner, 2026-11-25; with Pro on, for everyone in the team): the team's usage against its limits, the
  same list as Settings' Your Usage (`UsageList`): a line saying everything in the team's library counts toward
  them, then each limit by group with its meter or its words, and on Free what Pro allows. It reads the
  subscription the page already holds: no request of its own. See
  [subscription.md](../019-subscription/subscription.md#what-people-see).
- **Audit Log**: see [team-audit-log.md](./team-audit-log.md#the-audit-log-on-a-teams-page).

The page's code (header, tabs, People) loads with the team's view, its Audit Log only when that tab opens, so the
Explorer's first load carries neither.

**What it loads.** The page asks accounts for the person's teams once as it opens (`GET /api/account/teams`, one
request, as before): the Invites row and its badge, and the team list itself, which
is fresher than the token's claim. A team's members and its join link are read only when its view opens (`GET
/api/account/teams/:id/members`), and again after a change there. The editor's panel asks nothing about teams until
its team's Members dialog opens. A change is shown at once: a team made, joined, renamed, left or deleted is laid
over the token's list for the rest of the page's life (in the panel too), and the host renews its token so the
next one names it.

**Dates.** Every date the Explorer, the Settings panel, liveworkspace.app's own pages, the editors and the browser
extension's new tab show is written in the
browser's locale (its language and region order: "3 Nov 2026" in the UK, "Nov 3, 2026" in the US), never a fixed
one, through one shared formatter (`@liveworkspace/ui/date-format`). A time is written as the locale's clock writes it: "09:05" on a 24-hour clock, "9:05 AM" on a
12-hour one, never a padded "09:05 AM". It keeps one `Intl.DateTimeFormat` per set of
options and locale, made the first time it is asked for, so a list of thousands of rows makes none per row. A date
that has to be a given zone's day keeps its zone (the status page's days are UTC). Emails, agent text, exported files and what a rule or an
import writes into an item keep one fixed format, since they have many readers. Text a prerender would write
can't know the reader's locale, so dates are written only in the browser: the lists that carry them read their data
in the browser (the Explorer's items, Offline's list, the status history, the Settings rows), and a prerender
shows none.

**Relative times.** Every Explorer surface words a time one way: "just now", "12 sec ago", "5 min ago", "1 hour ago",
"3 hours ago", "yesterday", "4 days ago" (`relativeSince` in the package; Live Now's "Sam edited 4 min ago", a card's
footer, the Inbox reader and the Details view alike). A card's footer sets it in small capitals; the words are the same.
Only the Space dashboard's tight rows shorten further ("1 hr ago", "Mon").

**A row's buttons, by name.** A button that acts on one row is named by the words it shows, then the row's name, so
a voice command saying what the button shows still finds it: a one-word label runs straight on ("Restore Plan",
"Rename Plan", "Open Plan"), and a label of two or more words takes a colon so the name never reads as part of it
("Delete Forever: Plan", "Empty Trash: Design Crew"). A label that already ends in a preposition needs neither ("Menu
for Plan", "Role for Ana").

**Names in sentences.** A toast or a confirmation that names an item, a folder, a team or a picture ("Moved “Plan”
to the Trash.", "Delete “Plan” for good?") isolates the name (FSI … PDI, `quoted` and `isolated` in the package): a
right-to-left name, or one holding a bidi override, stays inside its own run and never turns the words after it
around.

**A folder drags too**, from its row or card in a list and its row in the sidebar, onto a folder, My Work or a team, by the
same rules as Move Folder. In its own space it moves quietly, as an item does. Onto another space, or a folder in one,
Move Folder opens at its second step for that place, so who gains and loses access is read before it goes; nothing moves
until then. The folder it is, those under it and the one it is already in show no target.

**A drop moves quietly.** Dragging an item onto a folder, My Work, a team or one of Offline's folders moves it with
no toast: the person put it there and watched it land (Work Tracker 2030, Thomas: "I really don't need a toast to tell
me that it's moved because I actually did it"). It is the same in every space, in the page and the editors' panel, and
in every app. What the toast did is kept:

- **Screen readers hear it.** The Explorer's own polite live region (`DropSaidProvider`, `packages/explorer/src/drag/drop-said.tsx`) says "Moved “Plan” to
  Roadmaps.", and "Moved “Plan” back to My Work." for an undo; nothing shows on screen.
- **Undo is Cmd/Ctrl+Z**, as in a desktop file manager: it moves the last dropped item back to where it was, once.
  It answers only while the focus is in the Explorer (the page, or the editors' panel), or nowhere in particular
  on a page that holds one; it stands aside while the person is typing, while one of the Explorer's dialogs is open,
  and when another handler took the key first. A press outside the Explorer (the canvas behind the panel) lets the
  undo go, so the editor's own Cmd/Ctrl+Z is never taken; so does the item having moved again since (it is no longer
  where it was dropped).
- **A refusal still speaks.** A drop the index (or this browser's storage) refuses takes the item back where it was
  and shows the refusal's error toast ("Couldn’t move “Plan”. Try again."), as Change Folder's does.

A drop onto the Trash is a delete, not a move, and keeps its toast with its Undo. Change Folder, Move to Folder and
the other menus keep their "Moved “Plan” to Roadmaps." toast with its Undo: the person did not see that one land.

**Toasts with Undo are short.** The Explorer's confirmations with an Undo ("Moved “Plan” to Roadmaps.", "Moved
“Plan” to the Trash."), and its one other toast with a button (a drop's Open), stay up 5 seconds
(`EXPLORER_UNDO_TOAST_MS`), not the shared 10 for a toast with buttons, so a run of moves or deletes never piles up over the list (the owner, Work Tracker 1628). Hovering,
focusing or hiding the page pauses them as every toast; a plain confirmation ("“Plan” restored.") times out by its
tone, 4 seconds. A missed Undo is still a Restore in the Trash ([Toasts](../016-notifications/toasts.md) "Timing").

**Focus when a row leaves.** When the row keyboard focus was on leaves the list (deleted, moved to another folder or
team, restored or deleted for good from the Trash, dismissed from Shared With Me; Offline's rows and a Dashboard's Trash card
the same), focus goes to the same control on
the row that took its place, or on the row before when it was the last, never to the page's body. A row the list
only scrolled out of view isn't counted; focus is never pulled back to the list from elsewhere. A rename in place
ended with Enter or Escape leaves focus on the row it renamed.
A pressed control that its own press replaces hands focus on the same way: "+4 more" and Show more to the first row they
bring, a question asked in place (Cancel Request) to its first button and back, Try Again to the heading of what it read.
A change that comes by itself never takes focus.

**A folder or team that is gone.** A folder link the index answers 404 for (deleted, out of reach, a stale
bookmark) shows a "Folder not found" card, an h2 under the pane's h1, with a button back to the person's own
work, the same card a missing team shows. Only other failures offer Try again.

### 5. Comments, actions and the Inbox live in liveworkspace

What the Inbox needs about comments and actions is stored in liveworkspace, keyed by app, item, tab and
element: each item pushes its threads and actions there as they change. The comment text itself stays in
the item's content, beside what it is about, so it saves, undoes and copies with it. The Inbox in the
Explorer is then one query across every app: threads you are in, mentions, and actions assigned to you or by you. Comment and mention emails
are sent from liveworkspace too.

The Inbox reads as a list and a reading pane (one-explorer-contracts.md "Inbox"): every row newest first under
Today, Earlier This Week and Older, a filter dropdown (All, My Actions, Assigned by Me, Comments, Form
Responses, each with its count), and the chosen row read in full beside it. On a phone and in the editor's panel the
pane takes the list's place, with Back; the filter is a dropdown in the pane's header row, in the panel and on the page. The pane offers only what the page can really do through the owning app's
own routes or editor (Reply and Resolve on a thread, Mark Done on an action in the editor that has it open); Open in
the app is always there.

The event log moves too, and spans apps the same way: the index records what it changes itself (made,
renamed, moved, trashed, restored, shared) and each app reports who edited what, kept 30 days
(`EVENT_RETENTION_MS`). It shows in one place: **History** on the menu of an item the person reaches directly
(`library/HistoryDialog.tsx`, read a page at a time with `itemHistory`); an item reached through a share link has
none, and a visitor's opens and copies show to the item's owner alone. The Timeline view, Home's What Happened and a
team's Team Activity were retired in November 2026 ([history.md](../../../../livediagram/docs/specs/013-workspace/history.md)).

### 6. Content lives in one Durable Object per item

As the RFC proposes, and as its reply agreed: one SQLite-backed object per item, which is also the
live room. It holds tabs and their elements (as rows or chunks, which removes D1's 2 MB row limit),
the change log, the sequence counter and presence. Saves go to the object instead of to D1, and the
object gives each change its number and stores it in one step. Images stay in liveworkspace's media
service, and so do previews, which the object draws when asked ([previews.md](../006-media/previews.md)).

Each app's D1 shrinks to what is genuinely its own, if anything (for example livediagram's community
publishing or a Plan's cross-item caches); everything the Explorer needs is gone from it.

### 7. Google Drive

Google Drive sync covers every app, not just livediagram. It moves to liveworkspace: liveworkspace
walks the index, asks each item's app for an export of its content, and keeps Drive in step.

## Order it was built in

1. **Contracts.** The index schema, the grant format, the registration and summary calls an app
   makes, and the content API each item's object exposes (read, save, export). Written down before
   code, in this folder.
2. **Guests in accounts.** The guest identity and hand-off on liveworkspace.app, with the
   guest-to-account merge.
3. **The index service** on liveworkspace.app: items, folders, sharing, opens,
   Trash, comments, actions, the Inbox query, and grants. Starts empty.
4. **`@liveworkspace/explorer`**, built against the index service and tried on liveworkspace.app.
5. **liveplanner first** (it holds no data): `PlanRoom` holds content, creation registers in the
   index, its Explorer opens on liveworkspace.app, comments, actions and the event log go to liveworkspace,
   and its own folders, tags, sharing, timeline, Inbox, teams mirror and content tables are removed.
6. **livedocuments, then livedesign**, the same way.
7. **livediagram last.** It runs on the liveworkspace account like the others; its people and documents
   from the historical livediagram.app come across with the migration (docs/migration.md at the repository
   root).

## Cost and performance

- **Opening an item** adds one grant request to liveworkspace before the room connects. It can run
  in parallel with loading the editor's code, and the grant is reused for its lifetime.
- **The index is one D1 database for every app.** It takes only metadata writes (create, rename,
  move, share, open, comment), not content saves, which is what made D1's single write queue a worry
  in the RFC. "Last opened" writes are the most frequent; they are batched and debounced. If the
  index ever reports "overloaded", it can be split by owner.
- **Home's panels load beside Home's read.** The dashboard (its read, the one pass and the layout) is in the
  Explorer's first load; Continue, Pinned, each movable widget and Edit Layout's bar are chunks of their own, fetched
  as the dashboard mounts, in parallel with Home's read, and each shows its loading look until its code is in. That
  keeps the Explorer within its first-load budget (liveworkspace/docs/specs/010-site/blueprints/site.md "Performance
  and limits").
- **Explorer lists** are index queries with indexes on owner, team, folder, app and last-opened, and
  are paged. On screen a long list holds only what is in view: Details rows are windowed, and
  the Cards layout (the default) reveals 60 cards at a time and keeps only the rows of item cards on
  screen, and a few either side, in the DOM, with spacers for the rest. Before that, a 2,000-item
  library scrolled to its end held 1,800 cards (35,000 nodes), and on an iPad in WebKit starting a
  rename blocked for 190 to 1,150 ms and each reveal for 250 to 330 ms; windowed, it holds 30 cards and
  neither blocks a frame for 50 ms (measured 2026-11-08).
- **The Explorer's dialogs load when first opened.** Share, Change Folder (an item's or a folder's), Use as Default,
  Default Folders, History and Share's Community tab are each fetched the first time one opens, never with
  the Explorer (`packages/explorer/src/explorer/Dialogs.tsx`; Share, Change Folder and the two defaults dialogs
  were about 28 KiB gzipped of `/explorer`'s first load). An item's or folder's ⋯ menu fetches the dialogs it
  offers as it opens, so a press on one of its rows finds the code in and the dialog opens in that press's own
  commit, taking focus as it always has; a dialog opened before its code lands draws once it does. A dialog whose
  code cannot load draws nothing. Since 2026-11-23 the rest of them are out of the first load too: the open dialog's
  own code (`OpenDialog.tsx`: the confirmations, Change Folder's spaces and This Browser's dialogs), New Team's form
  and the confirmation Trash and Shared With Me ask (`lazy-dialogs.ts`), with the dialog frame they share. The
  Explorer keeps only a shell (`Dialogs.tsx`) that draws the open one, and fetches their code once the page is idle
  (and the open dialog's as a ⋯ menu opens), about 12 KiB gzipped. `dialogs-lazy-load.test.ts` keeps them out of
  the first load.
- **The sections most visits never open load when shown.** Inbox, Invites, Gallery and Shape Libraries
  are each fetched from their own chunk (`packages/explorer/src/explorer/lazy-panes.ts`), and the Explorer fetches
  them all once it has drawn and the page is idle, so moving to one later draws it in the move's own commit.
  Landing on one, its section draws as soon as its code is in. What an event in History says
  (`library/history-model.ts`, `library/history-render.ts`) is apart from the dialog, and the dialog's code loads
  when it is first opened. On liveworkspace.app the Explorer also prefetches the Settings panel's All view without
  loading the panel itself (`preloadSettingsPanel` sits in a module of its own in `@liveworkspace/settings-ui`): a
  one-symbol import of the panel's module had put the whole panel in the first load. Together with Lucide's
  glyphs a module each, `/explorer/*` on liveworkspace.app went from 408 to 380 KiB gzipped (measured
  2026-11-09). `panes-lazy-load.test.ts` and `settings-panel-preload.test.ts` keep them out.
- **What only some lists draw loads with them.** The lens's chip row and the filtered list's empty card, Offline's own
  view, the Trash's view, Archived's band and the Details layout are each their own chunk too, fetched with the sections once the page is idle. The
  field stays in the first load, and the lens's parsing and the filtering come with the list's own code (below), so a
  lens in the address filters the list as it loads; until the chips' code is in, their row keeps its place (the same height, empty and hidden from assistive
  tech), and a list that opens in Details fetches it while its items load, its skeleton rows standing in. Together
  about 6.2 KiB gzipped off `/explorer` (2026-11-25).
  The phone's sidebar drawer (`SectionsDrawer.tsx`, fetched with the sections and as the sections bar is pressed) and the
  Plan card glyphs an Inbox row draws (`lib/explorer/card-glyph.tsx`, a 16px blank holding the place while they land) are
  their own chunks too, about 3 KiB gzipped off `/explorer` (2026-11-27).
- **Every list loads apart from Home (Work Tracker 1791).** `/explorer` opens on Home, which draws no list, so the
  list pane (`ItemsPane.tsx`: My Work's and a team's Files, Recent, Favourites, Shared With Me, a folder, the Trash and
  the other lists, with their rows, cards, layouts and toolbar) is a chunk of its own (`lazy-panes.ts` `ItemsPane`),
  and so are Home's cards (`home/HomeItem.tsx`, with the rows and the ⋯ menus they draw with), which only Home's
  widgets draw and which load with them: what Home's dashboard needs up front of them (Live Now's words) is
  `home/live-info.ts`. Landing on a list, the page fetches the list's code as it starts (`preloadExplorerView`, from
  the site's Explorer shell), beside the sign-in the skeleton waits on, so the list draws once the person is known;
  the list's skeleton rows stand in if it is still on its way. On Home it comes with the sections once the page is
  idle, so moving to a list draws it in the move's own commit. A list whose code cannot load throws to the page's
  error card. `panes-lazy-load.test.ts` and the site's `first-load-lazy.test.ts` keep them out of the first load.
- **A space's page loads apart from Home too (Work Tracker 2078).** The page around a space's tabs
  (`space-tabs/SpacePage.tsx`, with the team page's states in `TeamPane.tsx`) is a chunk of its own (`lazy-panes.ts`
  `SpacePage`), fetched as a list's code is: as the page starts where a visit lands anywhere but Home
  (`preloadExplorerView`), else once the page is idle. If it is still on its way, a block of its head's height over
  skeleton rows stands in; if it cannot load, the page's error card says so. The words for a refused team change
  (`data/team-errors.ts`) load with the dialogs and pages that say them.
- **Opening an item, ahead.** A pointer resting on an item's link for 80 ms (`INTENT_DELAY_MS`), or focus reaching
  one (a tile, a card, a row, a search result: any item link in the page), counts as intent, and the Explorer asks its
  host to fetch what that open will need (`prefetchItem`, `packages/explorer/src/explorer/intent-prefetch.ts`). It is
  bounded so a large grid never fans out: one link waits at a time (moving on cancels it, so sweeping the pointer
  across 500 rows starts nothing), one prefetch is in flight at a time (a newer intent waits for it, replacing any
  older one waiting), and each address is asked for once per page (up to 500, then the record starts again). It
  never runs with Save-Data on, on a slow connection (`effectiveType` 3g or slower), on a device with no pointer that
  can hover (`any-hover: none`, a phone or a tablet alone) or for a touch, where the press is the open itself. One
  pair of listeners on the Explorer's root does it (`use-intent-prefetch.ts`), so rows carry no handler and stay
  memoised; the prefetcher's code loads with the first intent, and the host's warm with the first warm, so neither
  weighs on the Explorer's first load.
  The page's host (`liveworkspace/apps/site/lib/explorer/item-prefetch.ts`) warms the editor the address opens:
  it fetches the editor's page for that address, without cookies and without the item's share code or place (the
  same static page for every item of the app, its HTML carrying the first render's payload), and adds a low-priority
  `<link rel="prefetch">` for each script, stylesheet and font the page names on its own origin (at most 80), each
  with the `crossorigin` it loads with, so the open finds them in the browser's cache. Once per app per page: every
  later intent on that app's items costs nothing, so a 500-item library visit asks for one page and its assets per
  app, however many items are pointed at. A warm still running after 8 s counts as done, so it never holds the slot;
  a failed one is tried again by the next intent. Only on the page's own origin (the Explorer on an app's address
  opening that app's items): the browser keeps one cache per site, so warming another site's editor from here (every
  item on liveworkspace.app, another app's item on an app's address) would never be read, and is skipped. What
  is prefetched names no item (the page is the same for all of them), so a prefetch says nothing about an item the
  reader could not open. The item's own data is not prefetched: the editor reads it with the reader's token and it is
  never cacheable (`no-cache`, a bearer header), so a copy fetched here could not be used by the page that opens.
  Reading the editor's page goes through `parseInert`, so every header the Explorer is served under (liveworkspace.app's
  and each app's) names the `liveworkspace-inert-parse` policy (each app's `016-platform/trusted-types.md`).
- **Changes show at once.** Rename, move, Trash, restore, archive, hide from Recent and dismiss lay their change over
  every loaded list before the index answers (the overlay, `packages/explorer/src/data/overlay.ts`), and a refusal
  takes it back with a toast naming the item and why ("Couldn’t rename “X”. Try again."). Taking one back removes
  only that change: a collaborator's rename or move that a list read in the meantime is what shows after, never the
  copy from before the action. Folders' rename, move and delete do the same over the folder tree. There is no star:
  Favourites were removed ([Favourites removed](#favourites-removed)).
- **A tile's picture** waits until the tile nears the screen: one IntersectionObserver per tile, attached once
  as the tile mounts and dropped once it fires (`library/blobs.ts`), never re-attached on a re-render.
- **Durable Objects** cost what the RFC estimates (roughly $14 a month at a million items), with
  hibernating WebSockets.
- **Content-derived summaries** (element counts for cards, whether it is empty) are pushed by the object on
  idle, at most once a minute per item, with retries.

## Decided

- The index is the source of truth for everything but content.
- Access is checked offline with short-lived grants signed by liveworkspace.
- Guests have one identity across every app.
- The Explorer UI is one package, shown once on liveworkspace.app/explorer, listing every app's items
  in the colours of the app the person came from, and New creates that app's kind. Each app keeps the floating panel.
- Search covers the index only. The event log, comments, actions and the Inbox are centralised.
- Teams are made, run and answered in the Explorer, wherever it shows, and nowhere else.
- The Drive mirror covers every app.
- Item names: Canvas, Plan, Document, Design, applied as each app moves.

## Open questions

- The CLI and MCP server across apps.
- Proposed, not built: the Inbox putting a row off till later or marking it done (Later, Done, snooze). Read and
  unread are kept ([inbox-reading.md](inbox-reading.md)); a row leaves only when its work is done in its app.
- Proposed, not built: Mark Done on a Plan card from the Inbox. Done is the board's done column, which the Inbox
  doesn't know; the card opens on its board instead.

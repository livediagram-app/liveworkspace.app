# Live embeds

A **live embed** shows one item from any app, live and read-only, inside an item of another (Work Tracker 930): a
liveplanner plan on a livedocuments slide, a livediagram architecture on a livedesign page. It is an element of the
host, drawn where it sits on the canvas, and it follows every change to the item as its people make it. Where a
[connected tab](connected-tabs.md) only goes to the item, a live embed shows it in place.

The platform holds the part every app would otherwise build again: who may see an embedded item, the one-minute
ticket that opens it in a frame, and the rules that keep a host's content free of any way in. What the element looks
like in each host is that app's spec (`<app>/docs/specs/013-workspace/embeds.md` "Live embeds"); the frame each target
app serves is its [workbench embed](../011-workbench/workbench.md), opened at the view level.

A file shown on a **published livesites page** is not one of these: its visitors have no account to ask with, so it is a
view-only link of the site's own ([One Explorer: contracts](one-explorer-contracts.md) "A site's link").

## Names

- The **host** is the item holding the element; the **target** is the item it shows. Hosts: livediagram, livedocuments,
  livedesign and liveknowledge (their Embed element; liveknowledge's sits in a page's writing) and liveplanner (a
  Dashboard's Embed File card, in a slot), and livehuddle's **Screen** (Work Tracker 1427: a wall screen in a Space
  that shows a file, [livehuddle's Screen](../../../../livehuddle/docs/specs/009-elements/screen-and-room-sign.md#a-file-on-the-screen))
  and **Plan Board** (a wall board in a Space that shows a liveplanner board, [livehuddle's Plan
  Board](../../../../livehuddle/docs/specs/009-elements/team-pieces.md#plan-board): plans only, and it keeps no name).
  Targets: livediagram, liveplanner, livedocuments, livedesign and liveknowledge (`LIVE_EMBED_APPS`), the apps that
  serve a workbench frame; a knowledgebase shows its pages, with its page switcher. livehuddle is never a target: it
  serves no workbench frame, and a Space or a call is a place people meet rather than a file to read.
- **Embed File** is the one name for making one, in every host (Work Tracker 1375): the tile, the menu entry and the
  dialog. It was Live Embed and Choose a File.
- The **link** is what the host keeps on the element: `liveItem = {app, itemId}`, the target's app and index item id.
  Nothing in it is secret, and it opens nothing by itself.
- The **tab** a host may keep beside it: `liveTab = {id, name}`, the target's tab (or page) the frame opens on, absent
  for the first. A tab that is gone opens the first. livehuddle's Screen sets it from the frame itself ("The frame"
  below, "Which tab"); the Embed element (livediagram, livedocuments, livedesign, liveknowledge) and liveplanner's Dashboard card set it in
  Embed File and from the tab chip ([Choosing a tab](#choosing-a-tab)).
- **Fixed** is a flag beside the tab, `liveTabFixed: true`, kept only with a `liveTab`: the frame hides its own tab
  switcher, so every reader stays on that tab. Absent, readers may move between tabs in the frame.
- The **snapshot** is what the host keeps beside the link, so the element draws without the target: `liveName` (the
  target's name when it was last seen) and `livePoster`, a **coarse picture** of it: at most 16 pixels on its longer
  side, its colours and where things are, with no shape or letter to read at any size.
- The target's **picture** is its own preview, asked of the media service as the reader each time it is drawn ("The
  snapshot picture"). The host never holds it, so each reader sees what their access gives them.
- An **embed ticket** is a [workbench ticket](../011-workbench/workbench.md#live-embed-tickets) minted for one reader,
  for one target, at the view level, bound to the host app's origin. The frame redeems it for an **embed session**.

## Each reader's own access

Owner decision (Work Tracker 930, the same answer as [sheet sources](sheet-sources.md)): a live embed opens with **each
reader's own access to the target**, never a pass. A person who can open the target (its owner, a joined member of its
team, or someone who opened a live link to it) sees it live; anyone else sees the coarse picture, "Ask its owner to share it
with you" and **Open in <App>**, and never the target's content.

- The ticket is minted with the reader's own token, on the host app's address, and the workbench service asks the index
  for the reader's own grant on the target (the access rule), as it does for any workbench ticket. A share code the
  reader holds for the host gives nothing on the target.
- **Who may mint.** A person with their own token: an account (its access token) or a guest (its guest token), for
  a target they can open: their own, their team's, or one whose live link they opened before (it is in their Shared
  with me). A guest is the same as an account here: a guest who shows their own plan on a livehuddle Screen, or
  embeds it with Embed File, sees it live. Refused: a target they cannot open (`404`, the no-access card); a link
  visitor with no token of their own (`401`, whatever share code they hold); an API token or a workbench session
  (`403`). The frame's view session reads the target as that same person, so a guest's frame loads what the
  guest's own grant opens and nothing more ([Reaching the index](one-explorer-contracts.md#reaching-the-index): a
  guest is answered on the grant alone).
- The level is always **view**, whatever the reader's own level: an embed is for reading. Opening the target to work
  on it is **Open**, in its own app.
- Nothing widens without a click. Making an embed mints no share link, and an embed never lets a reader of the host
  reach a target they could not already open.

## Making one

livehuddle's Screen chooses its file in its own dialog, **Show on the Screen**, around the same chooser (its spec,
"Choosing what it shows"); the table below is the Embed File element's hosts. A host may keep the chooser to some of the target
apps (`apps`, livehuddle's Plan Board: `liveplanner` alone): Recent, Find a File and a pasted link then offer only
those, and a pasted link to another app says "That isn't a <kind>" (the host's word).

An Editor of the host (whoever may set an embed's link there) makes a live embed with **Embed File**:

| Host          | Where                                                                               |
| ------------- | ----------------------------------------------------------------------------------- |
| livediagram   | the palette's **Layout**, its own group after the pictures (and the strip's Search) |
| livedocuments | the palette's Media, the embed group (and Search)                                   |
| livedesign    | the palette's Media, the embed group (and Search)                                   |
| liveknowledge | a page's slash menu, **Embed File** (found by "embed" and each app's name)          |
| liveplanner   | a Dashboard's **Layout**, **Embed File**: a card in a slot, as a Note or a Title is |

Placing it opens the **Embed File** dialog at once, over the new empty embed; closing it leaves the empty embed, which
a double-click (an Editor's) opens again, as it does on a chosen one to choose another. The dialog is the Connect
list's: the role first, then the files, in the same rows and ink:

- **Role**: the Connect list's switch ([connected-tabs.md](connected-tabs.md) "Connecting"), Editor first and
  chosen, then Participant and Viewer. An embed is always read-only, for everyone (below), so the role is not what the
  embed shows: it is the role of the **connected tab** Embed File adds for the file, the way in for the host's readers
  who cannot open the file themselves. A screen reader hears what it means with the control: "Anyone who can open this
  <host kind> can edit the file you embed, through its tab. The embed itself is read-only."

- **Connected**: the files this host's connected tabs stand for, first (those a live embed can show).
- **Recent**: the person's Recent across the apps (the index's Recent), the host left out; a file of an app that
  serves no frame (a huddle) is not listed, as it could not be chosen (owner 2026-11-21).
- **Find a File**: typing in the field searches every file the person can open by name, across the target apps (the
  index's `view=search` with `q` and `apps`, at most `LIVE_PICKER_SEARCH_MAX`, 20, a `LIVE_PICKER_SEARCH_SETTLE_MS`,
  250 ms, pause after the last key), in place of Recent; archived files are left out. Under two characters it filters
  Recent and the connected files as before (Work Tracker 1427).
- **Newest names.** Recent and Find a File are read again, quietly, when the page comes back into view while the picker
  shows, as the Connect list is ([connected-tabs.md](connected-tabs.md) "Always the newest names", Work Tracker 1460).
- **Paste a share link**: any share link of a target app. The editor resolves it through the index
  (`GET /api/index/share/:code`, as opening it would, which records it under the person's Shared), keeps the item's id
  and drops the code at once. A link with a share password asks the person to open it once first; a revoked or unknown
  link says so.

Picking a file writes the link and a fresh snapshot (the target's name and a coarse picture of its preview,
`GET /api/previews/items/:id`, below). Choosing again replaces both. Before that:

- **A file not yet connected that the person may share** (its owner, or a joined member of its team): Embed File
  connects it one way at the chosen role, exactly as Connect File does, through the same index door and its checks,
  pass, limits, Share listing and removal. The host gains a connected tab at the end of its tab bar, loose, and stays
  on the tab the embed is on. When connecting fails, the row says why in the Connect list's words and nothing is
  embedded.
- **A file already connected to this host**: embedded; its connection stands at its own role.
- **A file the person may not share**, or a session that cannot connect (a guest, an Offline item, a link's Editor,
  anywhere Connect File's entry does not show): embedded with no tab, each reader with their own access. The row says
  so before it is pressed ("Embeds with no tab: only people with access see it"), and where no session can connect the
  role is not shown at all.

The embed never uses the tab's pass, and the two then live apart: removing the embed leaves the tab, and removing the
tab (which deletes the pass) leaves the embed, shown to each reader with their own access.

## Choosing a tab

A file of several tabs (a knowledgebase: pages) can be shown at one of them, chosen when it is embedded and changed
any time after. The Embed element's hosts (livediagram, livedocuments, livedesign, liveknowledge) and liveplanner's
Dashboard card offer it; the
tab's words follow the target ("tab", a knowledgebase's "page").

**In Embed File.** Each row has a **Choose a tab** button at its end, a chevron, beside the press that embeds the whole
file. It opens the row in place to the file's tabs, read once when opened from the target app's
`GET /api/<items>/:id/tabs` ([one-explorer-contracts.md](one-explorer-contracts.md) "An item's tabs") with the
person's own token, so only tabs they may see are listed and nothing is read before they ask:

- **Whole file** first ("Opens where it was last left"), then each tab by name, in the file's order.
- **Readers can switch tabs**, a switch under the list, on: off makes the choice Fixed.
- One press on a tab embeds the file at that tab (connecting first, as a row's press does). A file of one tab says
  "This file has one tab" with Whole file alone; a read that fails says "Its tabs could not be read" with Try Again,
  and Whole file still works. One row is open at a time; its chevron, or Escape inside it, closes it (the dialog stays open, and focus goes back to the chevron).

**On the element: the tab chip.** Once the frame says which tab it shows, the name row gains the tab's name after the
file's ("Launch deck / Pricing"), and before then the kept tab's name. For whoever can open the target it is a
button, a menu of the file's tabs (read when the menu opens, as above), the shown one ticked:

- **An Editor** of the host who picks a tab keeps it as the embed's `liveTab` (one undoable change), and every reader's
  frame opens on it. **Whole file** clears it. **Readers can switch tabs** sets or clears Fixed. On a knowledgebase page,
  which changes only while it is being edited, that is while editing; reading it, an Editor's chip moves only their own
  frame, as anyone else's does.
- **Anyone else** who picks a tab moves only their own frame, for as long as the page is open; a Fixed embed gives them
  the tab's name alone, never a menu.
- **A tab that is gone**: the frame opens the first tab, and an Editor sees the chip in amber, "Tab removed", until they
  choose again. A reader without access sees no tab name at all: the chip shows only once the file has opened for them.

Changing the tab reloads the frame on the new tab with a fresh ticket (`tabId`), as a Screen's does.

## What a reader sees

| The reader                                          | Shown                                                                                                              |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Can open the target, the element on screen          | The target live, read-only, in its app's frame                                                                     |
| Can open it, the element off screen or over the cap | The target's picture, with its app logo and name                                                                   |
| The page is itself framed                           | The picture, with the name and Open ([The frame](#the-frame))                                                      |
| Cannot open it (no access, or signed out)           | The coarse picture, "You don't have access to <name>.", **Open in <App>**; signed in, **Request Access** too       |
| The target is in the Trash or its Archive, or gone  | "This file is no longer there." (an Editor: "Double-click to choose another")                                      |
| Offline, or the ticket could not be had             | The picture if this page has it, else the coarse one, "<name> could not be shown just now.", **Try Again**         |
| A Community copy, or a Community visitor            | The coarse picture alone, with no app or item named and no way to open it                                          |
| A published knowledgebase's visitor (signed out)    | A card: the app logo, the name and **Open in <App>**; the picture only for a file in the knowledgebase's own hands |

**Archived or deleted while it is on screen**: the frame never opens the Explorer (Work Tracker 2121). It shows nothing more
of the file, tells its host, and the element says "This file is no longer there.", as it does when the page is opened
afterwards by someone in the file's space. Anyone else is told what a reader without access is, so they never learn it was
archived ([one-explorer.md "Put away while open in an embed"](one-explorer.md#archived)).

Embeds are read-only for everyone, whatever the role chosen and whatever the reader's own level (owner decision,
Work Tracker 1375: extend them read-only, never edit in place). A reader who can edit the target works on it through
**Open in <App>**, in its own app, as every reader who can open it may. **Open** (and **Open in <App>** on the no-access card) opens the target at its own address in its own app, in a new
browser tab, at whatever the reader's own access gives there: signed out, its sign-in; signed in without access, the
app's not-found page. A signed-in reader is also offered **Request Access** ([request-access.md "On
screen"](request-access.md#on-screen)): one press asks the target's owner, with no note on a card this small, and
it then says **Requested**, held for the page so every embed of that file agrees. A signed-out reader is told what
to do ("Ask its owner to share it with you"). The host's owner is sent nothing: the request is the reader's own, to
the target's managers.

A reader without access has the coarse picture and nothing finer: it is all the host holds and all they are sent. It
is drawn softened, so its few blocks read as a wash of the file's colours. Readers who can open the target see its real
picture at once, clear while the frame is loading and lightly dimmed after a failure, over the coarse one in the same
box, so nothing flashes or moves as it lands.

**The name is meant to be read.** A host's readers are told which file they cannot open, by its name, because that is
what they ask its owner for ("You don't have access to <name>") and what its Editors read in the element. It is part of
what the Editor wrote into the host by embedding the file, as a link's words are. A Community copy names no file, so it
carries no name either.

**The name row.** The target's app logo, its name and **Live** (a dot, once the frame says hello) sit in a 24 px row
across the element's top, the frame below it, so they never cover the target's own controls (a plan's tab switcher
sat under them, Work Tracker 1386).

**Use the file** and **Open** sit in a row just above the element's top left, outside the target's own content, shown
on hover or focus, and counter-scaled like the canvas's other on-element chrome so they are one size on screen (28 px)
at any zoom.

## Loading only on screen

A frame is a whole app, so the host keeps their number small:

- An embed asks for a ticket only while at least `LIVE_EMBED_VISIBLE_RATIO` (10%) of it is in view, after
  `LIVE_EMBED_SETTLE_MS` (400 ms) there, so a fling past it asks nothing.
- At most `LIVE_EMBEDS_MAX` (3) frames are live in one page at once. The rest show their snapshot and take a place as one
  leaves, in the order they came on screen.
- An embed that leaves the screen gives its frame up after `LIVE_EMBED_UNLOAD_MS` (2 s), so a small scroll back keeps it.
- Tickets are limited per person (the workbench service's limiter) and an embed session lives
  `LIVE_EMBED_SESSION_TTL_MS` (30 minutes), renewed through the host while it stays live.

## The frame

The host frames `<target origin>/embed/workbench?d=<itemId>&live=1#ticket=<ticket>`: the target app's own workbench
page, which redeems the ticket, binds to the host's origin and shows the item at the view level ([workbench
embeds](../011-workbench/workbench.md)). `live=1` (`LIVE_EMBED_FRAME_PARAM`, added by the host to the ticket's path)
tells the page it is a live embed's frame, not a developer tool's workbench (Work Tracker 1386).

**The item only.** A live embed's frame shows the item and nothing of the editor around it: no Map, no footer (Tools,
Settings, Inbox, Open in <App>), no tab bar, palette, panels, tour, start panels or Quick Style, and no full screen. It
takes the share-code embed's look (each app's `docs/specs/013-workspace/embeds.md` "What renders", for example
[livediagram's](../../../../livediagram/docs/specs/013-workspace/embeds.md)): the item and, for an item of several tabs, the small tab switcher, with no link-out
badge, as the host's own row (the name, Live, **Open**) is the only way out. It shows no zoom controls either: the frame
takes no pointer until **Use the file**, lands fitted, and pinch and Ctrl-scroll still zoom, and with nothing in its
right-hand corners no bar of the host's page (liveknowledge's Edit bar) can sit over its controls. It lands fitted: a canvas or a design
fits its content, a plan shows its board, a document its page. The workbench page without `live=1` (a developer
tool's workbench) keeps the workbench's chrome. The flag is presentation only: the session is still the embed
session, at the view level, whatever the address says.

The host answers the frame's messages as its workbench: `<app>:hello` with `<app>:hello-ack` (named after the host
app), and `<app>:renew` with a fresh ticket (`<app>:ticket`), minted again with the reader's own access, so a reader
who loses access loses the frame at the next renewal at the latest. A renewal that gets no answer (a moment offline)
keeps the frame: it asks again until its session runs out. Messages from any other origin, or any other frame,
are ignored. The frame takes no pointer until the reader turns on **Use the file**, so the host's canvas still drags,
selects and pans over it. The frame is sandboxed without top navigation, so it can never move the host's tab.

**Which tab.** The frame tells its host the tab it shows, as it tells a workbench: `<app>:ready` with
`{tabId, tabName}` once, then `<app>:tab` on every change. A host keeps the latest (only from the frame's own window
and origin, as every message) and may offer to keep it as the embed's `liveTab`. The tab's id and name reach the host
page only from a frame minted with the reader's own access, so no tab name reaches anyone who could not open the file.
A ticket asked with `tabId` opens the frame on that tab. A frame whose file did not load (not found, or an error) says
nothing: the tab it holds then is a placeholder, not one of the file's, so the host shows no tab name and offers none
to keep, and the frame shows its own Not Found or error page.

**A fixed tab.** A host showing a Fixed embed adds `tabs=fixed` (`LIVE_EMBED_TABS_PARAM`) to the path, and the
target's page draws no tab switcher, so its readers stay on the tab the ticket opened. Like `live=1` it is
presentation only.

**Laid out by its frame.** A host that shows the frame as a face of its own, laid out at a set width and scaled onto
it (livehuddle's Plan Board and Screen, on a wall or a stand), adds `layout=frame` (`LIVE_EMBED_LAYOUT_PARAM`) to the
path. The page then picks its layout by its frame's width alone: below 640 px it is a phone, and otherwise it is not,
even on a touch screen. Without the flag, a short frame on a touch device counts as a phone held sideways, so an
800 px Plan Board, under 500 px tall, showed liveplanner's phone list instead of its columns. A frame opened large
(the host's overlay) does not add the flag, so on a phone it keeps the phone's layout. The flag lasts for the page's
life, through the frame's own navigation, and like `live=1` it changes only the presentation.

**Its theme.** On `hello` the host also sends `<app>:theme` with `colourScheme`, and the frame follows that, not the
device. A host normally sends its own appearance, so the frame matches the page around it. A host whose face has its
own fixed look can send that look instead: livehuddle's Plan Board is a whiteboard, white in any light, so its face
always asks for `light`. Its open-large overlay sends the host's appearance, as every other host does. The host keeps
sending: when its appearance changes after `hello` (a reader's pick, or a System appearance the OS flips at sunset),
the host sends `<app>:theme` again, once per change, so an open frame never stays in the old appearance until a reload
(Work Tracker 1942). A face with a fixed look sends nothing more.

**Framed by our apps alone.** A live embed's frame (`/embed/workbench` with `live=1`) is served with
`Content-Security-Policy: frame-ancestors` naming the apps' own origins in the frame's environment (production's,
staging's, or the local ports), so only a page of one of our apps can frame it; a workbench frame without `live=1`
keeps its developer tools' framing, held by its ticket's origin as before. liveplanner's card page (`/embed/card`, the
Inbox's card in place, [Workbenches "A card ticket"](../011-workbench/workbench.md#live-embed-tickets)) is framed the
same way, by the apps' origins and liveworkspace.app's own in its environment, and by nobody else. The other paths keep
`X-Frame-Options: DENY`.

Embeds never nest: a live embed on a page that is itself framed (a live embed's own frame, a share-code embed, a
workbench) shows its snapshot and Open only, so two files embedding each other never open frames without end.

## Snapshots: exports, copies and Community

- **Exports draw the picture.** An image, PDF or SVG export made in the editor draws the target's own picture, asked as
  the person exporting. A server's render has more readers than one (a thumbnail, a share picture, an agent's preview),
  so it draws `livePoster`, the coarse one (or the embed's plain card, as any embed exports, when there is none). JSON exports, copies and offline copies keep the
  link: it is not secret, and it opens nothing for a reader without their own access.
- **Community copies and Community visitors** get the coarse picture without the link or the name: `liveItem` and
  `liveName` are dropped (`redactElementsForCommunity`), so a stranger is told of no other item, and nothing can open
  it.
- **A published knowledgebase** (liveknowledge's [Publish to the
  Web](../../../../liveknowledge/docs/specs/030-knowledgebase/publishing.md#embedded-files-on-the-public-site)) draws
  each embed as a still card, as its pages run no script: the app logo, the name and **Open in <App>**, and a picture
  only when the file is in the knowledgebase's own scope (the same team, or the same owner's personal files), asked of
  the index with `POST /app/items/:id/embed-scopes`; any other file shows "Only people with access can see this
  <kind>." in its place. The picture is the file's own vector preview, light and dark, drawn by the media service for
  the knowledgebase ([previews.md "An embedded file's picture"](../006-media/previews.md#an-embedded-files-picture))
  and served under the site; the element's coarse picture stands in only when there is none.
- **Agents** read the element as it is stored (the link and the name; the link is no secret) and cannot make one:
  choosing a file is the editor's, where the person's own access is at hand.
- **No pass code lands anywhere.** No share code is stored on the element, in a snapshot, in an export, in a copy, in a
  Community post or in an agent's read. A pasted link's code is used once to find the item and dropped.

## The snapshot picture

**What is shown.** The target's picture is its preview (`GET /api/previews/items/:id`), asked with the reader's own
token when the element comes within 200 px of the screen, in the reader's appearance, drawn at most
`LIVE_POSTER_MAX_EDGE` (480) pixels on its longer side. It stays in the page's memory: one read per file and appearance
per page load, shared by every embed of the file and by an export, and one that failed is asked again after a minute.
It is never written into the host, a draft of it or the browser's storage. The preview answers each reader by their
access at that moment, so someone whose access has ended gets no picture on their next load.

**What is kept.** `livePoster` is the coarse picture: a PNG data URL of at most `COARSE_PICTURE_MAX_EDGE` (16) pixels a
side and `COARSE_PICTURE_MAX_CHARS` (2,000) characters, made by averaging the picture down. It is what shows before the
picture lands, offline, and to anyone the picture is not for. With nothing finer in the host, a save by someone without
access has nothing to lose: the picture of everyone who can open the file comes from the file.

**Every way in and out keeps to it.** An api still takes an element with a larger `livePoster` from an older page, the
API, an agent, an import or a copy, and keeps the element without it; the next Editor who sees the file live gives it a
coarse one. What was stored before this rule reads by it as it is: a document, its history, versions, snapshots and
undo, a template or a duplicate, a backup or export, a saved Library item, a share picture kept by the media service and
a room's live messages all go out without a larger one, and no stored document is rewritten for it.

**Kept fresh.** When an Editor's frame says hello (the file live for someone who may choose it), the coarse picture of
the file as this page read it replaces the stored one when they differ, outside undo history (as a custom colour is),
and reaches collaborators as any change does; one that matches writes nothing. Nobody else's frame writes: a
Participant's, a Viewer's, a link reader's, and a knowledgebase page's while it is read rather than edited. An undo past
the redraw may bring the earlier one back, and the next live open draws it again. Only `data:image/webp`,
`data:image/jpeg` and `data:image/png` pass validation; anything else (an SVG, any other URL) is refused, so a poster
can never carry a script.

**A site's file embed** (livesites, "A file shown on a published livesites page" above) keeps no picture either: the
editor draws it through the site's own link (`/api/previews/share/:code/image.svg`), which everyone who edits the site
holds, and with the link gone there is none.

## Security

- **The reader's own access, every time.** A ticket is minted for the person asking, on their own grant on the target,
  at the view level. A host's share link, its Community link, an API token, a workbench session and the Drive mirror
  mint nothing.
- **Framed only by our apps.** The live frame's `frame-ancestors` names the apps' origins alone ("The frame").
- **The ticket is bound to the host's origin.** The body names the page's origin; the service takes only an app
  origin of this environment (any loopback origin in development). The frame mounts only for that parent, so another
  site cannot frame a reader's embed.
- **No new standing access.** An embed session is a view-level workbench session that lives 30 minutes; it is never
  listed as a pairing, and ending the person's account ends it.
- **Validation keeps the link and the snapshot narrow.** `liveItem` is exactly `{app, itemId}`, `app` one of
  `LIVE_EMBED_APPS`; `liveTab` exactly `{id, name}`, the id an id's shape and the name at most 200 characters, `liveTabFixed` only `true`;
  `liveName` is at most 200 characters; `livePoster` is a raster data URL under the cap, kept only when it is coarse.

## Telemetry

Each host counts, under its own app: `Element·Added·LiveEmbed` (a file chosen) and `Canvas·Used·LiveEmbed` (a frame
went live). A connection Embed File makes counts as Connect File's does, `Tab·Added·Connected`, and
`Tab·Added·EmbedConnected` beside it, so a chart can tell embeds that brought a tab from those that did not.
Never a name, an id or an app.

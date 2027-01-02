# liveworkspace for Chrome and Brave

One browser extension for every app. It brings the workspace to the tab the person is already in: find and open
anything, see what is live, capture part of any page into an item, keep an item open beside a page, and recognise our
links wherever they appear. It is a client of the platform's existing doors and adds no service of its own.

## Who it is for

People who already use liveworkspace and spend most of the day in other tabs: a tracker, a mail client, a chat, a
staging site. Without it they copy links by hand, screenshot into a downloads folder, and switch tabs to see whether a
call has started.

## Sign-in

- **The browser's own sign-in.** The extension signs in as the person already signed in to liveworkspace.app in this
  browser. Its background asks `GET /api/auth/workspace-token` on liveworkspace.app for the short-lived workspace
  token ([accounts.md](../003-accounts/accounts.md) "liveworkspace.app's own token"); a browser sends an extension's
  request to a host it may reach as `Sec-Fetch-Site: none`, with that host's cookies, so the route's same-origin rule
  holds. There is no second password, OAuth client or pasted token.
- **Signed out.** A `guest` answer counts as signed out. Every surface then shows one Sign In button, which opens
  liveworkspace.app's sign-in page in a tab; the extension notices the new session within a minute, or at once when a
  surface opens.
- **The token.** It lives in the background's memory and `chrome.storage.session` (never written to disk), is asked
  again a minute before it expires, and is never handed to a web page. Content scripts ask the background for data;
  they never hold the token.
- **One account.** The account is the browser's. Signing out on liveworkspace.app or in any app signs the extension out.
- **What a sign-out clears.** At once: the token, every kept list and preview, which Inbox rows and calls were
  announced, a question or item waiting for the side panel, browser notifications still showing, and the two settings
  that name the person's work (the space it shows, and where captures last went). Settings that are about the browser
  and not the person stay: Live links, the new tab and its arrangement, the two notifications, the look and the popup's
  size. Another account signing in clears the same things. A list asked for before the sign-out and answered after it is
  dropped: never kept, shown or counted on the button.
- **How it learns of it.** The page that signed out tells it ("Talking to the sites" below), in every open browser
  profile that has the extension and signed out there. When it can't be told (it is turned off, it is a copy from
  before this, or the session was ended from another device), it clears them when it next starts or next checks who is
  signed in, which it does at least every 15 minutes while the browser is open and online. Offline, it clears when it is
  next online: no answer is never read as a sign-out. A closed account is a sign-out.

## What it may reach

- **Always:** liveworkspace.app and every app's sites (production, or the local ports in a development build).
- **On demand:** the open tab, when the person opens the command bar, captures, or opens the side panel on it
  (`activeTab`).
- **Asked once:** every site, only for Live links. Turning Live links on asks the browser for that permission; turning
  it off gives it back. Without it nothing runs on other sites until the person acts.
- The extension sends a page's text to liveworkspace only when the person asks (Ask AI, an AI summary on a capture,
  drop or clip). It keeps no history of pages visited.

The Privacy Policy's "The browser extension" section (`/privacy#browser-extension`) says what it reads and keeps, as
the Chrome Web Store requires: the session token in memory only, settings in the browser's storage, kept lists and
previews on the device until sign-out (cleared at once, or when it next starts or checks), page content only when used there, Live Links' item lookups, no analytics.

## Talking to the sites

liveworkspace's own pages may ask the extension three things: whether it is installed, its settings, and to change
one. And they tell it one: that the person signed out. Settings, Browser Extension asks, to show Connected and how to find it rather than Add to Chrome, and, where the
installed copy can, to show and change those settings in place ([site.md](../010-site/site.md), Settings).

- The page sends `{ type: 'hello' }` to the store item (`EXTENSION_ID` in `@liveworkspace/sites/extension`); the
  extension answers `{ type: 'hello', version, features: ['settings'] }`. `features` is the handshake: a copy that
  answers without `settings` (released before it) can't be asked the other two, and the panel doesn't ask.
- `{ type: 'get-settings' }` answers `{ type: 'settings', schema, values }`: the settings it lets a page change, each
  with its key, kind (`toggle`, or `choice` with its options), label and description, and their values now. The panel
  draws its rows from that schema, so a later extension adds a setting without a change to the panel.
- `{ type: 'set-settings', key, value }` changes one, in the browser's synced store, the same one the extension's own
  Settings write: the extension acts on it at once, and its own pages show it. It answers with the settings as they
  now are, or `{ type: 'error', reason }`: `unknown-setting` for a key outside the schema, `bad-value` for a value its
  kind doesn't allow (a toggle takes `true` or `false`, a choice one of its options), and nothing is written.
- `{ type: 'signed-out' }` says the person signed out of liveworkspace in this browser. Every sign-out that ended the
  liveworkspace session sends it (liveworkspace.app's own, every app's, and the one after Delete Account), once the
  session has ended and before the page leaves, waiting at most a second. The extension clears everything it keeps for
  the person ("Sign-in" above), answers `{ type: 'signed-out' }`, and asks liveworkspace.app who is signed in. It needs
  no handshake: a copy that doesn't know it gives no answer, and the sign-out goes on. Signing out of one app alone,
  with the liveworkspace session still on, sends nothing.
- Only the sites' own origins can send them: the manifest's `externally_connectable` lists the same sites as its hosts
  (production, or the local ports in a development build), and the extension checks the sender's origin again in the
  handler before answering. Any other page, or any other message, gets no answer.
- What a page may read and change is a fixed list: Your Day on the New Tab, Call Notifications, Inbox Notifications
  and the Look (System, Light, Dark). Nothing else in the store leaves the extension: not the account or its token
  (held apart, in session storage), the space it shows, where captures last went (item names) or the new tab's
  arrangement. Live links stays in the extension's own Settings, since turning it on asks the browser for every
  site, a prompt only the extension's own page can show. So it needs no new permission and the browser asks the
  person nothing.
- No answer (not installed, an older version without it, a development build under another ID) reads as not
  installed, and a settings read that fails or answers oddly hides the settings, with no error. A copy installed
  before this reaches people only once a version with it is released (Releases below).

## Toolbar popup

The pinned icon opens a panel of 800 by 584 at first. The person resizes it from either bottom corner, between 520 by
400 and 800 by 600 (the browser's limit); double-clicking a corner puts the default back. The size is kept in this
browser and read before the first paint. The grid of cards fills whatever width it has.

- **Header:** the liveworkspace mark and wordmark (it opens the Explorer), a space menu (My Space first, then each team, then Everything: it
  filters the lists and becomes where new items are made; Everything makes them in My Space), the Live Now count and
  Settings.
- **Search:** searches every app at once as the person types, the Explorer's search
  ([one-explorer.md](../004-index/one-explorer.md)). Enter opens the first result; Alt L opens the command bar on the
  page instead.
- **A quick Enter**, pressed before the results of the words typed are in, waits for them and takes the first, here and
  in every search box of the extension (the command bar, the side panel, the new tab, a place to save to): never a row
  the words before found. Any further key takes it back, and with no match nothing opens.
- **Jump Back In, Pinned, Inbox, Shared With Me:** four tabs. The item tabs show a grid of compact cards (as many
  across as fit, up to twelve, scrolling): each card shows the item's real preview (the index's preview, light or dark with the
  browser), its app icon, title and when it changed, and who is editing it now when someone is. Pinned is the
  Explorer's pins. The Inbox tab carries the unread count and lists the newest rows: Reply answers a comment thread in
  place, a row opens the Explorer's Inbox with it chosen (as the new tab's do, below), Mark All Read clears the count.
  A row is new by the editors' notice rule ([inbox-notices.md "What notifies"](../004-index/inbox-notices.md#what-notifies)):
  the person's own comment is not, nor their assistant's remark with their token, but their assistant's ask is
  (**Claude asked for your response on** the item). A card the person assigned themselves is listed and counted but
  never raises a browser notification.
- **Live now:** beside the grid only while a call is on: the space or item, its
  people, and Join.
- **Footer:** Capture and Open Side Panel on the left; New File on the right opens a menu of every app (mark, what
  it makes, app name), naming the space it makes in. Open Side Panel opens the panel from the popup itself, inside the
  click, as the browser requires.

The toolbar badge is the Inbox's unread count. While the person is in a call it turns green.

## Typing with an input method

While an input method is composing a word (Japanese, Chinese or Korean input), Enter picks it and Escape drops it, in
every field of the extension: nothing is sent, opened, closed or cleared until the word is done.

## Command bar

Alt L (changeable in the browser's shortcuts page), or the popup's search, opens a bar over the page the person is on.

- Results come from every app as they type, each with its app icon, where it is, and a large live preview of the one
  selected; arrow keys move, Escape closes, and focus returns where it was.
- **Insert Link Here** (Enter) puts a link to the selected item, titled with its name, into the field the person was
  typing in before the bar opened (a text field gets the URL; a rich editor gets a titled link). With no field it copies
  the link.
- **Open** (Ctrl or Cmd Enter), **In Side Panel**, **Copy Link**.
- **On this page:** Ask AI about the page and the workspace; Make a Card from the page in a chosen plan; Capture part
  of the page.

## Side panel

The browser's side panel, beside any page, on the extension's own page. It follows the tab beside it: what it shows
changes as the person switches tabs or a tab navigates. Each browser window has its own panel: an item or a question sent
to the panel opens in the window it was asked from, never in another window's open panel.

- **Header:** Back (after opening an item from the panel), the liveworkspace mark (it opens the Explorer), Find an
  Item, Settings, then Help and Close in one pill. Find an Item (and Pin an Item) opens a search over the panel whose
  header ends with the same pill.
- **Beside one of the person's items** (the tab is on one of our apps' item addresses): that item, without a preview,
  since it is open right there. Its title, app and last change, with Pin and Copy Link. **For You:** the unread Inbox
  rows on this item (comments, mentions, assignments), with Reply. **Activity:** the item's history, newest first,
  read again each minute while the panel is in view: who, what they did, and any words (a comment, an old title).
  Repeated changes by the same person in a row fold into one line ("edited it · 3 times").
- **Beside anything else:** **This Page** (its title and site, Ask AI About It, Capture, and a hint that things can be
  dragged onto a pinned item), **Live Now** with Join while a call is on, the **Inbox** while anything is unread,
  **Pinned** items as rows (Pin an Item finds another), and **Jump Back In**, the ten latest. A row opens its item in
  the panel: its live preview at the panel's width, who is in it, its latest change, and Open, which edits it in its
  own tab. The editor itself is not framed in the panel: Chrome sends none of our sites' sign-in cookies into a frame
  inside an extension page, so a framed editor would open signed out.
- **Drop onto it:** dragging text, a link or an image from the page over an open item, or onto a pinned row, shows
  where it will land: a new card (a plan), a new section (a knowledgebase page), a note or image (a diagram or design),
  a quote (a doc). The drop carries the page's title and link.
- **Ask:** a question about the page and the workspace. The answer comes from Ask AI
  ([ask.md](../020-ask/ask.md)), with the page's text and the workspace's best matches as its passages, and names
  its sources as chips (an item opens it; This Page scrolls nowhere and is only named).

## Item menu

Right-clicking an item anywhere in the extension (a popup card or row, a new tab card, a side panel row), or pressing
the keyboard's menu key on one, opens its menu at the pointer, kept inside the window:

- **Open**, where that surface opens things; **Open in Side Panel** (not in the panel itself).
- **Copy Link**, the item's own address, for people who can already open it.
- **Copy View Link** and **Copy Edit Link**: a share link at that level to hand someone
  ([sharing in one-explorer-contracts.md](../004-index/one-explorer-contracts.md)). The item's live link at that
  level for every tab is reused when it has one, never a connected tab's pass, which goes with its tab; otherwise a
  new one is made, never expiring, as the Share dialog's default. Only someone who may share the item gets one; anyone
  else sees why.
- **Pin** or **Unpin**.
- **Move to Trash**, after a confirm in the menu. The menu then says "Moved to the Trash" with **Undo** for a few
  seconds, which brings it back where it was; after that it is restored from the Explorer's Trash.

A copy says so in the menu ("View link copied") before it closes. Arrow keys move, Escape closes.

## After an update

The extension's pages (popup, side panel, new tab, settings) load the newest files, but the background that answers
them can keep running an older copy until the browser restarts it (an unpacked build rebuilt in place does this
every time). When a page asks the background for something it doesn't know yet, the extension restarts itself so the
newest copy answers, and the page says "liveworkspace was just updated and is restarting. Open it again and try once
more." It restarts at most once an hour, so a request it can never answer doesn't restart it again and again; past
that, the page says to reload liveworkspace from the browser's Extensions page. A request that finds the background
asleep is sent once more before it fails. No failure ever shows an internal call name: a page says what went wrong
in plain words and what to do (sign in, check the connection, try again).

## Releases

The extension reaches people through the Chrome Web Store, which updates every installed copy by itself within hours
of a version being approved; nobody reinstalls, and settings in the browser's synced storage carry over. Merging to
`main` ships nothing to browsers: a release is started by hand.

- **Extension Release** (`.github/workflows/extension-release.yml`, run from the Actions tab) packs the production
  build and sends it to the store through the Chrome Web Store API (v2). Its one choice, **Release**:
  - **Submit for review** (the default): uploaded and submitted; it goes live as soon as the store approves it.
  - **Stage for review**: uploaded and submitted, held once approved, and published later from the Developer
    Dashboard.
  - **Dry run**: packs and says which version it would send, sending nothing.
- **The version is worked out, never typed.** The job asks the store for the version it holds (live, or waiting in
  review) and compares it with `liveworkspace/apps/extension/package.json`. A higher version in `package.json` (a
  minor or major step made in a pull request) goes as written; otherwise it goes as the store's next patch. The
  store refuses a version it has seen, so the step is always up. The step is made in the job's own checkout and is not
  committed: the store is the record of what shipped.
- **One submission at a time.** The store holds one version in review; while one waits, the job stops and says so
  rather than replacing it (cancel it in the Developer Dashboard to send a newer one).
- **No key is stored.** The job signs in to Google through Workload Identity Federation: the `liveworkspace` Google
  Cloud project's `github` pool takes GitHub's token from this repository only, and lets it act as the
  `extension-release` service account for an hour. That account is added to the publisher in the Developer Dashboard
  (Account, Service account; the store allows one per publisher). The publisher and item IDs sit in the workflow, since
  neither is secret. The item, its listing and its privacy answers are made in the Dashboard once, by hand; the API
  cannot create them.
- The job's summary names the version, what the store said (`PENDING_REVIEW`, `STAGED`, `PUBLISHED`) and any warning,
  and keeps the zip as an artifact for 30 days.
- **Waiting changes are noticed.** Since a merge ships nothing, a change can be merged, its card done, and no browser
  ever get it (a page asking a copy from before a feature reads it as missing, "Talking to the sites" above).
  **Extension Unshipped** (`.github/workflows/extension-unshipped.yml`)
  runs each morning, by hand, and after every Extension Release. It takes the commit the last release that sent
  something (not a dry run) was built from, and lists the commits merged to `main` since that change what the
  extension ships: anything in `liveworkspace/apps/extension` but its tests and test and lint config, and the
  pages' contract with it (`packages/sites/src/extension.ts`). With any, it keeps one issue open, **Extension changes
  waiting for a release**, naming each commit, the release it is measured from and how to send one; with none, it
  closes that issue, naming the release. Shared packages the extension bundles are not counted: they change most days
  for the apps, and would hold the issue open for good. A version the store later rejects counts as sent; the
  Developer Dashboard says so by email.

## Speed

Each page paints at once from what it showed last: the popup's, new tab's and side panel's lists are kept in the
extension's own localStorage (never a visited site's) and replaced when the network answers, and dropped on sign-out and when another account is
signed in, whether or not a page of the extension is open. An open page shows Sign In at the same moment. A list never shows another list's answer while it loads (Shared With Me never holds Pinned's).
The held sign-in paints first while a fresh check follows. Only an answer signs anyone out: with none (offline, a busy
server) whoever is shown stays, and so do the kept lists, the button and its badge. Previews are kept by their version in the background's
Cache API (up to 300) so they survive the service worker's sleep; like the lists they are dropped on sign-out and when
another account is signed in, wherever that was done, and which Inbox rows and calls were announced is learnt afresh. The name is read beside the token, not after it.

## Capture

From the popup, the command bar, the right-click menu or Alt Shift S.

- The page dims; the person drags an area (or presses Enter for the visible page). The size shows as they drag.
- **Mark it up:** Box, Arrow, Text and Blur, drawn on the picture, with Undo.
- **Save to:** a knowledgebase page (a new section with the picture), a card in a plan (a new card with the picture),
  a design (the picture on the canvas), a diagram (an image node), or a doc (a quote and the page's link, appended to
  its article, which takes no picture). A connected tab is never offered, since it shows another item. Each choice shows where
  it will land, by name, and remembers the last place used for each.
- **AI summary and link:** on by default; a short summary of the page goes with the picture, and the page's link
  always does.
- **Saved:** a toast with Open and Undo; Undo removes what was added.
- The sheet (the capture tray, and the Clip and Make a Card sheets) ends its heading with Help and Close in one pill;
  Escape closes it too.

The right-click menu also offers Clip Selection To (the selected text as a quote, same places) and Ask AI About This.

## Live links

When on (Settings, off until the person turns it on):

- A link to any of our items on any site gains its app's icon and, when someone is in the item, a live dot.
- **Hover card** (after a short pause): the item's live preview, title, where it is and what access the person has,
  who is in it now, the latest change by whom ("You" for the person's own) and when, and open comments; Open, In
  Side Panel and Copy Link.
- **Paste as:** pasting one of our links into a rich editor offers Title Link (the item's name, linked) or Plain Link.
- An item the person cannot open shows only its app icon: the card says Request Access.

## Calls from any tab

- **Live now** in the popup and the new tab lists calls the person can join, from their Inbox's call rows and the Live
  Now of their Home ([item-calls.md](../004-index/item-calls.md)).
- **Join** opens the call in a small window that stays beside the person's tabs (a browser popup window, 420 by 680,
  livehuddle's own call page), so the call keeps going whatever tab they are on.
- **Notifications:** when a call starts in an item or space the person is in, a browser notification offers Join.
  Settings can turn these off.
- Sharing a tab into a space and pointing at it together is not part of the extension: it needs a shared co-browsing
  room the platform does not have.

## New tab

Off until turned on in Settings, as Chrome asks of an extension that changes the new tab.

On, it is the Explorer's Home brought to the new tab ([Home's layout](../004-index/one-explorer.md#homes-layout)),
laid out the same way and arranged by the person:

- **Top bar:** the liveworkspace mark and wordmark (a link to liveworkspace.app), the space menu (its list opens over
  the hero), **Customise** and Settings (the options page, in this tab).
- **Hero:** a rounded band over a backdrop the person picks. At first it is the new tab's own, **Workspace**
  (`newtab/WorkspaceBackdrop`): seven threads, one per app in its own colour, rise out of the calm left where the words
  sit, each carrying a small piece of its app's work (a flowchart, a board, a page, shapes, a table of people, a page
  tree, a website) along the open strip under the box, then sweep up and away behind What you can make. The pieces show only
  once the band is 64rem wide, so they never sit under the box or the tiles. The others are the Explorer's (the All
  Apps dots, Blueprint, Board lanes, Typesetter, Shape kit, Huddle, Tree, Columns; `HeroBackdrop` in `@liveworkspace/explorer`),
  each in its app's colours. On it: the day (with the space when one is chosen), a greeting by the account's first
  name, and one box that searches the workspace, asks AI, or takes a web address. Tab switches the box between Search
  and Ask AI, typed or not (Shift+Tab leaves it), and so does the chip at its right (**Ask AI**, or **Search
  instead** while asking). Asking opens the side panel in that key press or click, with the question waiting in it. Beside it from 64rem (under
  it below), **What you can make**: one tile per app, the Explorer's All Apps set (`workTiles` in
  `@liveworkspace/explorer/work-kinds`), each opening that app's start on its kind's category (`/new?category=`) in
  the chosen space, before anything is made.
- **The top row is fixed:** **Continue** (the item last opened: its preview whole at 16:10, never cropped; beside it
  its app and kind as a chip, its name large, when it was opened, what it holds and who is in it as rows with a glyph
  each, and Continue at the foot, level with the preview's; under them from a 72rem page, **Before that**: up to three
  runner-ups as small preview cards in a row) and **Pinned** (up to six pins as preview
  tiles, empty places as dashed tiles, "4 of 6", Unpin on each tile's corner). Nothing to continue: Pinned takes the
  row. Neither moves.
- **Widgets, in two columns** (a wide main and a narrow side, one column under 60rem): **Recent** (preview cards wide,
  rows narrow), **Live Now** (calls on now with Join, and items someone else edited in the past hour), **Due Today**
  (cards due today or overdue from the person's plans, each opening its card) and the **Inbox**. At first main holds
  Recent and side the rest. Each item shows once: Continue, then Pinned, then Live Now, then Recent. A widget with
  nothing in it steps aside; a column left empty gives the other its width.
- **Each panel's header** is one row of the same height over a rule the panel's width: its mark (a glyph on a tile
  of the panel's own colour), its name in bold, a count or note as a pill ("4 of 6", "2 new", "2 · 1 overdue", "Past
  hour"), and its action at the right (Recent's **See All**, the Inbox's Mark All Read and **Open**).
- **An Inbox row opens the Explorer's Inbox** with that message chosen (`/explorer/inbox?at=<row key>`, the `?at=`
  arrival of [inbox notices](../004-index/inbox-notices.md)), on the row's app's address, or liveworkspace.app's for an
  app with no Inbox (livehuddle), never the item itself. The same holds for the popup's Inbox and a notification's
  click.
- **Customise** opens a panel at the page's right edge: **Backdrop** (each drawn as a small swatch), **Show**
  (the greeting, What you can make), **Widgets** (each with a switch to show it, Move Up, Move Down, and Move to Main
  or Move to Side), **Reset**, and **Turn Off New Tab Page**. Every change shows at once and saves to the browser's
  synced settings, so it follows the person to their other browsers; Escape, Done or the close in its header's Help
  and close pill closes it. Each move is announced.
- The browser adds its own line at the foot of an extension's new tab, naming the extension; the extension cannot
  change it.

Off: a plain page with one search box that searches with the browser's default search engine.

## Settings

The extension's own options page and the popup's Settings: Live links (and the permission it asks for), new tab,
call notifications, the light or dark look (or the browser's), keyboard shortcuts (a link to the browser's page),
and Sign Out. The new tab, the two notifications and the look can also be changed from liveworkspace's own Settings,
Browser Extension ("Talking to the sites" above); both write the one synced store, so each shows the other's change. The accounts API refuses a sign-out from the extension's own origin, so Sign Out runs from a
liveworkspace.app page: an open one, or a small one opened in the background for the moment it takes. There it first
forgets this browser's phone notifications, as every sign-out does ([push.md](../003-accounts/push.md#signing-out)).

## First run

Installing the extension opens a welcome page once (Settings at `#welcome`): the account (Sign In when signed out),
Pick a Look (System, Light, Dark, each drawn), Your New Tab (Your Day or the Browser's Own, each drawn), Live links
(asking the browser for every site in the click), and Keep It Close (the shortcuts, and how to pin the button). Every
choice saves as it is made; Done closes the tab.

## Accessibility and look

Every surface is keyboard-first, with visible focus, labels on icon buttons, and text at 4.5:1. Every drawer, sheet
and panel that closes ends its header with Help and the close in one pill, the apps' own
([close-button.md "Help and the close, one well"](../022-interface-design/close-button.md)); Help opens its section
of the help centre's Browser Extension article in a new tab, at liveworkspace.app, since the extension has no help of
its own. The pill is drawn by the extension (`ui/HelpClose`) with its own tooltip, since the apps' tooltip and hover
card cannot reach into a closed shadow root. The command bar's Esc stays a search field control. It follows the browser's
light or dark scheme. Overlays on web pages sit in a closed shadow root, so a page's styles cannot reach them and theirs
cannot reach the page.

## Out of scope

- Firefox and Safari (their extension APIs differ; Chrome's covers Chrome, Brave, Edge, Arc and Opera).
- Co-browsing a tab inside a space (above).
- Any data the platform does not already serve: the extension shows what the index and the apps' APIs answer.

# The footer's Tools menu

Every editor's footer cluster (`ChromeControls`, each product's [Editor app](../../../../livediagram/docs/specs/007-editor/editor-app.md)
"Tab bar") used to carry a button for each tool that works on the whole item: **Automations** (liveplanner),
**Snapshots** (every app), **History** (livedocuments) and **Search** (every app). Each was a word and an icon in a bar that is mostly
about the tabs, so the cluster grew noisy as tools arrived. They now sit behind one **Tools** button, so the bar holds
Settings, the appearance and one way into the rest.

## Where it sits

- **Tools** leads the cluster, before Settings. The **Start Tour** button, when a tour is on offer, comes before it.
- Its glyph is a toolbox. Labelled **Tools** from `sm` up like its neighbours (unless **Button Labels** is off),
  icon-only on a phone (a 40 px target, named "Tools"). It has no hover card: its label says what it is, and the
  popover says the rest.
- **Settings**, right of Tools, is an icon alone at every width, in every editor's footer and the Explorer's bottom bar
  (Work Tracker 1674: "remove the label "Settings" from the settings button in the footer across all apps"). Button
  Labels does not name it. Its accessible name is unchanged ("Application settings" in an editor, "Settings" or
  "<App> Settings" in the Explorer) and its hover card, titled **Settings**, names it on hover and on keyboard focus,
  never on the focus handed back as Settings closes, and lets every click through to the zoom controls it can sit
  over (Work Tracker 1797). Like the
  bell beside it, it keeps a labelled neighbour's padding while Button Labels is on, so the cluster stays evenly spaced.
  One shared button draws it in every editor (`ChromeSettingsButton`, `packages/workbench`).
- It is drawn only while it holds at least one tool. Someone who may use none of them (a Viewer, a Community visitor,
  a workbench frame, an item kept **Offline** without Automations) sees no Tools button at all, never an empty popover.
- The Explorer's bottom bar has it too, holding Search alone.

## What it holds

A popover, not a plain dropdown: a rounded panel with a pointer aimed at the button, 440px wide (Thomas, 2026-12-18: a little smaller) (never past the window's edges), opening above it
(below when there is no room above), its right edge on the button's. It wears the [dialog hero
header](./dialog-hero-header.md) (art `tools`: the tools hung on a pegboard), titled **Tools** with the line "Powerful tools to enhance
your experience." (the title and line stop 7.5rem from the right, clear of the art), its Help and close in the panel's top right, one pill centred on the band's row like a hero header's ([close-button.md](../022-interface-design/close-button.md#help-and-the-close-one-well) "Help and the close, one well"), its Help the Tools article (Quick Controls). Under it, a **home screen** of the tools the app offers and the person may use (Thomas, 2026-12-09: "more like an App
home screen like on a phone"; option A, Springboard, of the five drawn):

- **Icons, three a row** (Thomas, 2026-12-10; was four). Each tool is an icon: its glyph, white, on a 44 px rounded square in the brand's 700 (its 600 in dark mode, so white text keeps its contrast; the
  editor's accent, so a themed tab's too), a faint inner shadow at its foot, and its name centred under it (12 px,
  one line, at most two where a name will not fit, cut past that). Under the icon goes the tool's short name where it
  has one (**Calendar** for Subscribe to Calendar, **Roadmap** for Publish Roadmap), else its name, a tool that opens a
  dialog keeping its closing ellipsis (**Automations…**, **Search…**, **Roadmap…**; Thomas, 2026-12-18). Its full name and its one line are the icon's name and description for a screen reader. An icon has no hover card or
  tooltip (Thomas, 2026-12-10): the name under it says what it is, and the tool, once opened, says the rest. An icon lifts 2 px under
  the pointer (none under reduced motion).
- **The grid, in four categories.** Every tool sits in a grid of four across (three in a phone's drawer; Thomas, 2026-12-18), named under its icon, with no dock
  (Thomas, 2026-12-09: a dock of two icons took room and looked unlike the rest). As Tools grew, its tools are sorted
  into at most four categories, each in its own soft rounded panel titled in sentence case, every panel a step darker
  than the one above so neighbours read apart (Thomas, 2026-12-18), in this order (Thomas: "create up to 4 categories so
  they are more organised"):
  - **Find**: Search, then livediagram's Find & Replace, then Ask AI, then liveplanner's and livedesign's Edit with AI,
    its pencil with a small star kept apart from Ask AI's sparkle.
  - **Automate**: Automations, then livediagram's Draw with AI, liveplanner's Email to Board and livedesign's Bulk
    Create.
  - **Collaborate**: liveplanner's Catch Up, then Timer, Vote and Poll where a session offers them, livediagram's Slide Deck, Walkthroughs,
    livedocuments' Reader Insights, liveplanner's Publish Roadmap and Subscribe to Calendar, then Meetings, then
    Collaborate (the comments and actions panel, where the tab has any).
  - **Organise**: the corner's tools that work on what is on screen ("The corner's buttons are tools", below:
    Contents, Photo, Inspect, Flow, Card Types, the Trash, Tidy Up, Layers, Board, the Magnifier), then livediagram's
    Diagram Check, then liveplanner's Forecast, then History, with Snapshots and livedocuments' Version History inside it.

  Tools differ by app and by mode, so a tool names its category, never the menu: a category with no tool in the app
  or mode on show is left out, heading and all, and when only one is left it shows no heading. Each category starts a
  new row. The arrow keys move through the icons as they are laid out: left and right in reading order, up and down to
  the icon above or below, across a heading into the next category, Home and End to the first and last.
  The pin hint ("Pin a tool to keep it one press away, bottom right.") is a quiet footer line under the panels, centred
  above a hairline with a grey pin, not a line at the top.
  Clear Example Content is not in Tools (owner, 2026-11-17): the palette's example tray offers it.

- **Marks on an icon.** A tool's count sits on its icon's top right corner, as a phone's badge does, ringed in white
  (Work Tracker 1675: "how many of those things I might have configured already"). Six tools count, all through one
  shared count badge, so every count looks the same: **Automations** the rules set up, on or off, amber while one is
  paused; **Walkthroughs** this item's recorded walkthroughs; **Meetings** the item's meetings, "20+" at the read's cap
  (`ITEM_CALLS_READ_MAX`); livediagram's **Slide Deck** the deck's slides; liveplanner's **Catch Up** the cards others changed since the reader's last visit; livediagram's **Diagram Check** the drawing
  problems on the tab on show (errors and warnings, never its suggestions), amber. None at 0, "99+" past 99. Each count is
  worked out from what the tool already holds, so opening Tools fetches nothing (Catch Up's is read once as the plan opens), and its spoken label names what it counts ("12
  rules", "3 meetings", "5 cards changed"), read with the icon's line. Other marks keep their own look (Subscribe to Calendar's Pro mark,
  below). What a tool needs first (Sign In,
  Sync <Item>: "Always there", below) is not drawn on its icon (Thomas, 2026-12-09: the badges cluttered the icons):
  opening the tool says what is missing.
- **Keys.** Opening Tools focuses the first icon. The arrow keys move through the icons as a grid (left and right one
  icon, up and down a row), Home and End go to the first and last, Tab moves
  through them, each icon's pin (below) after it.
- **Pins.** Each icon carries a pin and the home screen a line about them ([Pinning a tool](#pinning-a-tool)).
- **Height.** The home screen is as tall as its icons; each tool is as tall as its own body (Sizes, below), the
  popover snapping between them, never easing (Thomas, 2026-12-18).

Which tools each app offers:

| Row                | App                                                 | Drawn when                                                                                                                                                                                                                  | Opens, inside Tools                                                                    |
| ------------------ | --------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| **History**        | every app                                           | signed in, the open item not shared by link (no longer on the item's ⋯ menu inside an editor); or the person may take snapshots; or livedocuments offers Version History                                                    | the History below, with Snapshots in it                                                |
| **Search**         | every app                                           | the host offers search (the editor and the Explorer's bar)                                                                                                                                                                  | the Search dialog (closes Tools)                                                       |
| **Find & Replace** | livediagram                                         | everyone in the app's chrome, find-only unless an Editor (`can.level === 'edit'`); never an embed ([Find & Replace](../../../../livediagram/docs/specs/007-editor/find-and-replace.md)); Cmd/Ctrl+F and Alt+Shift+F open it | Find and Replace fields, matches by tab, Replace and Replace All                       |
| **Ask AI**         | every app but liveknowledge                         | an item is open (signed out, it opens on Sign In to Ask AI)                                                                                                                                                                 | [Ask AI](../020-ask/ask.md), kept open beside the canvas                               |
| **Automations**    | liveplanner                                         | as its button was ([Automations](../../../../liveplanner/docs/specs/026-plan/automations.md) "The footer button")                                                                                                           | the Automations screen, widened                                                        |
| **Walkthroughs**   | livediagram, livedocuments, liveplanner, livedesign | walkthroughs fit and there is one to play or the person may record ([Walkthroughs](../../../../livediagram/docs/specs/012-collaboration/walkthroughs.md) "In Tools")                                                        | the list to play, and Record Walkthrough                                               |
| **Meetings**       | every app but livehuddle                            | the item is in the cloud and the reader can read its calls ([Start a Call Here](./item-calls.md) "Meetings")                                                                                                                | the item's calls, live first, each opening in place; Start New Meeting                 |
| **Catch Up**       | liveplanner                                         | the plan's cards are loaded, for everyone who can see the plan ([Catch Up](../../../../liveplanner/docs/specs/026-plan/catch-up.md))                                                                                        | what others changed since the last visit, by day; Mark All Seen                        |
| **Edit with AI**   | liveplanner                                         | as its AI button was ([Plan AI](../../../../liveplanner/docs/specs/026-plan/plan-ai.md) "In Tools"): a Board, Sheet, Form or Dashboard tab, AI on                                                                           | Plan AI, its thread and question box, each turn's Undo                                 |
| **Edit with AI**   | livedesign                                          | as its Ask AI button was ([Model AI](../../../../livedesign/docs/specs/032-model/model-ai.md) "In Tools"): a model tab, AI on                                                                                               | Model AI, its thread and question box, each turn's Undo                                |
| **Bulk Create**    | livedesign                                          | an Editor on a tab of logo, wireframe or blank pages, not locked ([Bulk Create](../../../../livedesign/docs/specs/007-editor/bulk-create.md) "Who may use it")                                                              | one page per row of a Sheet or CSV from one template page, kept open beside the canvas |
| **Trace**          | livediagram                                         | in Organise, for everyone who sees the tab, Viewers included ([Trace](../../../../livediagram/docs/specs/008-canvas/trace.md)); never in an embed                                                                           | what a box depends on and affects, the rest faded; routes                              |
| **Timer**          | livediagram, liveplanner                            | as its Session strip button was (livediagram's [session-tools.md](../../../../livediagram/docs/specs/012-collaboration/session-tools.md) "The Session strip"), and in livediagram's Diagram mode                            | the timer's popover, above the pressed button (closes Tools)                           |
| **Vote**           | livediagram, liveplanner                            | as above                                                                                                                                                                                                                    | the vote's popover, above the pressed button (closes Tools)                            |
| **Poll**           | livediagram                                         | as above                                                                                                                                                                                                                    | the poll's popover, above the pressed button (closes Tools)                            |
| **Forecast**       | liveplanner                                         | the plan's cards are loaded, for everyone who can see the plan ([Forecast](../../../../liveplanner/docs/specs/026-plan/forecast.md))                                                                                        | the forecast: its scope, When or How Many, the likelihood chart                        |

- **Automations** counts the rules set up, on or off, on its icon's corner (none at 0), amber when a rule paused
  itself. A paused rule also puts a small amber dot on the Tools button, so the warning the button carried
  is still seen with the menu shut, and the button's name says so ("Tools, a rule is paused").
- **Walkthroughs** counts this item's recorded walkthroughs on its icon's corner (none at 0). It never puts a dot on Tools:
  a walkthrough is there to play when wanted, not news.
- **Meetings** counts the item's meetings, the live one among them, from the read the editor already holds for its Call
  button ([Start a Call Here](./item-calls.md) "Meetings"): opening Tools reads nothing. At the read's cap (20) it
  reads "20+", as there may be more. No dot on Tools.
- **Slide Deck** (livediagram) counts the deck's slides (none at 0). No dot on Tools.
- **Reader Insights** (livedocuments) is drawn for the owner or an Editor of a document in the cloud and opens inside
  Tools on who opened the document, how far they read and its switch ([Reader
  Insights](../../../../livedocuments/docs/specs/012-collaboration/reader-insights.md) "The tool"). Every plan has it
  for the last 7 days, so it wears no Pro mark: on Free its longer ranges carry the mark inside the panel and offer
  the upgrade (Work Tracker 1971). No count, no dot on Tools.
- **Catch Up** (liveplanner) counts the cards other people changed since the reader's last visit to the plan on this
  device (none at 0, none on a first visit), read once as the plan opens
  ([catch-up.md](../../../../liveplanner/docs/specs/026-plan/catch-up.md) "The badge"). No dot on Tools: it is news
  to read when wanted, not a fault.
- **Diagram Check** (livediagram, Diagram mode, an Editor's; [Diagram Check](../../../../livediagram/docs/specs/008-canvas/diagram-check.md))
  counts the drawing problems on the tab on show, amber (none at 0); its suggestions never count. Worked out in the
  browser from the tab the editor holds, so it fetches nothing. No dot on Tools: a problem is there to fix when
  wanted, not news. It is not pinned by default.
- **Subscribe to Calendar** (liveplanner), with Pro on, wears the round Pro mark (the outline mark as a circle) on its
  icon's corner while the plan's owner is on Free, as the person's own subscription read already holds it, and its
  line ends "Part of Pro." A press opens it, whose dialog offers the upgrade (Work Tracker 1666,
  [calendar-feed.md](../../../../liveplanner/docs/specs/026-plan/calendar-feed.md) "Tiers").
- Pressing an icon opens its tool **inside Tools** (below), sending the same telemetry the button did. **Search**,
  liveplanner's **Automations** (owner, 2026-11-17) and liveplanner's **Publish Roadmap** (owner, 2026-12-07: its
  settings sit beside a preview of the page, wider than Tools) are the exceptions: each closes Tools and opens its own
  modal, Search the universal search panel, Automations its full-size screen of rules and Publish Roadmap its wide
  dialog. Their full names read **Search…**, **Automations…** and **Publish Roadmap…** (in their hover cards), the
  ellipsis saying they open outside Tools; under the icon the ellipsis is dropped.

## Pinning a tool

Thomas, 2026-12-15 (Work Tracker 1839; Direction 1 and bar B1 to B9 of the design canvas): "add a pin icon to apps in
the tool list for any app ... When I click the pin icon, the app also appears as a button in the bottom right corner to
the right of undo/redo". A tool someone uses all day is one press away, in every editor, built once in the shared Tools
menu and cluster (`packages/workbench`).

### The pin in Tools

- **On the icon's corner.** Each icon wears a round pin chip (24 px) on its top-left corner, the count keeping the
  top-right. On a desktop it shows while the icon is hovered or anything in it holds keyboard focus (focus a keyboard
  put there, `:focus-visible`); on a touch screen (a coarse pointer) it always shows. Opening Tools with a mouse puts
  focus on its first icon without showing that icon's pin: an unpinned pin never shows on an icon the pointer is not
  over (Work Tracker 1845; Thomas: "when i open the tools popover, the pin shows up on the top left app until I click
  elsewhere"). A pinned tool's chip always shows, filled in the brand with a white pin; an
  unpinned one is white, ringed, with a slate outline pin.
- **Pressing it** pins or unpins the tool and never opens it; Tools stays as it was. It is its own button after its
  icon in the tab order, named "Pin <tool>" or "Unpin <tool>" (the name less any closing ellipsis), `aria-pressed`
  saying whether it is pinned, and a polite live region says "<tool> pinned" or "<tool> unpinned".
- **The line.** Above the icons, under the band, one line with a pin glyph in the brand: "Pin a tool to keep it one
  press away, bottom right." (12 px, slate), short enough to stay one line in Tools' real width (about 400 px) and a
  phone's drawer. It shows wherever pins are offered.
- **Where pins are offered.** In an editor, whose bottom-right cluster holds the pinned bar. The Explorer's bottom bar
  on liveworkspace.app, with no cluster, draws no pins and no line.
- **liveknowledge is the exception** (Work Tracker 1845; Thomas, 2026-12-15: "don't let me pin or unpin tools in
  liveknowledge, this app is an exception"). Its editor turns pins off (`usePublishPinnedTools({ pinning: false })`):
  its Tools draws no pin and no line, it has no pinned bar (so no Unpin and no Choose Pinned Tools…), and its corner
  keeps the fixed controls it has (Collaborate, a Viewer's page reactions, Zen).

### The pinned bar

- **Where.** One strip in the bottom-right cluster, right of Undo / Redo (where an app draws Undo and Redo; first in
  the cluster otherwise), drawn only while a pinned tool is offered here. The tools sit in the order pinned, one
  joined strip with hairline dividers, as livediagram's Timer, Vote and Poll were.
- **Each button** is the tool's icon, named beside it on a wide desktop (1440 px and up, as every cluster button is,
  and only while Button Labels is on), its icon alone below that and on a phone. Its hover card gives the tool's full
  name and its one line; its accessible name is "Open <tool>". A tool's count shows on the button as it does on the
  icon (beside the name when named, in the corner otherwise). A tool may draw its own button (the Timer's running
  clock, the Vote's dots left, a live dot), keeping the same place and menu.
- **Pressing one** opens the tool exactly as choosing it in Tools does. A tool that opens inside Tools opens Tools at
  that tool, hung from the pressed button rather than from the Tools button; its band's back leads to every tool, and
  the button shows pressed while it is open. Pressing it again closes Tools. Tools stays hung from that place in the
  bar whatever the tool does while open: a tool that redraws its button as its state changes (the Timer's clock as it
  starts, pauses, resets or finishes; a vote or poll starting) keeps Tools pointing at its pinned button, and Tools
  opened from its own button keeps pointing there (Work Tracker 1988). The session tools (Timer, Vote, Poll) and
  the corner's panels (livediagram's Layers and Tidy Up) are such tools: each opens inside Tools, the same width,
  band and place as every other tool, never a smaller popover of its own (Thomas, 2026-12-18: "when opened they should
  feel like tools, consistency"). A tool that opens on its own (Search, Automations, Publish Roadmap) opens as it would
  from Tools, anchored to the pressed button.
- **Unpinning there.** A right-click on a pinned button (or a long press on a touch screen) opens its menu above it:
  **Open <tool>**, **Unpin <tool>**, then **Choose Pinned Tools…**, which opens Tools at its home screen. A long
  press's lifting tap never presses the menu.
- **Many pins fold.** The strip takes at most four buttons on a desktop and three on a phone, the **+N** included;
  a cluster whose phone row holds less asks for fewer (liveplanner: two). The tools pinned by default and still pinned
  always show, whatever the room, as their buttons did before they were tools (the corner never changes for someone who
  has not changed a pin); the room grows to hold them and one more. Past that it shows one fewer pin and folds the rest
  into a **+N** button ("N more pinned tools"), which opens a menu of them (each opening its tool) and Choose Pinned
  Tools…. So a pin that fits shows itself rather than a +1 (livediagram's Workshop keeps Timer, Vote and Poll in view
  on a phone). The cluster never reaches the canvas's middle: on a phone it keeps the one row it shares.
- **Zen.** Zen hides the bar, but for tools that ask to stay (Timer, Vote and Poll, as the Session strip stayed:
  a running session is the one piece of chrome a facilitator still needs there). They stay though Zen hides the footer
  and Tools with it: the bar reads the tools the cluster offers too, not only Tools' list. In Zen the bar keeps a Tools
  of its own with no button, so a pinned session tool still opens inside Tools, hung from its pinned button.
- **Roles.** A pinned tool shows only while Tools would offer it to this person here (a role, a setting such as No
  AI, a mode or a document that does not offer it). A hidden tool stays pinned: it is back where it was when it is
  offered again.

### A running tool shows until it ends

Thomas, 2026-12-18 (Work Tracker 1966): "when timer isnt pinned but I start one, I have no way of seeing how long is
left, same with stopwatch or vote or poll, so when I start one, always show it in the pinned area until it is ended".

- **What.** A tool that runs for the room (livediagram's Timer, Vote and Poll, liveplanner's Timer and Vote; the Timer
  is the stopwatch too) shows in the pinned bar while it runs, pinned or not. A tool says it is running through
  `usePublishRunningTools`; the bar adds each running tool Tools offers here that is not pinned in this mode, after the
  pins and their +N, as a **running entry**.
- **Its face** is the tool's own button, the one it wears pinned: the Timer's live clock and drain (the countdown's
  time left, the stopwatch's time so far), the Vote's dots left or live dot, the Poll's live dot. So the entry reads as
  running at a glance, with nothing added. Only that face ticks; the bar around it does not redraw each second.
- **Everyone sees it.** Running is read from the session's shared state (the tab's timer and vote, the room's poll),
  which reaches every person on the tab, so each of them gets the entry, a Participant and a Viewer included (a Viewer
  gets the tools that run and nothing else, as before). The Poll's entry shows to whoever its results are for (the
  host, and anyone once they have answered, [live-poll.md](../../../../livediagram/docs/specs/012-collaboration/live-poll.md));
  before that the poll's own prompt is on their screen.
- **When it leaves.** When the tool ends: the timer is ended (End), the vote is closed or cleared, the poll is ended
  by its host. A countdown whose time is up keeps its pulsing 0:00 for 10 seconds (`TIME_UP_HOLD_MS`), so the room sees
  time run out, then leaves; a paused timer has not ended and stays. An entry whose tool is open in Tools from it stays
  until Tools closes, so an open tool never hangs from a button that went.
- **Never a pin.** The entry writes nothing to the person's pins: it comes and goes with the session. Its right-click
  or long-press menu offers **Open <tool>**, **Pin <tool>** (which keeps it in the bar for good, where it sits) and
  **Choose Pinned Tools…**. A tool the person pinned is drawn as a pin, in its place, before, during and after it
  runs; it never shows twice.
- **Room.** Running entries never fold into +N. The pins make room for them: the strip's room less one per running
  entry (at least one button), the default pins still never folding.
- **Where the tool is not offered** (livediagram's Draw mode, a liveplanner tab whose strip is absent, Zen for a tool
  that does not ask to stay), there is no entry, as there is no tool.

### Defaults and what stays fixed

- **Tools that were buttons.** livediagram's Session strip (Timer, Vote, Poll) and liveplanner's (Timer, Vote) are
  tools now. Each starts pinned wherever its strip showed (livediagram's Workshop mode and an event-storming board,
  a liveplanner tab whose board takes votes), so nothing disappears.
- **livediagram's Diagram mode** offers Timer, Vote and Poll in Tools too (Work Tracker 1843; Thomas, 2026-12-15:
  "Yes"), not pinned unless the person pins them; pinned, each works there as in Workshop. Diagram's pins are its own,
  apart from Workshop's (Remembered, below). Draw offers none.
- **liveplanner's AI button** is **Edit with AI** in Tools (Work Tracker 1838), not pinned unless the person pins it.
- **livedesign's Model AI**, the Ask AI button after Undo and Redo on a model tab, is **Edit with AI** in Tools (Work
  Tracker 1843; Thomas, 2026-12-15: "Yes"), and starts pinned on a model tab, so its button stays where it was.
- **The corner's buttons are tools** (Work Tracker 1845; Thomas, 2026-12-15: "Essentially other than undo/redo, style
  and zoom pretty much everything else should be a tool that is pinnable, and the default state should be whether we
  show them by default today in the bottom right corner"). Every button of the bottom-right cluster that opens a panel
  or switches a view is a tool in Tools, pinnable and unpinnable, and starts pinned exactly where and when its button
  showed: a button shown only on a condition (Collaborate while the tab has a thread or an action, the Magnifier's
  control while the Magnifier is on, the Trash while it holds a card) is offered, and shows pinned, only on that
  condition. Each keeps its panel, its name, its count and its tour anchor; a panel opens above the pressed button,
  except livediagram's Layers and Tidy Up, which open inside Tools (The pinned bar, above).
  Tools that shared one frame with no dividers keep none between them in the bar (livedesign's Contents, Photo,
  Inspect and Flow); every other neighbour has its hairline. A pinned Trash's button turns into the drop target in
  place while a card is dragged, so there is only ever one. A guided tour that points at a corner tool someone
  unpinned reaches it through Tools instead (livediagram's replay opens Tidy Up from Tools; liveplanner's Card Types
  track rings the Tools button, then the icon). Built
  once: `clusterToolItem` and `usePublishClusterTools` in `packages/workbench` (blueprint FM14).
  - **Every editor:** Collaborate (group Collaborate).
  - **livediagram:** Tidy Up (Diagram mode, an Editor's), Layers (every mode, an Editor's), the Magnifier's control
    (while the Magnifier is on). In Diagram mode Tidy Up and Layers start pinned, so the corner looks as it did; the
    session tools (Timer, Vote, Poll) start pinned in Workshop and on an event-storming board and wait in Tools in
    Diagram.
  - **liveplanner:** Card Types (an Editor's alone: never offered, in Tools or the bar, to a Participant, a Viewer or a
    link visitor; Thomas, 2026-12-15: "I also wanted Card Types to be a tool, but only show it to Editors"), the Trash
    (an Editor's, while it holds a card; pinned by default off a phone, offered in Tools on one, as its button showed
    only off a phone) and Board (a Board tab's settings). A phone no longer folds Card Types and the Trash into More
    card tools: the bar's own +N does that work.
  - **livedesign and livedocuments:** Contents (while not docked), and livedesign's Photo (a photo page in focus),
    Inspect and Flow (a wireframe tab).
  - Their order in the bar, before any tool the person pinned, is the cluster's old order (each tool's `cornerOrder`):
    the session tools, Edit with AI, the Plan and pages tools, Collaborate, Tidy Up, Layers, Board, the Magnifier.
- **Fixed controls stay in the cluster**, never pinned or unpinned: Undo / Redo, Theme & Canvas (Style), and the view
  controls that sit with Zoom (the zoom controls, Zen, livedesign's and livedocuments' page navigator, livedesign's
  camera views in Style's place on a model tab, livehuddle's walk stick and view dial), each a set of controls for
  getting around rather than one tool that opens something. Two status marks stay fixed too, as they show only when
  something needs seeing: liveplanner's Form Problems and the Trash's drop target while a card is dragged. And
  liveknowledge's corner is all fixed (the exception above).

### Remembered

- **In the person's preferences**, per app, under `pinnedTools` ([editor-preferences.md](../011-workbench/editor-preferences.md);
  each product's `user-preferences.md`), so pins follow them across documents and devices. Signed out or in a
  document kept Offline before anyone is known, they stay in this browser (the preferences' own rule).
- **Per mode.** Where an app has modes (livediagram's Diagram, Draw and Workshop), each mode keeps its own pins, and
  switching mode shows that mode's. An app without modes keeps one set (`all`).
- **Overrides.** Each mode's entry holds the tools the person pinned, in order (`on`), and the default tools they
  unpinned (`off`). What shows: the default tools not unpinned and not pinned again, in their own order, then `on`.
  Pinning a default tool again after unpinning it moves it to the end. So a person's pins and unpins override the
  defaults and stay overridden, whatever the defaults later become.
- **Kept small.** At most 24 ids a list and 8 modes, each id at most 64 characters; anything malformed is read as
  nothing pinned.

## History, with Snapshots in it

Owner, 2026-11-17: merge Snapshots into History, so History is one row (now in Organise). **History** opens inside Tools and holds
what used to be three tools:

- **The timeline**, for someone signed in on an item not shared by link: who changed what, and when, as before.
- **Snapshots**, for someone who may take them ([Snapshots](../014-snapshots/snapshots.md) "In History"): **Take
  Snapshot** is no longer a form always on show: a **Snapshot** button heads the timeline and opens the Take a Snapshot
  form beside Tools as a popover (`ResponsivePopover` `placement="side"`; a drawer from the bottom on a phone), and each snapshot sits on it at the time it was taken, pinned (a camera on the brand's
  wash, labelled Snapshot), with Revert and Delete confirmed in place. Someone who may take snapshots but has no
  timeline to read (an Editor through a share link) sees the snapshots on their own; signed out, a line under them says
  Sign In shows who changed what.
- **Version History** (livedocuments): an **Open Version History** button over the timeline (or under the snapshots,
  or under the sign-in prompt). It gives the whole window over to one tab's pages beside its versions, which no
  popover can hold, so pressing it closes Tools. Where History has nothing else for this person (a Participant through
  a share link), the History row opens Version History straight away and closes Tools, as its own row did.

Its line reads "Snapshots, and who changed what." where snapshots are in it, "Who changed what, and when." otherwise.
Signed out or Offline with no snapshots to take, History keeps its gate (Always there, below).

- Escape or a press outside closes Tools and focus goes back to its button.

## Opening a tool inside Tools

Owner, 2026-11-16 (Work Tracker 1182): a tool opens in the Tools popover itself, so people stay in one place and can hop
between tools, never in a modal of its own on top of the editor.

- **The main button stays at the foot** (owner, 2026-11-17). A tool's main action (Record Walkthrough; New Slide and
  Present in Slide Deck) is pinned at the bottom of its view, and only the content above it scrolls. The Connections
  list does the same with Add Connection.
- **Each tool its own height** (Thomas, 2026-12-18: "not all tool panels need to be the same height as the tools
  menu"; was one height, owner 2026-11-17). A tool is as tall as its body needs; a long one stops at the room above the
  button and scrolls inside with its main buttons pinned and always in view. Moving between the list and a tool snaps
  to the new height with no easing.
- **Tools fits the window** (Work Tracker 1531). On a short window (1280 by 720, or less) Tools and every tool in it are
  no taller than the room above the Tools button: the tool's own content scrolls and its foot (Ask AI's question box
  with Send and the microphone, a tool's main button) stays in view, never cut off below the popover's edge.
- **One scrollbar** (Thomas, 2026-12-19, Work Tracker 1976: "double scrollbar"). A long tool scrolls in its own
  scroller only; Tools itself never scrolls past a tool too, whatever the tool holds (a screen reader's hidden words
  included).
- **A tool loads in its empty shape** (owner, 2026-11-17: opening a tool juddered). Most tools open empty, so while a
  tool's code or data loads it draws its explainer's skeleton (the art's frame, the heading, two lines, the steps)
  with its footer and a button's place pinned at the foot (`ToolSkeleton`, `ToolExplainerSkeleton` in
  `@liveworkspace/ui/tool-explainer`). An empty tool then fills in where it stands, nothing moving; the
  Connections list shows its real footer, Add Connection waiting, from the first frame.
- **The drill-in.** Pressing an icon replaces the home screen with that tool's view. Tools' illustrated hero band stays at the top
  of every view (owner, 2026-11-17), with its Help and close pill in the corner, and the band itself is the way back (Work Tracker 1476,
  as Tab Style's header is): its title mark becomes a **back button** (the same 36px tile, a left chevron in it, named
  and tooltipped "Back to Tools"), its title becomes the tool's name and its line the tool's one line from the list
  ("History", "Who changed what, and when."). The art stays Tools' pegboard for every tool, as Tab Style keeps its
  own art on every panel. There is no breadcrumb row under the band. The tool's own header loses its title (the band
  names it) and its close and Help (the popover's pill closes it, and Tools' Help stands for every tool), and its one line too (the band carries the row's line), keeping
  only its actions in a slim row under the band. The band's title is the tool's one heading: the tool's own title
  stays only as the hidden label its region is named by, so a screen reader hears the name once. Everything else is the tool as it was: its form, its list, its
  footer. Back on the list the band reads **Tools** again, its mark and line restored.
- **Back.** The band's back button returns to the list, as does the tool's own Cancel or Done. A tool that holds unsaved work
  (Automations' rule builder) asks first, as its own close did. Escape steps back one level (a confirm or a menu open
  in the tool first, a snapshot's in-place confirm among them), then closes Tools from the list. The close shuts Tools from any level.
- **A level inside a tool** (Work Tracker 1670). A tool that opens one of its own things in place (a meeting in
  Meetings) hands Tools that level (`ToolViewContext.nest`): the band's back button then steps back to the tool's own
  list, named and tooltipped "Back to <tool>" ("Back to Meetings"), and so does Escape; from the tool's list they lead
  to the Tools home as before.
- **Sizes.** Every tool takes Tools' own width, 440px (owner, 2026-11-17; 2026-12-18 a little smaller), so the popover's sides never move. Each tool takes
  the height its body needs (Thomas, 2026-12-18), up to the room above the button; a phone's drawer keeps its 500 px floor. A press outside closes Tools, except for a tool marked to stay open (livediagram's Slide Deck, used alongside the canvas), which only its close button or Escape shuts
  (owner, 2026-11-17), up to the room above the button; past that it scrolls inside under the band.
- **Stepping aside** (Work Tracker 1287). A tool that works on the canvas from a bar of its own (Walkthroughs while
  picking what to hide) marks itself `stepAside`: Tools stays open, its view and state kept, but is drawn out of sight
  (`visibility: hidden`, so it takes no press and no focus) until the tool clears the mark. A `stepAside` tool is also
  kept open, as `keepOpen`'s are.
- **Hugging its body on a phone** (livediagram's Diagram Check). A tool that works beside the canvas marks itself
  `hug`: in a phone's drawer it takes only the height its body needs, not the list's floor, so the drawer leaves as
  much of the canvas in sight as it can. Off a phone every tool already takes its body's height.
- **Motion** (owner, 2026-11-17; Thomas, 2026-12-18). Off a phone the list and a tool are two panels: going into a tool
  the list fades out as the tool fades in, and back the same, with no slide and no change of size between them (a React View
  Transition of type `tools-swap`, `useToolsCrossFade`, styled in the workbench's `tools-swap.css`, its two pictures
  sitting on the panel's foot; reduced motion just swaps). On a phone, going into a tool slides its view in from the right, as a phone opens a menu; going
  back slides the list in from the left (`animate-view-forward` / `-back`, short motion), while the popover's height
  snaps to the new view (`AnimatedHeightBox` `still`; Thomas, 2026-12-18: no animated change of size). Reduced motion keeps only the fade.
- **Skeletons.** A tool that reads its content (History's timeline, the Connections list, Email to Board's address, Subscribe
  to Calendar's feed) shows skeleton rows of its own shape while it loads, never a spinner that changes the height when
  the rows land.
- **Inside a tool.** A dialog a tool opens on top of itself (Automations' Describe a Rule, a Discard Changes confirm,
  Connections from a rule) is still a dialog, drawn over Tools; a press in it, or in a menu a tool opens, never closes
  Tools.
- **Focus.** Opening a tool moves focus to the band's back button (or the control the tool focuses itself, such as a
  confirm's button); stepping back puts focus on that tool's icon. A polite live region says where focus went
  ("History", "Tools"), and the popover's name follows ("Tools, History").
- **On a phone** the drawer keeps the full width and its own height cap (85% of the screen), the tool scrolling inside
  it. A tool is never taller than the room under the band to the drawer's foot (its cap or dragged height, less the
  safe area), whatever the list's height was, so a pinned footer always sits fully on screen (Work Tracker 1931).
- **Waiting.** A tool whose code has not loaded yet shows skeleton rows under the band until it arrives, at about the
  height its view will have.
- **Opens at its final size** (Work Tracker 1959, owner 2026-12-18: "when I open layers or tidy when pinned for the
  first time, they open large and then shrink?? Jarring"). Tools opened straight at a tool (its pinned button, or a
  tool asked open from elsewhere) never shows a skeleton and then snaps to the tool's own height. It opens out of sight
  while the tool's body is still drawing (a skeleton under the band, or an editor-drawn view's slot still empty), at
  most 600 ms, then shows at once at the tool's size, focus on the band's back button; past the wait (a slow network)
  the skeleton shows as before. Every tool whose view loads on demand (livediagram's Layers, Tidy, Timer, Vote, Poll,
  Slide Deck and Draw with AI; liveplanner's Timer, Vote and Edit with AI; livedesign's Edit with AI; Ask AI in every
  app that offers it) has its code fetched once the page is idle while it is offered, and is drawn as a lazy panel
  (`@liveworkspace/ui/lazy-panel`), so with its code in it draws in its first commit and nothing waits. Tools'
  height box measures before its first paint and draws each change in the frame it is measured in, so a body that
  fills in after the view mounts never paints a frame at the old height. Measured on the PR: before, a pinned Layers'
  first open drew the skeleton's 583 px and shrank to 343 px about half a second later; after, 343 px from its first
  frame.
- **A tool drawn by its editor** (Thomas, 2026-12-18). A tool whose body lives with the canvas (livediagram's Layers
  and Tidy Up, the session tools' Timer, Vote and Poll in livediagram and liveplanner) hands Tools an empty view
  (`ToolViewSlot`, `packages/workbench/src/components/chrome/tool-view-portal.tsx`) and the editor draws its body into
  it (`ToolViewPortal`), so the body keeps the editor's state and the view is a tool like any other: its own title,
  hero and close go (the band names it and closes it), the band's back and Escape lead back to the list, and its
  pinned button shows pressed while it is open. Layers and Tidy Up close Tools on a press outside, as their popovers
  did; a running Vote or Poll is kept open (`keepOpen`), so votes are cast and answers read on the canvas with it up.
  Tidy closes Tools once a layout is chosen. Something that opens one of them itself (a vote's results walkthrough
  starting for whoever drives it) asks Tools open at it (`requestToolsView`), hung from its pinned button where it has one.
  However it is opened, a tool takes only the height its body needs (Thomas, 2026-12-18); a long one still stops at
  the room above the button and scrolls.
- **From elsewhere.** Coming back from signing in with a tool asked open (`?calendarFeed=1`, `?emailIntake=1`) opens
  Tools at that tool. Automations always opens its own full-screen dialog, so `?automations=1` opens that dialog on the
  rules, as do the other ways in from outside Tools: a card's Run Rule, an Automation comment's link to its rule, and
  coming back from GitHub.

## Performance

The popover's rows are worked out from state each tool already holds (its door, the rules the host fetched); opening it
fetches nothing. Each tool still loads its code the first time it opens, now into Tools rather than a modal. Opening a
tool renders only that tool: the list unmounts behind it.

## On a phone

Tools and Learn are drawers on a phone: a bottom sheet across the screen's foot over a dim scrim, the hero
band running up under its grab handle. Dragging the handle down, a tap on the scrim or Escape closes it, and focus
goes back to its button, kept inside it while it is open (`PopoverOrSheet`, through the shared `PhoneDrawer` every
tool panel opens as on a phone: [phone-drawers.md](../011-workbench/phone-drawers.md)). A
second press on either button closes what it opened, on every screen.

## Rows from outside the footer

The open item's **History** comes from each editor's `ItemToolsHost`, which holds the item and the reader: it
publishes the row through the Tools door (`usePublishToolsItems`,
`packages/workbench/src/components/chrome/tools-door.ts`; `useItemToolsRows`), and the popover lists it beside the
rows its host hands it. The host also takes the app's Snapshots (`useHistorySnapshotsHost()`), and livedocuments'
footer offers Version History to it (`usePublishItemVersions`), so History holds all three.

Each canvas editor's walkthroughs publish their **Walkthroughs** row the same way, from where the editor mounts them
(`WalkthroughsTools`, `@liveworkspace/walkthrough`), so the footer needs to know nothing about them.

Inside an editor, History is on no item's ⋯ menu: the editor's Explorer panel passes `history={false}`, and Tools has
it for the open item. The Explorer on liveworkspace.app, with no footer, keeps it on its item menus.

**Webhooks is not a tool** (2026-11-20): no row in Tools, no item on any ⋯ menu, no dialog of its own. What is left of
a webhook is a connection, managed on the **Connections** tab inside Automations
([automations.md "Connections"](../018-automations/automations.md#connections)).

### Always there

A tool that would work for this person but for an account or for where the item lives **always shows** in Tools
(owner, 2026-11-16), so everyone can find it, its icon looking as any other's (Thomas, 2026-12-09: no badges on the
icon). What it needs, in order: **Sign In** (it needs an account), then **Sync Plan** (the app's own noun: Sync Canvas,
Sync Document, Sync Design, Sync Space; it needs the item saved to the server). Signed out on an item kept Offline, it
needs both. A press opens
that tool's gate in its place, in Automations' shape, on the first thing it needs: Sign In leaves for the sign-in page
and comes back with the tool open; Sync syncs in place and goes on to the tool. Where neither would help (a share-link holder for a tool only an
owner has, a Viewer for an Editor's tool, an embed) the row stays out. In liveplanner: Automations, Subscribe to Calendar and Email to Board; everywhere: History (Sign In,
then Sync), and in the four canvas apps Walkthroughs (owner, 2026-11-17), when it has none to play: it needs what the
item rows need and opens their gate through the Tools door (`usePublishToolGate` / `useToolGate`, blueprint FM10), and once
synced Tools opens at its own row. livesites's Publish pill asks through the same gate while the site is Offline (its
real pill takes over once synced).

Every gate is one of the two shared screens, Sync and Sign In
([sync-and-sign-in-screens.md](../011-workbench/sync-and-sign-in-screens.md); Thomas, 2026-12-18: one Sync screen and
one Sign In screen everywhere, split advert). Inside Tools it is drawn in its stacked form, the brand panel a rounded
card inset from the tool's edges, with no close of its own (Tools' band has it).

Signed out, or on an item kept Offline, **History** still shows in Tools (owner, 2026-11-16), so
everyone can find it, needing **Sign In** and **Sync <Item>** as it does. A press
opens the shared Sign In screen (or Sync screen) naming History, with what signing in gives, **Sign In or Create
Account** (to the app's sign-in page, coming back here) and **Not Now**. Signed in, it behaves as above: History for
an item not shared by link.

There is no Connect group: connections are inside Automations, in **Automate**.

liveplanner adds two of its own (owner, 2026-11-16), moved out of the tab menu so the tools that work on the whole plan
live in one place: **Email to Board** in Automate, under Automations (mail in becomes cards with nobody filing them) and **Subscribe to
Calendar** in Collaborate (the plan's dates in everyone's own calendar). Each shows under the same rule it had in the tab
menu and opens the same dialog.

## Explainers

Where a tool screen has little to show yet (nothing set up, nothing recorded), it opens on an **explainer** (owner,
2026-11-17) rather than a line of text: the tool's own illustration (a 280 by 120 drawing in the brand and slate ramps,
on a faint dot grid in a soft brand-tinted card, its moving part bobbing gently and still under reduced motion), a
title, one line on why you would use it, and two or three numbered steps, then the screen's own action. It is roomy
(owner, 2026-11-17, "use the space better"): the drawing drawn at 140 px tall with 28 px over it, the title at 16 px
with 24 px under the line, 16 px between the card, the steps and the action, the steps 10 px apart on 24 px numbers.
It is one shared
component (`ToolExplainer` and `tool-explainer-art` in `@liveworkspace/ui`), so every sparse screen reads alike:

| Tool                  | Title                                                   | When          |
| --------------------- | ------------------------------------------------------- | ------------- |
| Email to Board        | Mail In, Cards Out                                      | Not turned on |
| Connections           | No connections yet                                      | None added    |
| Subscribe to Calendar | This Plan in Your Calendar / Your Work in Your Calendar | No link made  |
| Walkthroughs          | No walkthroughs yet                                     | None recorded |
| Slide Deck            | Build Your Deck                                         | No slides     |

A tool screen that loads in steps never shrinks and grows back: after a tool opens, Tools only grows, and any shrink
waits until nothing in it is loading (no `aria-busy`, as every skeleton carries) and it has held still for 120 ms (at
most 2.5 s), then snaps there once.

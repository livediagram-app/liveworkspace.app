# Toolbar layout

Status: shipped

## What

The editor's one panel layout, on every device (see "One layout" for the retired Floating
layout). The Palette is a single horizontal strip pinned to the top centre of the canvas, the way
Excalidraw's tool bar works. In Diagram and Workshop the strip is the **category bar**
(below): the mode's categories, each opening a flyout of its tiles. Draw shows its dock instead:

```
 ◆ ⬡|✎   ┌──────────────────────────────────────────────────────────────────────┐
 │        │ [↖ ▾] │ Shapes Text Draw│ Diagrams Containers │ Icons … │ [🔍] │            Diagram, Workshop
 ▼        └──────────────────────────────────────────────────────────────────────┘
 Explorer            (Undo/Redo, Layers, zoom: the bottom-right cluster)
```

- **Top left, before the strip: the menu button and the editor mode switch**
  ([The mode switch](editor-modes.md#the-mode-switch)), in one card (no tab name since 2026-11-17). The switch shows the
  mode's icon and name; on a phone, its icon alone. On a phone that card sits at the far left of the strip's row, the strip beside it (below). In a workspace
  workbench frame, which has no Explorer button, the card holds **Back** instead
  ([Workbench embeds](../013-workspace/workbench-embeds.md#what-renders)).
- **Left: the selection mode.** The canvas-tool picker (Select / Hand /
  Eraser / Format / Laser / Spotlight / Isometric / Zen (Avatar only while in it), [Tile grids for the palette dropdowns](../004-interface-design/dropdown-tile-grid.md))
  as a compact icon trigger, opening the banded tile grid. No divider follows it: the category bar starts
  right after, and the Library and Search at the end need none either, since their tint sets them apart.
  On a phone it leaves the strip for the Apps drawer, as the **Selection mode** section under Editor mode, listing
  only the modes the person can enter now (Work Tracker 1989; liveworkspace phone-apps-drawer.md "The app's section").
- **Then, in Diagram and Workshop, the category bar** ("The category bar").
- **Far right: Search** (a magnifier), in every mode's strip but an event-storming board's (see
  "Search: every element type"). Draw mode shows its dock instead of the strip, so it has none.

## The category bar

Diagram and Workshop show their **categories** on the strip rather than one category's tiles, the way
the Icons category always showed its groups: the strip is a short row of named places, and each holds its tiles in
a flyout. Finding a tile is one look along the bar, not a trip through a picker, and the strip never changes width
under the pointer as a category is switched.

### What is on it

- **One button per category**, its glyph and its name (13 px, medium), in the mode's layout order
  ([Editor modes](editor-modes.md#the-palette-per-mode)), a hairline divider between the bands (Common, Structure,
  Decorate, Dynamic, Collaborate). No hover card: resting on a button opens its flyout, which names it.
- **Names say what is inside** (Work Tracker 1641; [Names that say what is inside](../010-palette/palette-top-level-categories.md#names-that-say-what-is-inside)),
  as few words as that takes, and none appears twice on screen, among the categories or beside the mode switch: a layout's
  longer name gives way on the bar (`barLabel`): My shapes reads **Library**.
- **No Popular.** With every category one press away, a pick from across them adds nothing. The layouts keep their
  Popular entry; the bar leaves it out (`barCategoriesFor`).
- **Text and Draw are two categories**, each its own button, where both are offered (Diagram, Workshop). One button
  would hold more words and comments than strokes, so its name would not say what was inside. Text holds the
  words and the notes about the canvas; Draw holds only what is made by a stroke or a drag: the pens and Polygon (the
  Arrow and the Line are Shapes' Basic since Work Tracker 1977). It was named Pen for a while (Work Tracker 1641) to keep it apart from Draw mode, and is Draw again
  (Work Tracker 1921, owner 2026-12-18: "there's a category called pen, it really should be called draw"): the bar
  shows only in Diagram and Workshop, so the category's name never sits beside Draw mode's in the mode switch's chip,
  and every line that names both says which, "the Draw category" or "Draw mode" ([Editor modes](editor-modes.md)).
  Its id (`draw`), its telemetry and its keys never changed; "pen" still finds its tiles in Search.
- **Diagram spreads Build over Diagrams and Containers** (owner, 2026-11-19; a **Diagrams** category held the builders
  until then, and the two were named **Concepts** and **Layout** until Work Tracker 1641): **Diagrams** opens with a
  **Structures** group, the diagrams that grow as you type (Mind node, Org
  chart, Flowchart, Sequence), before the concept graphics in three groups (Layers, Process, Relationships); **Containers** holds what arranges and labels them:
  **Grouping** (Lane, Frame, Stack, Boundary, Table), **Parts** (Diagram key, Card, Badge, Step number, then
  **Infrastructure**, a tile whose popover offers the C4 tiles and Entity) and **Pictures**. Fifteen tiles under one name mixed what you
  build with what you build it in. Workshop offers the same **Containers**: a board is laid out in frames and
  lanes as a diagram is.
- **Facilitate** (Workshop): every Collaborate category gathered into one, browsed as Icons is (the two-pane browse,
  below), searchable across all of them: **Polls & Votes** first (dot votes, polls, quizzes, estimates, a temperature
  check, an idea box and a Q&A board: putting a question to the room is the main act), then Tools, Record, React,
  Selection Mode and Navigate (Work Tracker 1987, owner 2026-12-19: "Merge Ask into Session and make it a category but
  name it better, Session also needs to be renamed to be better"; decided "Session becomes Facilitate, and Ask becomes
  Polls & Votes, a group inside it"). Until then Ask had its own button beside a Session category. Their ids
  (`collab-ask`, and the bar's `facilitate`, `session` until then) and their telemetry types (`BehaviourGroup`,
  `BehaviourSearch`) are unchanged in meaning; nothing about them is stored, so no saved state reads the old names.
- **The bars:**

  | Mode     | Bar                                                         |
  | -------- | ----------------------------------------------------------- |
  | Diagram  | Shapes, Text, Draw · Diagrams, Containers · Icons           |
  | Workshop | Shapes, Text, Draw · Containers · Facilitate · Icons · Data |

  Media is not a category of its own in either mode: its Image and Avatar close Containers, side by side as one **Pictures** group
  after its Containers and Parts (owner, 2026-11-16; one group since 2026-11-19). The Library is not on the bar either: it is the icon button
  beside Search ([Libraries](../../../../liveworkspace/docs/specs/006-media/libraries.md)).

- **Names fit or go.** The bar shows its names while the strip, named, fits the room the centred strip may take
  (the editor's width less the top-left menu card, measured, on both sides); otherwise the glyphs alone
  (`useBarLabels`). Measured, not estimated: the menu card is wider with the named mode switch, and an
  estimate let a long bar run under it. **Too wide even bare**, as on a tablet (768px) where Diagram's glyphs
  need about 425px of the 382px centring leaves, the bar folds ("The strip's room"); it centres again once there is room. A phone always shows the names (owner, 2026-11-09: "on mobile, show the labels on the palette categories, its okay, we can scroll"), and the bar swipes
  sideways while the selection mode and Search stay put (the tile rail's rule, "On a phone"). A swiping rail (the bar,
  the tile rail) fades the edge with more beyond it over 20px (`scroll-edge-fade`, a scroll-driven
  mask where the browser has them), so a glyph cut by the edge reads as more to swipe to, not a stray sliver of an
  icon; an edge with nothing beyond it stays sharp. The row scrolls natively, by a swipe (or a trackpad), with no scroll
  buttons over its edges (owner, 2026-11-16: "go back to how it used to let the user scroll as normal").
- **The strip's room.** The strip has the gap between the top-left menu box and the top-right corner card, 16px clear of
  each. As the gap runs short, things give way in one order, and come back in the reverse order as it grows:
  1. the corner card drops its names;
  2. the bar drops its names;
  3. the categories fold, from the last, behind **More** (a ⋯ button at the bar's end, drawn as a category's);
  4. the menu box's mode switch drops to its icon;
  5. the Quick Pick tools fold, from the last, into the same More (Work Tracker 2181);
  6. the menu box drops its wordmark, leaving the logo's mark.

  The selection mode, More and Search never fold, so Search can always be reached. Nothing of the strip ever stands
  under the corner card or past the editor's edge: a strip wider than the gap beside the whole menu box ends at the
  gap's right and takes its room from the menu box, which steps down for it ("The tab's name"). Steps 3 and 5 are
  measured once, from the whole strip drawn bare (`useBarFolds`): where each tool and each button ends is kept, and how
  many show follows from the room alone, so folding never changes what it was measured from and never flickers.

- **More's list** opens on a press, a resting mouse or Down Arrow. The folded Quick Pick tools come first, each with
  its glyph, its name and its key; then, under a rule, the folded categories, each opening its flyout under More. A tool
  chosen there does what its tile does. Every key keeps working while its tool is folded. The arrow keys walk the tools
  still on the strip, then the shown categories, then More.
- **The tool in use is never hidden.** A Quick Pick tool that is armed but would fold shows in place of the last one
  that stays. With no tool left on the strip (a large toolbar scale in the narrowest pane), More is lit instead.
- **The open category** is pressed (the brand tint) with a short brand bar under it.

### Quick Pick

**Quick Pick** (Work Tracker 1923; owner, 2026-12-18: "add like a quick pick section to the left of the first category
in the palette after the selection mode ... show up to 5 of the elements that I've most recently used there", design
picked 2026-12-18: "Option 3", Keyed Tiles) sits on the bar straight after the selection mode and before the first
category, in Diagram and Workshop (the modes with a bar), never on an event-storming board or for a Participant.

- **Five fixed slots**, the strip tile's own look (36px square; the glyph in the tab theme's tint, its hover, armed and
  focus states), each with its **key in the corner** (R, O, D, A, 6), tucked against the glyph's lower right inside the
  tile so it reads as part of it. On a phone each pick is 32px wide (the top row's card grows its other items to 44px;
  the picks keep 32px, 44px tall to tap), so the selection mode and all five fit at rest, as the design draws them.
  The keys are not drawn on a touch screen ([Touch targets](../004-interface-design/touch-targets.md) "Keyboard
  hints": a letter there teaches a key with no keyboard to press it), as for every strip tile. Only a mode that offers fewer
  than five tiles shows fewer slots, so the bar never changes width as the picks change.
- **One soft tray** (Work Tracker 2072, Thomas, 2026-12-30: "because they've got a white background, like the
  categories, it kind of blends all into one ... a slightly different background. Match the theme, but not as dark as
  the selection mode"): the picks sit on a rounded tray, a faint wash of the brand ramp with a hairline edge of the
  same ramp, so they read as one group apart from the categories. A themed tab retargets that ramp, so the tray wears
  the theme in light and dark. Its wash is lighter than the Selection Mode button beside it and than an armed tile, so
  it never looks pressed; the edge is what draws the group. The tray replaces the hairline divider that parted the
  picks from the categories. It wraps however many picks there are, and with none there is no tray. A hovered pick takes
  a stronger wash of the ramp (the strip's grey hover disappears on a tint), an armed one the strip's pressed look, both
  in the tray's own corner radius. A pick's key is a step darker than on the plain strip in light, to read at 4.5:1 on
  the tray and on an armed pick.
- **What it holds**: the elements this person used last in this mode, newest first, then the mode's **starters** in
  their order to fill the five, never one twice. Diagram's starters are Square, Circle, Diamond, Arrow and Shape Pen;
  Workshop has no Shape Pen, so Sticky Note takes its slot. A starter the mode's palette does not offer is skipped.
- **Using an element** counts when it lands on the canvas: placed after a press (from any category, a gallery,
  Search, Quick Pick itself or its key) or dragged onto the canvas from the strip or a flyout. It then goes first;
  when all five are recent, the one used longest ago drops off; one already there just moves to the front, and
  nothing else drops. A press put down again (Escape, the tile pressed twice) or a drag let go off the canvas counts
  for nothing, and so does an element that arrives another way while a tile is in hand (a collaborator's, one an
  undo brings back, another tab's). Only the mode's palette tiles count (its categories' tiles, the Library's and the Icons catalogues'
  marks aside): Quick Pick holds what this mode's palette offers.
- **Per mode and per person, in this browser** (`palette:quick-pick:diagram`, `palette:quick-pick:workshop`, read and
  written inside try/catch: a refused or cleared storage only means it shows the starters), so it survives a reload
  and a new diagram, and never lives in the document. Another tab of this browser shows a change at once (the
  `storage` event); it is not synced to an account, as nothing else in it is.
- **Remove From Quick Pick** (Work Tracker 1986, owner 2026-12-19: "right clicking on a quick pick item should remove
  it from my history so I don't see it in the quick pick unless I use it again"): right-clicking a pick, a long press
  on it on a touch screen, or Shift+F10 or the Menu key on a focused pick opens a small menu at it, named for the
  pick, with one row, **Remove From Quick Pick**. Choosing it drops the element from this mode's history at once and
  keeps it out of the slots, a starter included, until it is used again; the slot fades in the next recent or
  starter as any change does, and the bar keeps its five slots, filling from the rest of the mode's palette in its
  order once the recents and starters run out. Using the element again (any of the ways above) brings it back,
  first, as usual. The removed ones are kept beside the recents (`palette:quick-pick:<mode>:removed`, the same
  try/catch), per mode. A right-click anywhere else on the strip still opens nothing. Counted as `UI` `Removed`
  `QuickPick`.
- **A change fades in place**: each slot whose occupant changes fades the new one in over 150ms (`animate-fade-in`, micro), and
  nothing slides, so no pick is ever somewhere new under the pointer; with reduced motion the new order is simply
  there. The pick updates as the element lands, so the pointer is on the canvas, not the strip.
- **Each pick is its tile**: a press arms it, a drag carries it onto the canvas, its hover card names it with its key
  and what it does, it is pressed while armed, and its screen reader name is the tile's, exactly as in its own
  category. The arrow keys walk the picks, Right from the last one moving on to the first category.
- **Fit**: five picks take about 195px. The bar keeps its own rule (names fit or go, measured with the picks in): at
  1440px and wider Diagram's categories keep their names; at 1280px and narrower they show their glyphs alone, and
  where even the glyphs do not fit the categories fold, then the picks themselves, from the last ("The strip's room"). On a phone the picks lead the swiping bar, at the strip tile's phone width; the
  categories are one swipe on.

### Opening a flyout

- **A mouse resting on a button for 120 ms opens it**; sweeping across the bar on the way to the canvas opens
  nothing. While one is open, pointing at another category moves the flyout there at once, sliding to the new
  button over 200 ms (the `short` motion token), as a menu bar does.
- **One popover at a time.** A category opening, by that same resting intent, a press or the keyboard, closes the
  strip's other popovers (Search, the Library and the Selection Mode menu, where the strip has them), as moving
  between categories swaps one flyout for the next; so does a bar button taking the focus. A pointer only passing
  over the bar closes nothing, so a query half typed into Search survives the trip to the canvas.
- **Leaving both the bar and the flyout closes it after 300 ms**, so a diagonal path from a button into the flyout,
  across the gap or a corner of the canvas, keeps it. It stays open while a tile is being dragged out of it
  (closing would unmount the tile mid-drag; it closes on the drop), faded to 30% and letting a drop over it land on
  the canvas it covers (`data-drop-through`, read by the canvas's drop guard; not `pointer-events: none`, which on a
  drag's own source stalls the drag), and while its search field holds a query.
- **A click or a tap opens it too, and pins it.** A category opened by a press (a click, a tap, the keyboard) is a
  deliberate open: moving the pointer away doesn't close it; an outside press, Escape or using a tile does, and
  pointing at another category still moves it there, pinned as it was. A click on a category the hover already opened
  pins it; a second tap (a touch or a pen, as on a phone) or a second press from the keyboard closes it, while a second
  mouse click keeps it, since the hover opened it.
- **The keyboard:** Left and Right walk the bar (wrapping), and an open flyout follows the focus. Down, Enter or
  Space opens a category with its first tile focused. In a flyout the arrows walk the tiles by position across its
  groups, Home and End jump to the ends, Escape closes it and hands the focus back to its button.
  A category with a search (Shapes, Icons) opens with the focus in it, so typing filters straight away: Down from the
  search goes to the first entry, the arrows walk the entries, and Up from the top row goes back to the search. The
  search is the shared 32px field with its search mark (SearchInput `row`), level with the panels' other controls.
- **One menu at a time:** a flyout is a strip menu ("One menu at a time"); opening Search or the selection mode
  closes it. Using a tile closes it, so the canvas is clear.
- **Above the canvas chrome:** while a flyout (or More, or Search) is open the strip rises to the popover layer
  (`--z-popover`), so what hangs from it sits over an element's toolbar, the style panel and the start panels.

### The flyout

The flyout, its side panel and their keyboard are every editor's one copy, in `@liveworkspace/workbench`
(`CategoryBarFlyout`, `CategoryFlyout`, `CategoryFlyoutSide`, `category-flyout-keys`; Work Tracker 1261): this editor
keeps only its tiles, how its categories are arranged (the optional BPMN group among them) and its openers' bodies, bound once in `components/palette/category-flyout-kit.tsx`.

Hung centred under its button (spanning the screen between the gutters on a phone), capped to the window and
scrolling when long:

- **A header:** the category's glyph on a soft brand plate, its name, a sentence on what it is for, and its tile count
  as a `CountBadge` ([Counts are badges](../004-interface-design/counts.md)). The sentence wraps in full at every
  width, never cut off with an ellipsis (Work Tracker 1798: Shapes read "BPMN and mo..." on a desktop with room to
  spare); each is kept short enough to sit on two lines in the narrowest flyout.
- **Its tiles in named groups**, each a small heading with a hairline, the groups where the category's fixed
  dividers fall ("The strip's order and dividers"), named by the tile that starts each (`Pens`, `Outlines`, `Connectors`; `Structures`, `Grouping`, `Parts`; `Charts`, `Meters`; `Desktop`,
  `Mobile`; `Pictures`, `Embeds`, `People`; ...). A category shows its groups only when every one is named, else one
  block, so a layout whose dividers fall elsewhere never shows half its groups headed and half bare.
- **Shapes is a gallery** (Work Trackers 1918, 1956): its flyout is the Shapes category's own browse at the Icons
  gallery's width (37.5rem), its sides (Basic, Flowchart, BPMN, UML, Entities, Architecture, Wireframe, Other) down a left rail with glyph, name and count, the
  open side's shapes beside it, its search above and a footer naming the pointed-at shape
  ([Canvas and palette](../008-canvas/canvas-and-palette.md), "Shapes category"). It replaced the optional groups the
  flyout once had (Shapes' Flowchart and More Shapes, and Diagram's BPMN, each a header row closed until opened, from
  2026-11-18), and then the switch of sides across its top (PR 2837): each is a side on the rail now, which remembers
  the last one used.
- **Diagrams is a gallery of previews** (Work Tracker 1922): its flyout is the two panes at 45rem, Structures,
  Layers, Process and Relationships down the rail, the open group's diagrams as cards two across, each a picture of
  exactly what it places drawn by the builder that places it, in the tab's look
  ([Top-level categories](../010-palette/palette-top-level-categories.md), "Diagrams is a gallery of previews").
- **Pictures or cards**, by the palette's own rule ([Rows, not tiles](../010-palette/palette-top-level-categories.md#rows-not-tiles-for-most-categories)):
  Popular as a grid of 72 px picture tiles with their names under them (Shapes, a gallery, lays out its own); every
  other category as cards,
  the glyph on a plate beside the name and its one-line blurb, two to a row (one, in a narrower flyout, for a
  category of three tiles or fewer, such as Media). A shortcut shows as a key cap beside the name.
- **A footer** saying what the pointed-at tile does and its key, without the hover card's wait; before anything is
  pointed at, what a press does next in the armed banner's own words: "Click one, then click to drop or drag to
  draw it. Or drag it straight onto the canvas." ("Tap one, then tap …" on a touch screen). A press arms the tile
  rather than adding it, and the banner then says "Click to drop or drag to draw Square"; the hint and the banner say
  the same thing (Work Tracker 1798). A tile is named as it reads ("Square", not "Add Square"; the Shapes gallery's tiles are the Palette panel's own, named "Add Square", with the name they show inside it), and a tile that places is described for a screen reader by what a press does, in the same words: "Click, then click to drop or drag to draw." ("Tap, then tap ..." on a touch screen; an editor whose press adds at once, livedesign's 3D bar, says so). A tile's blurb or description that names a click says it the touch screen's way there too ("Double-click to
  look underneath" reads "Double-tap to look underneath"; `PointerWords`), each wording shown for its own pointer. It is **one
  fixed height** whatever it says, room for the name and two lines of description (`FLYOUT_FOOTER_HEIGHT`, 69 px),
  a longer description clamped to two lines: a footer that grew and shrank with each tile moved the flyout's edge
  under the pointer as it travelled. A card gallery whose every card already shows its own line (livesites's section galleries,
  PreviewGalleryTab's `footerLines: 1`) has a footer one line shorter, the name and one line
  (`FLYOUT_FOOTER_ONE_LINE_HEIGHT`, 53 px), so its hint at rest has no empty band over it (Thomas, 2026-12-30,
  livesites decision 5A); every other footer keeps the three-line height.
- Every tile places, arms, drags onto the canvas (with the canvas ghost), shows its armed and refused states and
  draws in the tab theme's tint and finish, as the strip's own tile does (`useTileGlyph`, shared with `IconButton`).
- **Widths:** 26rem for a picture grid, 36rem for two columns of cards, 19rem for one, 37.5rem for a catalogue's
  two-pane browse.

### A tile's side panel

A tile with presets (Card, Badge: [Card presets](../009-elements/card.md)) or an opener opens a **side panel**: a
second popover beside the flyout, lined up with the tile, so the flyout stays open behind it as a submenu's parent
does. It opens on the side of the tile's own column (a right-column tile to the flyout's right, a left-column one
to its left; a tile across a one-column flyout to whichever side has room, the right first), against the tile itself over the other column where the window has no room, and rises so its foot
stays no lower than the flyout's (and inside the window), measured at its full height, not the smaller box of its
opening animation. Resting on the tile for 150 ms opens it, a press opens it at once, a second press closes it (closing the flyout closes it too, so the first press after the flyout opens again opens it, QA 2026-11-29), and
resting on another tile closes it. On a phone it lies over the flyout. Its header names the tile and says what can
change after a preset is placed; its presets are one column of cards, placing and dragging as any tile.

The keyboard reaches it as it reaches a submenu: **ArrowRight** on the tile opens its panel at once (or enters the
one a rest already opened) and focuses its first card, Up and Down walk the cards, and **ArrowLeft** on a card or
**Escape** anywhere in the panel closes it and hands the focus back to the tile, the flyout staying open. ArrowRight
on any other tile still steps to the next one.

### Icons, Technology and Facilitate: two panes

A catalogue's flyout browses as **two panes** ([Browsing the palette by category](../010-palette/palette-category-browse.md)):
the groups down a 188 px rail on the left, each its glyph, name and count badge, the open one raised with a brand
edge; the open group's entries on the right under a sticky heading with its count badge; one search across the
top that cuts across every group ("Results for “…”"). Nothing to drill into or back out of. The panes keep one
height, so switching group never moves the flyout. Each reopens on the group it was left on, for the page load
(`BrowseMemory`); a query is not kept.

**Icons holds every mark** (owner, 2026-11-15 for the stickers; Work Tracker 1910, 2026-12-18 for Tech and Brands): one category, a side picker (Icons, Tech, Brands, Stickers) across the top of the category, above its search and groups, the full width of the panel, the start panel's mode switch control (the shared `SwitchMenuChip`; Work Tracker 1980), picking which catalogue the panes browse (remembered in this browser), the search the full width on its own row below it, and one search over all four whose results come in four labelled groups, Icons, Tech, Brands, Stickers ([Canvas and palette](../008-canvas/canvas-and-palette.md) "Icons category"). Every mode and page kind offers all four sides; there is no Tech, Technology or Brands category.

## Search: every element type

A strip shows one category at a time, so finding an element means knowing which category holds it.
**Search** finds it by name instead, across every category, and across the other modes too.

- **Where:** the last control on the strip, with no divider before it or the Library (their tint sets them apart from the other controls), and a hover card ("Search Elements"). On a phone it
  stays put at the end of the strip.
- **Not on an event-storming board:** the notation is the palette there, as the board hides the
  pickers. Draw mode has no strip, so no Search.
- **Opening it clears the way**: a tile armed to place is let go (its "Click to drop" banner goes), and the
  session timer's pill stands aside while the panel is open, since both sit where the panel hangs.
- **The popover** hangs from the button's right edge like More's, 26rem wide (spanning the
  screen between the gutters on a phone), and is capped to the window, scrolling when long. It is a
  strip menu: opening it closes any other (More, the pickers), and a press outside or Escape closes
  it; Escape hands the focus back to the button that opened it (a press leaves focus where it landed), where it
  had fallen to the page. **S** opens it too, wherever the strip is shown (an editor, not an
  event-storming board, the chrome not hidden); everywhere else S keeps its old meaning, the legacy
  alias of Select. The field's clear button (×, once there is text) clears the query and returns to
  the tab's own types. Opening it focuses its search field at every width, so what is typed straight after goes into the query, never to the canvas's shortcuts (at 450 px typing "pie" once switched the tool to Hand, Work Tracker 1224); only on a touch screen (a coarse primary pointer: phones and tablets) does it wait for a tap, since focusing there raises the on-screen keyboard over it.
- **What it searches:** the element **tiles** (`PALETTE_TILES`) of every mode's palette layout,
  each once however many categories hold it, and the tiles on no strip (`SEARCH_ONLY_TILE_IDS` in
  `palette-layouts.ts`: the Code block, the six embeds, the Devices and the page blocks Hero, Header, Banner,
  Stat row and Process), listed as this mode's in every mode, after its own, since Search is the strip's one way
  to them (the search panel's Add to canvas finds them too). **Icons, Stickers and Technology** are searched too,
  entry by entry, as their categories' own tiles (`palette-dynamic-tiles`, `palette-catalogue-search`):
  each catalogue at most **15** best matches (five rows; its category has the rest, with its browse),
  merged with the element tiles of the same section by how well the name matches (exact, prefix, substring, then keyword only; element tiles first among equals), so "chart" leads with the charts, not the flowchart shapes that only carry the word. A catalogue is this mode's when the mode's
  palette offers its category (Icons in Diagram and Workshop, Stickers in Workshop, Technology in Diagram)
  and another mode's otherwise. Before anything is typed, the entries already on the tab list with
  the element types (an icon or a technology mark is an icon shape carrying its id, a sticker a shape
  carrying its sticker id). The catalogues load as a chunk of their own; the popover asks for it on
  opening and fills in when it lands. My shapes stays in its own category: it is the person's
  libraries, not a catalogue of the product.
  **Draw mode's markers** join them: Draw has no palette layout (its pens are the dock's), so its
  Marker 1, 2 and 3 are built as tiles when the popover opens, from this browser's pens, each in
  its colour and width (`palette-marker-tiles`). They are always another mode's, since the strip is
  never shown in Draw. Picking one picks the pen up as the dock does, held until another tool,
  Escape or a mode switch ([Draw mode](../023-draw-mode/draw-mode.md#pens)). The tile only picks
  the pen up: its colour and width are changed in Draw mode, in the dock, never from the tile (picking it
  closes Search, so a tile held to open a flyout was never there to press again). The dock's other
  tools are the palette's own already (Text, the shapes, the eraser), all but the Path tool, which
  the search does not offer. A
  tile matches on its name, label, blurb, description and the same synonym line the global Search
  panel uses ("database" finds the cylinder, [Canvas and palette](../008-canvas/canvas-and-palette.md#search-panel)),
  ranked exact name, then name prefix, then name substring, then keyword only; ties keep palette
  order. The image-upload tiles are left out where the editor has none, as everywhere else.
- **Two sections:**
  - **This mode's elements** first, as the palette's tile grid, drawn from every tile the current
    mode's layout offers.
  - **Other modes**, below, as an accordion titled **"Elements From Other Modes"**, with a
    count: the matching tiles no category of this mode offers, from the other modes' layouts and
    the event-storming notation. **Closed by default** each time the popover opens: modes are
    tailored on purpose, so the rest is one deliberate click away, never hidden. Opened, it stays
    open while typing. It is absent when nothing outside the mode matches.
- **Before anything is typed** it lists only the element types **already on the tab**, under a
  small "On This Tab" label, each once, in layout order (other modes' ones in their accordions, as
  ever): the popover stays short, and the tools a tab is actually built from are one click away.
  Listing the whole mode made a popover taller than the window. A tile and an element meet on a
  **signature**: the element type plus the creation-time choice the element records (a shape's
  kind and its session tool, reaction, selection mode, estimate scale or plan view; a sticky's
  workshop kind; a pen; an embed's provider; a line's missing ends). Where the element does not
  record the choice (a board's preset, a card's type) the first tile in layout order stands for
  them all. Tiles that place no one element type (the icon, sticker and tech catalogue tiles, the
  shape pen, a board's header widget, the hero and avatar composites) never list here. An empty
  tab shows the shared empty state "No elements on this tab yet" ("Type to find any element."); one holding only
  other modes' types, "No Diagram elements on this tab yet" (the mode's name).
- **Nothing matches:** the mode's section shows the shared empty state
  ([Empty states](../004-interface-design/empty-states.md)), pointing at the accordion when that has matches ("No
  Diagram elements match “pie chart”", "Other modes have 3 below."); with neither, "No elements match “<words>”" with
  **Clear Search**.
- **Its heading** is "Search Elements", as More's is the category's name; the field reads "Search
  elements". The accordion's line under its title: "Elements other modes offer. Any of them works
  here too."
- **Using a tile** from this mode's section or Elements From Other Modes runs the tile's own handler (the same `PaletteTile`, so
  drag-to-place, the pressed state and tinting are the palette's), and closes the popover so the
  canvas is clear. **Enter** in the field uses the first result of this mode's section (Elements
  From Other Modes' first, when that section is empty and the accordion is open); never an
  unavailable tile.
- **Nothing is stored:** the query and the accordions reset each time it opens.
- **Telemetry:** `UI`/`Opened`/`ToolbarSearch` when it opens and `UI`/`Opened`/`ToolbarSearchOtherModes`
  and `UI`/`Opened`/`ToolbarSearchUnavailable` when each accordion opens. Placing an element reports as any palette add does.
- **Cost:** the candidate tiles are a few hundred static entries; the match is a linear filter and
  sort over them per keystroke, only while the popover is open, and the popover mounts only while
  open. The on-tab list is one pass over the tab's elements into a set of signatures, then one
  lookup per tile. The catalogues add a linear rank over their entries (123 icons, 225 stickers and
  70 technology marks today): measured at 0.4 ms for a query matching most of them, the element
  tiles 0.2 ms; tests hold both under a frame.

## More: the rest of the category

More belonged to Plan's strip, which went to liveplanner with Plan mode: the category bar has no More, since every
category's whole body is its flyout. The rest of this section is kept as the record of how it worked.

A strip has room for about a dozen tiles. Shapes fits; Icons (~180),
Stickers and Technology do not. More opens the current
category's full Palette body in a popover hanging from the More button's own
right edge: search, collapsed groups, everything. The popover is
wide (26rem) rather than tall, so a body rarely has to scroll. Picking a tile
from it closes it, so the canvas is clear to draw on; switching category
closes it too, since it was showing the old one. Opening it focuses the body's
search field, when the category has one, so typing filters straight away (a category that loads
its catalogue a moment later focuses the field as soon as it appears); it does so at every width,
and waits for a tap only on a touch screen (a coarse primary pointer), where focusing would raise the
on-screen keyboard over the popover.

More appears when the category has more than twelve tiles, and always for
Icons, Technology, Behaviour and My shapes, whose bodies carry
more than tiles (search, group browsing, the person's libraries; My shapes has no strip tiles
of its own, so More is its only way in). It sits outside the
animated tile rail, so it rides the rail's width change.

**Icons shows its groups** where a strip shows its tiles (only Draw mode's strip does since
the category bar; the flyouts browse in two panes): the strip's tiles
for it are the browse groups of the side shown (the Icons groups, the Tech providers, the Brands groups or the
Stickers groups, following the switch),
each drawn as an opener rather than a tile (its first entry with a chevron, as the strip's pickers are, so it reads
as a group to open rather than an icon to drag) with the group's name on its hover card, in the browse's own order. Pressing one
opens a popover centred under that tile (on a phone it spans the screen, as More's does), showing **that group's
entries alone**, headed with the group's name: no search and no breadcrumb, since the strip is the way between
groups (More, on a desktop, keeps the whole browse with its search). Pressing the open group's tile again closes it. Picking an entry
closes it, as More's does. The groups and their entries are the browse's
([Palette category browse](../010-palette/palette-category-browse.md)), so the strip and the More body never
disagree.

**On a phone More shows only for My shapes**, whose library picker has no strip tiles of its own: every other
category's strip already holds all of it (the whole category swipes, and the three catalogues hold their groups).

## The strip's order and dividers

The strip shows a category **in its own order**, always: the first tiles that fit, the rest behind
More. **Using a tile never reorders it**: bringing each used tile to the front would move things under the pointer after
every add.

**Fixed dividers** split a category into its groups of related tiles (a tile's `dividerAfter`):

- **Shapes**: none. Its gallery splits it into sides instead (Basic, Flowchart, BPMN, UML and the other notations, Other; [Canvas and
  palette](../008-canvas/canvas-and-palette.md), "Shapes category"), and the strip shows the side the gallery shows.
- **Text**: Page, Text | Note, Annotation; Diagram's adds Pointer note to the notes (the Callout is a Card preset
  since 2026-11-19, owner), then Comment,
  Action as a third group, **Comments**.
- **Draw**: Freehand, Shape Pen, Highlighter | Polygon. The Arrow and the Line are on Shapes' Basic side (Work Tracker 1977).
- **Build**: Mind node, Table | Lane, Frame, Timeline.
- **Diagrams** (Diagram; Concepts until Work Tracker 1641): Mind node, Org chart, Flowchart, Sequence | Layer stack, Pyramid, Onion | Funnel,
  Chevrons, Timeline, Sankey | Cycle, Hub and spoke, the gallery's groups **Structures**, **Layers**, **Process** and
  **Relationships** (owner, 2026-11-19; a gallery since Work Tracker 1922).
- **Containers** (Diagram; Layout until Work Tracker 1641): Lane, Frame, Stack, Boundary, Table | Diagram key, Card, Badge, Step number,
  Infrastructure (popover: the C4 tiles, Entity) | Image, Avatar, headed **Grouping**, **Parts** and **Pictures** in the flyout.
- **Components**: the cards (Code, Checklist, Entity) | the website blocks.
- **Media** (search only now: its Image and Avatar sit in Containers' Pictures group): Image | the embeds | Avatar.
- **Data**: the charts (Pie, Bar, Line, Legend) | the meters (Progress, Donut, Rating).
- **Behaviour**: the Selection Mode buttons | everything else.
- **Event Storming**: the notation | Hotspot.

Popular divides where its tiles' own groups do (after the Diamond), and the Icons (with its stickers) and
Technology catalogues have none. A category
has two at most. A divider shows only between two tiles both on the strip, and on a phone's
swiping strip only while a tile on each side of it is at least partly in view: scrolled to where
the tiles after it are out of sight, it is hidden, never left standing at the strip's edge beside
More's own divider (`useEdgeDividers`, re-checked as the strip scrolls or resizes). They take room, about
a fifth of a tile each: a category that fits whole with them shows them; one whose tiles fit only
without them drops them before any tile; one that overflows shows as many tiles as fit with their
dividers between them, so a divider costs a tile only when the strip's spare part-tile can't hold
it (a 430px phone shows four of Diagram's Popular and the divider after the diamond, not three).

The chosen category lasts the page load: the strip is hidden rather than
unmounted while zen or the welcome flow hides the chrome. Nothing is stored,
so a new page load starts on the mode's landing.

## The tab's name

- **Not in the menu box** (owner, 2026-11-17, the no-header-bar experiment): the menu box holds the Explorer
  button and the mode switch alone. The tab strip and the window title name the open tab, and the tab is renamed there.
  Nothing publishes the name to the box any more: the shared `TabNameInBox` and `active-tab-name-store` went
  (Work Tracker 1289).
- **Never under the strip.** Where the strip in the same row leaves the box less room than it wants (a tablet or
  a narrow window, 640 to 1024px), the box steps down to the room it has up to a strip's gap (8px) short of the strip
  (`useMenuCardRoom`, `@liveworkspace/workbench`, measured from the strip's real place as it moves;
  `useMenuCardFit`, `menu-card-form.ts`), never capped:
  - **Whole** wherever the whole box fits.
  - **Icon** below that: the mode switch drops to its icon alone, as a phone draws it, its name in its tooltip
    and accessible name.
  - **Bare** below that: the logo's wordmark goes too, leaving its mark (Work Tracker 2181). The menu button keeps its
    height and its name at every width, never capped or cut.

  In Draw mode the dock stands in the strip's place and the box steps down for it the same way, but only for the least
  it needs, every tool folded (`data-strip-reserve`, laid out by the dock from the corner card alone): the dock starts
  where the box ends, so going by the dock's own place would chase its own tail.

  The strip decides where it goes from the box as it stands whole (`menuNaturalRight`, its width kept while the
  box is compact), so a compact form never un-crowds the strip and pulls it back over the box. Only Quick Pick counts
  on the mode switch's name going: its tools fold against the room beside the box with the switch down to its icon
  (`menuNameRoom`, kept from the whole box as well, so it is the same in every form). A box whose compact form changes
  width (a window crossing the width that drops the wordmark) is measured whole again.

## The Explorer and the other panels

There is no Explorer **panel** floating in a corner. A **menu button**, the app's logo (Work Tracker 2042: it was a ☰ beside a logo that linked to
the Explorer page; the hamburger is gone and the logo no longer navigates; whatever follows it in the box stands 8 px
clear of its wash, Work Tracker 2052, liveworkspace phone-apps-drawer.md "The rule"), in
the top-left corner of the canvas toggles the real Explorer open as a
popover hanging under it, and closed again. It starts closed on every page and is never
reopened from a remembered state; pressing the button is the only thing that opens it. A press
outside, Esc, the button again or opening an item closes it. The status screens (deleted,
couldn't load, not found) have no menu button and no Explorer. The popover hangs from the
button's left edge (`computeDockAnchor(..., 'button')`). The button has no hover card: it
got in the way of the Explorer's app switcher, and the logo is plain. Its `aria-label` ("Explorer") names it.

The Explorer's header holds New <Kind> and **Open Explorer** (the whole Explorer, on liveworkspace.app: liveworkspace's one-explorer.md "The editors' panel: Home's dashboard"), then its own **⋯** menu: New Canvas, then the open canvas's own verbs
(**Share** and **Export**), then the app's rows (Search, Settings and the like). It has no Webhooks row: what is left
of a webhook is a connection, on the Connections tab inside [Automations](../013-workspace/automations.md).

Layers and Collaborate open as **popovers over their bottom-row
buttons** ([Editor app](editor-app.md)): they are not corner panels. Every
other panel (AI, the minimap, Poll, Vote and the tool panels) docks in its corner
([Panel docking](panel-docking.md)). Layers and Collaborate render outside
the corner layer, since a popover positions against the canvas and a corner stack would move it.
A popover opening up from a bottom-row button (Layers, the Vote, the Poll) grows no higher than 8 px under a
toolbar across the canvas's top whose span meets its column, the strip or Draw's dock (`usePopoverTopClearance`), and
12 px from the canvas's top otherwise: on a phone the strip spans the width, and a tall panel ran up under it with its
header hidden.

## One menu at a time

The strip's menus (selection mode, category, More, Search) and the Explorer popover
are menus: opening one closes whichever other is open, and a press anywhere
outside closes it. The strip stops `pointerdown` from reaching the canvas, so
their outside-press listeners run in the capture phase, before that. The
Explorer popover gets the same (`dismissOnOutside`), and so do the Layers and
Collaborate popovers ([Editor app](editor-app.md)). The strip's dropdown menus are kept
on screen sideways as well as vertically, whatever the trigger's position.

## One layout

There is no layout choice: one layout, the strip, so every feature is built and kept working once.

- There is no `panelLayout` preference ([User preferences](user-preferences.md)). A stored value
  (`'floating'`, `'toolbar'`, `'minimal'`) is ignored and left as it is.
- Settings has no Panel Layout row, and the [Diagram tour](editor-tour.md) no layout picker.
- The Palette, the Explorer and Layers are not corner panels, so a stored panel placement that names them is ignored
  ([Panel docking](panel-docking.md)).
- Telemetry's `PanelLayoutFloating` / `PanelLayoutToolbar` stay in the catalogue as retired
  types, so the history still reads ([Telemetry + public transparency dashboard](../017-telemetry/telemetry.md)).

## On a phone

A phone is a viewport below `sm`, **or a touch screen under 500px tall** (one held sideways:
844 × 390 was laid out as a desktop, its panels covering the 286px canvas).
`PHONE_MEDIA_QUERY` (`../packages/workbench/src/lib/responsive.ts`) and the `phone:` CSS variant (`app/globals.css`) state
that one query, so JS and CSS flip together; phone-only classes use `phone:`, not `max-sm:`. A
popover hanging below its button is capped to the canvas below it and scrolls, as one above its
button always was. It gets the same chrome as a desktop ([Editor app](editor-app.md)):
panels in their corners, Layers and Collaborate as popovers over
their bottom-row buttons. What changes to fit the width:

- **The menu button gets its own card, left of the strip,** with the mode switch beside it as an icon and a
  chevron, no name, and no tab name.
  The card sits at the left gutter and the strip follows it 8px to the right,
  left-aligned rather than centred, so the two read as separate toolbars on
  one row. There is no room for a corner card above a strip that needs the
  whole top row.
- **The category picker is icon-only**, like the selection mode, and the two sit together with no divider between
  them, each caret 4px from its glyph. The strip's tiles are 32px wide (36px elsewhere), so more fit in view.
- **The tiles swipe.** The strip holds the whole current category and fills the row to the
  right gutter; only its tiles scroll sideways, under a finger, while the selection mode, the
  category picker and More stay put. The scrollbar is hidden ([Scrollbars](../004-interface-design/scrollbars.md)):
  a tile cut at the edge shows there is more. A new category starts scrolled to its first tile.
  More shows only for My shapes ([More](#more-the-rest-of-the-category)): the swiping strip reaches every
  other category's tiles, and Icons, Stickers and Technology their groups.
- **More spans the screen** between the gutters instead of hanging from its
  button.
- **Zoom drops − and +** (`pinchOnly`), as on every phone ([Editor app](editor-app.md)). Fit
  stays.
- **The top corner stacks start below the strip** (68px down rather than
  the 16px inset), since the strip spans the width. A panel docked top-right,
  such as the Collaborate banner, otherwise rendered underneath the strip
  where it could not be reached. Without a strip (read-only, zen, the welcome
  flow) the corners keep their inset.
- Read-only visitors have no strip, so their menu button stays top-left.
- **Held sideways there is no menu button and no Explorer**, in the strip's row or the corner,
  for every role, and nothing brings them back while the phone is sideways: the screen is too
  short for the Explorer to be any use. The strip starts at the left gutter in the menu card's
  place, still swiping. Turning the phone upright brings the button back ([A phone held
  sideways](editor-app.md#a-phone-held-sideways)).
- The minimap stays off ([Minimap](../008-canvas/minimap.md)).

## Layout details

- The strip sits at `top-3`, centred, at `z-toolbar`. The top-centre stack
  (follow-me pill, timer, vote, [Canvas and palette](../008-canvas/canvas-and-palette.md)) moves
  down to clear it, at every toolbar size ([UI scale](ui-scale.md#behaviour)).
- **Messages sit just under the strip, as its tray.** The messages that tell you what the next press does (the
  mode banners: a tile in hand, "Select the board column you want this card to appear in"; the Format tool and
  the format painter) and the modifier hint (Shift, Alt) sit just under the strip instead of floating
  in the top-centre stack as pills:
  - One shared look, the **palette tray**: a card of the strip's own surface (white, hairline border all
    round, all four corners rounded and the strip's shadow, dark in dark mode), 6 px below the strip's bottom edge:
    close enough to read as the strip's, apart so the two don't look stuck together.
  - Centred under the strip's card and never wider than it, unless the strip is narrow. A strip narrower than **360 px** (`PALETTE_TRAY_MIN_WIDTH_PX`, shared) gives the tray 360 px centred under it, kept
    8 px inside the window, so a message is never cut to its first letter. A phone too, where the card sits beside
    the menu button (at most the window's width less 8 px each side), and the tray's card stays centred under the
    strip's: an empty tab's **Show Templates** and a template's **Clear Example Content** and **Keep It** sit inside
    the tray on one line rather than running past its edge. It follows the card as it moves, including when the card's whole-pixel box re-centres it a beat
    after a resize (the category bar dropping its names left the tray off-centre until it watched that box). It also follows a move with no resize at all (the strip re-centring as the tab-name pill beside it changes
    width on a tab switch, a delete or a reload, or going crowded and back): one IntersectionObserver whose margin is
    the card's own box (`watchMove`, shared) hears a move of a pixel or more and costs nothing while the strip is still.
  - One row at the strip's type size (13 px): a leading icon (or the modifier's key chip), the message, then
    its actions as small text buttons at the end (**Cancel**, **Done**) and any toggles the message carries. On a
    phone (below `sm`) a message too long for the row wraps to a second line instead of cutting off, so "Tap to
    drop or drag to draw Square" keeps the name it gives.
  - It fades in (`fade-in`; still under reduced motion) and goes when its message does.
  - It also carries an empty tab's **Show Templates**: once a start's × has closed it, "Tab 1 is empty" with **Show
    Templates**, which opens the start again, until the first element lands
    ([Template starts](start-diagramming.md) "Bringing it back").
  - While anything sits in the tray (a mode banner, the modifier hint, an empty tab's Show Templates, a template's
    example content), the top-centre stack starts below the tray instead, so the tray never covers the Offline
    banner.
  - While one of the strip's popovers is open (a category's flyout, More, a catalogue group, Search) the tray steps aside, as it does
    for the Explorer: it would cover the popover's top.
  - Without a strip (Draw mode's dock, zen, read-only, the welcome flow) the messages stay the
    top-centre pills they are elsewhere.
- Event-storming boards ([Event storming](../021-event-storming/event-storming.md)) hide the strip's pickers, and the strip shows the notation's tiles, led by
  the board's **Add from Photo** (an icon button with a hover card) where the deployment offers
  photo import.
- Read-only sessions have no palette, so no strip. The menu button still
  shows.
- Zen hides the strip and the menu button along with the rest of the chrome.
- The Diagram tour ([Diagram tour ("Start Diagram Tour")](editor-tour.md)) follows the layout: its Palette step rings the
  strip's card. (Its Explorer step, which opened the Explorer from the menu button, went when the
  welcome tour became the Diagram tour.)

## Motion

- **A change to the strip's tiles animates** (`ToolbarStripRail`, FLIP; a category switched, or the window letting more or fewer tiles on): tiles that moved slide
  from their old slot to their new one over 200ms (the `short` token of [Motion](../004-interface-design/motion.md)), a tile new to the strip
  pops in, and the one pushed off the end pops out where it stood. Reduced
  motion collapses it to instant.
- **Switching category animates.** The tile rail eases its width to the new
  set (the strip is centred, so it grows and shrinks evenly), the new tiles
  pop in a 10ms beat apart (a cascade, settling within 250ms), and the outgoing ones shrink away on a layer over
  the top. Only a real switch animates; the first set is simply there.
  Reduced motion collapses it to instant (`ToolbarStripRail`).
- **The rail is always as wide as its tiles.** Its width follows the tiles as laid out, whenever they change
  (a category switch, a tile added or gone), never a tile caught mid-slide: no empty gap
  after the last tile once they settle.

## Look

- **Sharp at 1x.** Every tile glyph, on the strip and in its popovers,
  sits on a whole pixel. Three causes were found and removed:
  - The Palette's tile grid split its body into three fractional columns
    (76.67px), so every glyph straddled a pixel. It uses fixed, even 76px
    columns spread edge to edge instead.
  - The strip was centred with `-translate-x-1/2` and followed a
    text-width category label, both fractional. It is centred by flexbox,
    and `SnapWidth` rounds the label and the whole card to whole pixels (the
    card matching the canvas's parity so centring stays whole).
  - Thirteen-pixel glyphs (the Behaviour and mode icons) centred on a half
    pixel in an even tile. They are 14px.
    Separately, the corner panels were permanently promoted to their own
    compositing layer (a fix for isometric flicker), which costs sub-pixel text
    anti-aliasing on a 1x display. The promotion is now gated on an isometric
    scene being on the page. Tile captions went from 9px to 10px.

- The dropdown-style controls (selection mode, category, More) sit on a
  faint tint so
  they read as menus beside the plain tiles. The tint is the brand ramp,
  which follows the active tab's theme (`useEditorAccent`), so a Sunset tab
  tints them orange.

## Decided in review

- **The strip opens on the mode's landing every time**
  ([Editor modes](editor-modes.md#the-palette-per-mode)). It does not remember the last category across documents.
- **Twelve tiles is enough** on desktop (raised from ten, which cut Shapes and
  Popular short). Below that, the strip shows as many as fit, **measured**
  rather than estimated (`useStripTileLimit`): its own chrome (the pickers,
  More, dividers and padding, whatever they measure in the current category),
  one tile's pitch, and the room the centred strip may take (the window less
  the Explorer menu button on both sides; on a phone, less its gutters and the menu card). The
  rest is behind More. A longer category name or a new control keeps fitting
  with no constant to update; an estimate stands in only for the first paint.
- **The top corners give way to the strip.** When the strip reaches a panel
  docked in a top corner, measured against the real corner stack
  (`useStripCrowdsCorners`, re-checked as panels dock and the window
  resizes), the top corner stacks start below the strip, 68px down, exactly
  as they always do on a phone. Otherwise they keep their inset. Without it
  a docked panel (the Laser panel, say) sat under the strip's right end and
  could not be reached. A whiteboard's dock at the top gets the same
  treatment ([Where the dock sits](../023-draw-mode/draw-mode.md#where-the-dock-sits)),
  its corners starting 76px down.
- **Undo / Redo stay where they are**, in the bottom-right dock.
- **A phone's toolbar items keep their size** (`PHONE_TOOLBAR_ITEMS`): 36px, the bottom-right
  cluster's 44px, each with a 44px-tall tap area ([Touch targets](../004-interface-design/touch-targets.md)).
  The strip's own tiles get a full 44 x 44 one, drawn behind them, so a tap in the 2px gap between two tiles
  picks one rather than falling through to the canvas (`PACKED_TOOLBAR_ITEMS`).
  Only the pickers give up 4px of side padding, and the strip's dividers their margins down to
  1px, so more tiles show beside the menu card. The row keeps its 12px gutters and 8px gap.
- **The category picker stays on the bar**, left of the tiles. Folding it
  into More (a category list, then the category behind a BackBar) was tried
  and taken back out: it hid the current category and cost a click to
  switch.
- **The menu button opens the Explorer**, not a menu of its own (an earlier
  cut had New / Recent / Search / Settings entries).
- **The other panels dock in their corners** ([Panel docking](panel-docking.md)). Layers
  and Collaborate are the exception, popovers over their bottom-row
  buttons.

## Help

The [Toolbar Layout](/help/palette/toolbar-layout/) article (Palette →
Palette Settings) explains the strip, More, the menu button and how it
fits a phone, with three figures.

Zoom out, Zoom in, Undo and Redo carry no hover card (owner, 2026-11-16): their glyphs say what they do, and each keeps its accessible name.

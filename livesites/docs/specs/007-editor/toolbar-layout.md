# Toolbar layout

Status: shipped

## What

The editor's one panel layout, on every device (see "One layout" for the retired Floating
layout). The Palette is a single horizontal strip pinned to the top centre of the canvas, the way
Excalidraw's tool bar works. The strip is the **category bar** (below): the palette's categories for the page
someone is on, each opening a flyout of its tiles:

```
 ☰ ⬡|✎   ┌────────────────────────────────────────────────────────────────────────┐
 │        │ [↖ ▾] │ Shapes Write │ Concepts Components Devices │ Icons … │ [🔍] │
 ▼        └────────────────────────────────────────────────────────────────────────┘
 Explorer            (Undo/Redo, Contents, zoom: the bottom-right cluster)
```

- **Top left, before the strip: the menu button**, in a card of its own. On a phone that card sits at the far left of the strip's row, the strip beside it (below). In a workspace
  workbench frame, which has no Explorer button, the card holds **Back** instead
  ([Workbench embeds](../013-workspace/workbench-embeds.md#what-renders)).
- **Left: the selection mode.** The canvas-tool picker (Select / Hand /
  Format / Laser / Spotlight / Zen, [Tile grids for the palette dropdowns](../004-interface-design/dropdown-tile-grid.md))
  as a compact icon trigger, opening the banded tile grid. No divider follows it: the category bar starts
  right after, and the Library and Search at the end need none either, since their tint sets them apart.
  On a phone it leaves the strip for the Apps drawer, as the **Selection mode** section under Editor mode, listing
  only the modes the person can enter now (Work Tracker 1989; liveworkspace phone-apps-drawer.md "The app's section").
- **Then the category bar** ("The category bar"). Its tiles are the Palette's tiles (`palette-tile-defs`, arranged
  by the page kind's palette layout, [Pages](pages-mode.md) "The palette's kind"), rendered by the shared
  `PaletteTile`, so the strip and its popovers stay alike.
- **Far right: Search** (a magnifier) (see "Search: every element type").

## The category bar

The strip shows the palette's **categories** rather than one category's tiles, the way the Icons category always
showed its groups: the strip is a short row of named places, and each holds its tiles in
a flyout. Finding a tile is one look along the bar, not a trip through a picker, and the strip never changes width
under the pointer as a category is switched.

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
  search goes to the first entry, the arrows walk the entries, and Up from the top row goes back to the search.
- **One menu at a time:** a flyout is a strip menu ("One menu at a time"); opening Search or the selection mode
  closes it. Using a tile closes it, so the canvas is clear.
- **Above the canvas chrome:** while a flyout (or Search) is open the strip rises to the popover layer
  (`--z-popover`), so what hangs from it sits over an element's toolbar, the style panel and the start panels.

### The flyout

The flyout, its side panel and their keyboard are every editor's one copy, in `@liveworkspace/workbench`
(`CategoryBarFlyout`, `CategoryFlyout`, `CategoryFlyoutSide`, `category-flyout-keys`; Work Tracker 1261): this editor
keeps only its tiles and how its categories are arranged.

Hung centred under its button (spanning the screen between the gutters on a phone), capped to the window and
scrolling when long:

- **A header:** the category's glyph on a soft brand plate, its name, a sentence on what it is for, and its tile count
  as a `CountBadge` ([Counts are badges](../004-interface-design/counts.md)). The sentence wraps in full at every
  width, never cut off with an ellipsis (Work Tracker 1798: Shapes read "BPMN and mo..." on a desktop with room to
  spare); each is kept short enough to sit on two lines in the narrowest flyout.
- **Its tiles in named groups**, each a small heading with a hairline, the groups where the category's fixed
  dividers fall ("The strip's order and dividers"), named by the tile that starts each (
  `Charts`, `Meters`; `Desktop`, `Mobile`; `Pictures`, `Embeds`, `People`; ...). A category shows its groups only when every one is named, else one
  block, so a layout whose dividers fall elsewhere never shows half its groups headed and half bare.
- **Pictures or cards**, by the palette's own rule (Rows, not tiles):
  Shapes as its gallery ([Canvas and palette](../008-canvas/canvas-and-palette.md), "Shapes category": its sides
  down a left rail with glyph, name and count, the side's shapes as 72 px picture tiles with their keys in caps beside it,
  a footer naming the pointed-at shape, at the Icons gallery's width); Popular as a grid of 72 px picture tiles with
  their names under them; Concepts as its gallery of previews (Work Tracker 1955: Layers, Process and Relationships
  down the rail, each graphic a card two across showing exactly what it places, at 45rem); every other
  category as cards,
  the glyph on a plate beside the name and its one-line blurb, two to a row (one, in a narrower flyout, for a
  category of three tiles or fewer, such as Media). A shortcut shows as a key cap beside the name.
- **A footer** saying what the pointed-at tile does and its key, without the hover card's wait; before anything is
  pointed at, what a press does next in the armed banner's own words: "Click one, then click to drop or drag to
  draw it. Or drag it straight onto the canvas." ("Tap one, then tap …" on a touch screen). A press arms the tile
  rather than adding it, and the banner then says "Click to drop or drag to draw Square"; the hint and the banner say
  the same thing (Work Tracker 1798). A tile is named as it reads ("Square", not "Add Square"; the Shapes gallery's tiles are the Palette panel's own, named "Add Square", with the name they show inside it), and a tile that places is described for a screen reader by what a press does, in the same words: "Click, then click to drop or drag to draw." ("Tap, then tap ..." on a touch screen; an editor whose press adds at once, livesites's 3D bar, says so). A tile's blurb or description that names a click says it the touch screen's way there too ("Double-click to
  look underneath" reads "Double-tap to look underneath"; `PointerWords`), each wording shown for its own pointer. It is **one
  fixed height** whatever it says, room for the name and two lines of description (`FLYOUT_FOOTER_HEIGHT`, 69 px),
  a longer description clamped to two lines: a footer that grew and shrank with each tile moved the flyout's edge
  under the pointer as it travelled.
- Every tile places, arms, drags onto the canvas (with the canvas ghost), shows its armed and refused states and
  draws in the tab theme's tint and finish, as the strip's own tile does (`useTileGlyph`, shared with `IconButton`).
- **Widths:** 26rem for a picture grid, 36rem for two columns of cards, 19rem for one, 37.5rem for a catalogue's
  two-pane browse.

## The Explorer and the other panels

There is no Explorer **panel** floating in a corner. A **menu button** (☰) in
the top-left corner of the canvas toggles the real Explorer open as a
popover hanging under it, and closed again. It starts closed on every page and is never
reopened from a remembered state; pressing the button is the only thing that opens it. A press
outside, Esc, the button again or opening an item closes it. The status screens (deleted,
couldn't load, not found) have no menu button and no Explorer. The popover hangs from the
button's left edge (`computeDockAnchor(..., 'button')`). The button has no hover card: it
got in the way of the Explorer's app switcher, and the icon is plain. Its `aria-label` ("Explorer") names it.

The Explorer's header has its own **⋯** menu: New Site and Open Explorer, then the open site's own verbs
(**Share** and **Export**), then the app's rows (Search, Settings and the like). It has no Webhooks row: what is left
of a webhook is a connection, on the Connections tab inside [Automations](../013-workspace/automations.md).

Collaborate and Contents open as **popovers over their bottom-row
buttons** ([Live app](live-app.md)): they are not corner panels. Every
other panel (AI, the minimap and the tool panels) docks in its corner
(Panel docking). The popovers render outside
the corner layer, since a popover positions against the canvas and a corner stack would move it.
A popover opening up from a bottom-row button grows no higher than 8 px under a
toolbar across the canvas's top whose span meets its column (`usePopoverTopClearance`), and
12 px from the canvas's top otherwise: on a phone the strip spans the width, and a tall panel ran up under it with its
header hidden.

## One menu at a time

The strip's menus (selection mode, a category's flyout, Search) and the Explorer popover
are menus: opening one closes whichever other is open, and a press anywhere
outside closes it. The strip stops `pointerdown` from reaching the canvas, so
their outside-press listeners run in the capture phase, before that. The
Explorer popover gets the same (`dismissOnOutside`), and so do the bottom-row
popovers ([Live app](live-app.md)). The strip's dropdown menus are kept
on screen sideways as well as vertically, whatever the trigger's position.

## One layout

There is no layout choice: the strip is the one layout, so every feature is built and kept working once.

- There is no `panelLayout` preference ([User preferences](user-preferences.md)); a stored value (`'floating'`,
  `'toolbar'`, `'minimal'`) is ignored and left as it is.
- Settings has no Panel Layout row.
- The Palette, the Explorer and Layers are not corner panels, so a stored panel placement that names them is ignored
  (Panel docking).
- Telemetry's `PanelLayoutFloating` / `PanelLayoutToolbar` stay in the catalogue as retired types, so their stored
  rows still read ([Telemetry](../017-telemetry/telemetry.md)).

## On a phone

A phone is a viewport below `sm`, **or a touch screen under 500px tall** (one held sideways:
844 × 390 was laid out as a desktop, its panels covering the 286px canvas).
`PHONE_MEDIA_QUERY` (`../packages/workbench/src/lib/responsive.ts`) and the `phone:` CSS variant (`app/globals.css`) state
that one query, so JS and CSS flip together; phone-only classes use `phone:`, not `max-sm:`. A
popover hanging below its button is capped to the canvas below it and scrolls, as one above its
button always was. It gets the same chrome as a desktop ([Live app](live-app.md)):
panels in their corners, the bottom-row popovers over their buttons. What changes to fit the width:

- **The menu button gets its own card, left of the strip.**
  The card sits at the left gutter and the strip follows it 8px to the right,
  left-aligned rather than centred, so the two read as separate toolbars on
  one row. There is no room for a corner card above a strip that needs the
  whole top row.
- **The bar shows each glyph with its name**, and fills the row to the right gutter; only the bar scrolls
  sideways, under a finger, while the selection mode and Search stay put. The scrollbar is hidden
  ([Scrollbars](../004-interface-design/scrollbars.md)): a name cut at the edge shows there is more.
- **A flyout spans the screen** between the gutters instead of hanging from its button.
- **Zoom drops − and +** (`pinchOnly`), as on every phone ([Live app](live-app.md)). Fit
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
  sideways](live-app.md#a-phone-held-sideways)).

## Layout details

- The strip sits at `top-3`, centred, at `z-toolbar`. The top-centre stack
  (follow-me pill, [Canvas and palette](../008-canvas/canvas-and-palette.md)) moves
  down to clear it, at every toolbar size ([UI scale](ui-scale.md#behaviour)).
- **Messages sit just under the strip, as its tray.** The messages that tell you what the next press does (the
  mode banners: a tile in hand; the Format tool and the format painter) and the modifier hint (Shift, Alt) sit just under the strip instead of floating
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
  - While one of the strip's popovers is open (a category's flyout, Search) the tray steps aside, as it does
    for the Explorer: it would cover the popover's top.
  - Without a strip (zen, read-only, the welcome flow) the messages stay the
    top-centre pills they are elsewhere.
- Read-only sessions have no palette, so no strip. The menu button still
  shows.
- Zen hides the strip and the menu button along with the rest of the chrome.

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
- **A change of kind cascades in.** When the palette's kind changes (someone goes to a tab of another kind, or a
  blank first page takes its kind: [Pages](pages-mode.md) "The palette's kind"), the new bar's buttons rise and
  fade in a moment apart, settling within 250 ms (`usePaletteKindMotion`). Nothing moves on the first render or
  under reduced motion.
- **The rail is always as wide as its tiles.** Its width follows the tiles as laid out, whenever they change
  (a category switch, a tile added or gone), never a tile caught mid-slide: no empty gap
  after the last tile once they settle.

## Look

- **Sharp at 1x.** Every tile glyph, on the strip and in its popovers, sits on a whole pixel:
  - The Palette's tile grid uses fixed, even 76px columns spread edge to edge, never fractional ones.
  - The strip is centred by flexbox, never `-translate-x-1/2`, and `SnapWidth` rounds the category label and the
    whole card to whole pixels (the card matching the canvas's parity so centring stays whole).
  - The selection mode icons are 14px, so they centre on a whole pixel in an even tile.
  - The corner panels are not promoted to their own compositing layer, which would cost sub-pixel text
    anti-aliasing on a 1x display. Tile captions are 10px.

- The dropdown-style control (the selection mode) sits on a
  faint tint so
  they read as menus beside the plain tiles. The tint is the brand ramp,
  which follows the active tab's theme (`useEditorAccent`), so a Sunset tab
  tints them orange.

## Decided in review

- **The top corners give way to the strip.** When the strip reaches a panel
  docked in a top corner, measured against the real corner stack
  (`useStripCrowdsCorners`, re-checked as panels dock and the window
  resizes), the top corner stacks start below the strip, 68px down, exactly
  as they always do on a phone. Otherwise they keep their inset. Without it
  a docked panel (the Laser panel, say) sat under the strip's right end and
  could not be reached.
- **Undo / Redo stay where they are**, in the bottom-right dock.
- **A phone's toolbar items keep their size** (`PHONE_TOOLBAR_ITEMS`): 36px, the bottom-right
  cluster's 44px, each with a 44px-tall tap area ([Touch targets](../004-interface-design/touch-targets.md)).
  The strip's own tiles get a full 44 x 44 one, drawn behind them, so a tap in the 2px gap between two tiles
  picks one rather than falling through to the canvas (`PACKED_TOOLBAR_ITEMS`).
  Only the selection mode gives up 4px of side padding, and the strip's dividers their margins down to
  1px, so more tiles show beside the menu card. The row keeps its 12px gutters and 8px gap.
- **The menu button opens the Explorer**, not a menu of its own (an earlier
  cut had New / Recent / Search / Settings entries).
- **The other panels dock in their corners** (Panel docking). The bottom-row popovers are
  the exception.

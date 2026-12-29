# Palette top-level categories and bands

## What

A flattening of the palette's category structure.

In Pages the strip shows these categories as a **category bar**, each opening a flyout of its tiles, with
one-word names ([Toolbar layout](../007-editor/toolbar-layout.md#the-category-bar)). The bands below are
the bar's dividers.

This is the category catalogue and each category's **default** tiles. Which categories a palette offers, under what
names and holding which tiles, follows the page kind: see [Pages mode, "The palette's
kind"](../007-editor/pages-mode.md#the-palettes-kind).

**There is no Tools tab.** Each group of elements is a top-level palette category of its own: Shapes, Write,
Concepts, Components, Icons, Technology, Media and Data. The hand-drawn **Polygon**, **Arrow** and **Line** end
**Shapes**, as its Outlines and Connectors groups, where a layout offers them (an infographic and a slide do). The device frames are the **Devices** row in Components, and the stickers the **Stickers** side of Icons (owner, 2026-11-15). Code Block, Checklist and Timeline sit in
**Components**; Table in **Data**; Image and Avatar in **Media**. **Write** holds the wordy elements: the text
styles (Title, Subtitle, Heading, Subheading, Paragraph, Quote; [Canvas and palette](../008-canvas/canvas-and-palette.md#text-element)
"Text styles"), then the Sticky Note and the Pointer Note. There is no
User / actor tile (see below).

**The category bar has bands**, the way the canvas-tool dropdown got them
([Tile grids for the palette dropdowns](../004-interface-design/dropdown-tile-grid.md)):

| Band          | Categories                                                                                                                                                                                |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Common**    | Shapes, Write; Media on a slide                                                                                                                                                           |
| **Structure** | Concepts ([Concept graphics](../009-elements/concept-graphics.md)), Components                                                                                                            |
| **Decorate**  | Icons (with the stickers), [Technology](technology-icons.md), [Library](../../../../liveworkspace/docs/specs/006-media/libraries.md) (after Icons, for an Editor with the Library), Media |
| **Dynamic**   | Data                                                                                                                                                                                      |

## Why top-level

A group inside a Tools tab would mean two levels of navigation before you saw a tile: open Tools, then open the
category. That is the right cost for "which of the twenty tools is the polygon one" and the wrong cost for a set you
go to deliberately, the charts included.

## No Popular

There is no Popular category, a pick of tiles from across the others. There is none
([Toolbar layout](../007-editor/toolbar-layout.md#what-is-on-it) "No Popular"): with every category one press away
on the bar, a pick from across them adds nothing. Every tile sits in exactly one category of a layout.

## Shapes and Icons are galleries

Two categories are galleries with sides rather than lists of tiles (Work Tracker 1910, 1918): **Icons** (Icons, Tech,
Brands, Stickers) and **Shapes** (**Basic**, **Flowchart** and **Other**). Shapes lists its sides down a left rail, each with
its glyph, name and count, on the rail shell the Icons and Diagrams galleries share (Work Tracker 1956: never a
segmented control or a row of badges across the top), with a footer naming the shape under the pointer; Icons picks its side from a side picker across its top, above its search (the start panel's mode switch
control; Work Tracker 1980). Each opens on the side last
used on this device, and searches every side at once, its results in labelled groups in the rail's order
([Canvas and palette](../008-canvas/canvas-and-palette.md), "Shapes category" and "Icons category"). A Shapes tile
keeps its id on its side, so a layout, Popular or a preset that names it still finds it.

## Concepts is a gallery of previews

**Concepts** is a gallery too (Work Tracker 1955, after livediagram's Diagrams gallery, Work Tracker 1922), but of
pictures rather than glyphs: a concept graphic's glyph does not say what lands, so each item shows the graphic itself.
It is the shared gallery every editor binds (`DiagramsGalleryTab`), the Two-Up Cards design livediagram's Diagrams
was built as.

- **Groups down the rail.** The category's graphics in three groups suited to them (no Structures group here: this
  editor has no structures that grow as you type): **Layers** (Layer Stack, Pyramid, Onion), **Process** (Funnel,
  Chevrons, Timeline, Sankey) and **Relationships** (Cycle, Hub and Spoke), each its glyph (Pyramid's, Chevrons' and
  Hub and Spoke's), name and count; on a phone they are a row of chips that swipes. One group shows at a time. Each
  group lists its own tiles by id, so a layout's order or dividers never move a graphic into another group; a graphic
  no group names (a new one) shows in a last group under the category's name, so it is never lost. It opens on
  **Layers** the first time, then on the group last opened, remembered per person in this browser
  (`palette:concepts-group`, read and written inside try/catch as the Shapes side is), in every palette.
- **Cards two across**, in the group's order: each card is a **preview** on a scrap of the canvas (its plate at least
  136px tall, 112px on a phone), then the graphic's name and its one-line blurb. The picture fills its plate (6
  canvas units of canvas round it); a **big strip** (at least 480 units wide and two and a half times as wide as
  tall: Chevrons and Timeline) takes a row of its own at twice the size. Hover lifts a card a pixel with a shadow (no
  lift with reduced motion); the armed one is ringed in the brand colour; the focus ring is the shared one.
- **The preview is exactly what the card places**: the element a tap on the canvas lands, built by this editor's own
  builder (`buildDrawnBoxed` for the shape and its preset, then the preset's own colours, as a tap commits it), with
  its default rows, labels, values and colours, redrawn for this viewer by the canvas's own stock-colour projector and
  drawn by this product's export renderer (`renderElementsToSvg`). A builder's change shows in its card at once; the
  two cannot drift. The person's remembered style is not applied: it is theirs, not the card's.
- **In the tab's look and the viewer's half**: the active tab's scheme, canvas, type and finish, each colour the scheme
  painted redrawn in this viewer's appearance, on the backdrop the canvas paints (light on a light canvas, dark on a
  dark one), as the canvas draws the tab. **On a page with a paint of its own** (a slide's or an infographic's fill),
  the card is drawn for the page a tap lands on (the current page, else the first), as the canvas draws what lands on
  it ([Light and dark](../011-theme/light-and-dark.md) "A page's own paper"): on the page's tone, its theme colours in
  the half that matches the page, whatever the viewer's appearance. A light slide in a dark app shows the light
  picture; a dark infographic page in a light app shows the dark one (Work Tracker 1955, from the browser check).
- **Fast to open**: each preview is drawn once per tile, look and appearance and then kept for the session (at most
  120 kept, the oldest dropped), as an image (`data:image/svg+xml`) decoded off the main path. Their code (the builder
  and the export's renderer) stays out of the editor's first load: it is fetched once the page is idle
  (`conceptPreviews` in `lib/editor-deferred-code.ts`, with the editor's other surfaces) or on the gallery's first
  opening, whichever comes first, a card showing its glyph until it is in. Drawing all nine cold
  stays inside a 150 ms CPU budget on the slowest runner and a warm reopen inside 5 ms
  (`apps/editor/lib/diagram-previews.test.ts`); in practice a few milliseconds.
- **One search** (placeholder "Search…", accessible name "Search concept graphics") looks through every group; its
  hits come in labelled groups in the rail's order, and a miss says "No concept graphics match". It reports
  `UI`/`Searched`/`DiagramSearch` once per opening; picking a group reports `UI`/`Opened`/`DiagramGroup` (the same
  events as livediagram's Diagrams gallery).
- **The footer** names the pointed-at card, its line and what a press does, and says the flyout's hint while nothing
  is pointed at.
- **Press, drag and the keyboard as before**: a press arms the graphic (pressed again, puts it down), a drag carries
  it onto the canvas with the canvas ghost, a card is named as it reads and described by what a press does, and the
  arrow keys walk the cards. Opened from the keyboard, the focus goes to the search.
- On the category bar its flyout is the two panes at 45rem (wider than a catalogue's 37.5rem) so the pictures read;
  the pane is as tall as its tallest group, up to the room the flyout has. Its tiles stay the category's everywhere
  else: Search lists them, and the Palette panel browses the same gallery.

Built once in `../packages/workbench/src/components/palette/DiagramsGalleryTab.tsx` (the gallery and its cards, over
`PreviewGalleryTab`; the Concepts groups, names and on-demand pictures in `createConceptsGalleryTab`, which every
editor with this category binds), with its pictures' cache in `diagram-previews.ts` and the look in `preview-look.tsx`
beside it. This editor only binds it, in `apps/editor/components/palette/DiagramsCategoryTab.tsx`, to its browse, tiles and
pictures (`apps/editor/lib/diagram-previews.ts`, its own builder and renderer); the canvas host gives the look
(`diagram-preview-look.tsx`).

## Rows, not tiles, for most categories

Write, Data, Components, Media and Devices render as **rows with a one-line blurb**, not as the
icon-over-caption grid.

The rule is whether the picture explains the thing, and only three categories pass it: **Shapes**, **Icons** and
**Stickers**, where the glyph IS the answer; Concepts fails it, so it shows each graphic itself rather than its glyph
(above). A square tile explains a square. A donut does not explain "how far along
something is", a miniature thumbnail shows a composite's arrangement but not its job, six device outlines are six grey
rectangles of slightly different proportions, and two picture frames at 18px do not distinguish an image from an
avatar.

`palette-tile-defs.test.tsx` requires a blurb on every tile in every row-rendered section, so a new one can't ship as
a bare row.

## No User element

There is no actor / stick-figure tile in the palette or the "Add to canvas" search catalogue, and no `actor` shape
kind in the model, the renderer or the wire schema, nor the other flowchart-only kinds.

## The body scrolls when it has to

A long category (Components runs to ten rows) must not run off the bottom of a short window. The panel body's height
is capped at the space between its top edge and the bottom chrome (the zoom dock and the tab bar, both measured
rather than assumed, since the dock hides in Zen mode), and only then does it scroll. A category that fits shows no scrollbar and still animates its height on switch.

## Searching across the categories

Every element is one click away but spread over ten categories, so "where does Checklist live" needs an answer that
isn't "open each one". The editor's **Search** panel answers it: it searches every tile by
caption, label, blurb and description, and picking a result arms the same placement the palette uses
([Canvas and palette](../008-canvas/canvas-and-palette.md)). The Icons and Stickers tabs still search their own
catalogues ([Browsing the palette by category](palette-category-browse.md)).

## The picker unfolds from its trigger

A palette dropdown's menu (`PaletteDropdown`, the selection mode) takes the corner its trigger sits at as its
`transform-origin`: top-left for a left-aligned menu, top-right for a right-aligned one, and the bottom corners when
a menu flips up. One direction-agnostic keyframe scales uniformly out of that origin, rather than a `scaleY`-only
pair: squashing the Y axis on top of a corner origin read as a blind coming down rather than a menu growing out of a
button.

## Help centre addresses

The data articles live under `/help/palette/tools/data-elements/`. Those are a documentation hierarchy, not a mirror
of the palette's, and moving them would break every existing link for a cosmetic match. The article copy names the
Data category.

## The Structure band

Concepts, Components and Devices sit in their own band above Decorate.

All three are things you lay a page OUT with rather than draw on it: the concept graphics, the ready-made page
composites, the device frames a screenshot sits inside. Arranging a page comes before dressing it, which is the order
the bands read in: Common, Structure, Decorate, Dynamic.

The category array must stay sorted by band: the category bar renders it straight through and groups under the
headings without sorting, so a misplaced entry appears under the wrong one.

## Group counts are a badge

A collapsible group shows its tile count as a badge beside the title, not folded into the blurb. Making the reader
parse a sentence to learn a quantity left the blurb unable to simply say what the group is for.

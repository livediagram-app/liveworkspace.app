# Palette top-level categories and bands

## What

A flattening of the palette's category structure.

The strip shows its categories as a **category bar**, each opening a flyout of its tiles, with one-word names
([Toolbar layout](../007-editor/toolbar-layout.md#the-category-bar)). The bands below are the bar's dividers.

liveknowledge's strip is one layout (`PALETTE_LAYOUT`, `components/palette/palette-layouts.ts`): what a drawing on a
knowledgebase page is drawn with ([The page surface](../030-knowledgebase/page-surface.md)). It offers four
categories:

- **Shapes**: the shapes.
- **Write**: the wordy elements. The text styles (Title, Subtitle, Heading, Subheading, Paragraph, Quote;
  [Canvas and palette](../008-canvas/canvas-and-palette.md#text-element) "Text styles"), then the Sticky Note and the
  Pointer Note.
- **Concepts**: the concept graphics ([Concept graphics](../009-elements/concept-graphics.md)), then the Sankey.
- **Icons**: the single-colour glyphs, with the stickers as its **Stickers** side.

**There is no Tools tab.** Each group is a top-level category of its own. There is no User / actor tile (see below).

Pictures, charts, tables, embeds, to-do lists and code are the writing's own, added from the slash menu
([Article pages](../007-editor/article-pages.md)), not from the palette. The fork's Components, Library, Media and Data
categories went with its design and slide palettes ([Not in liveknowledge](../002-project-scope/not-in-liveknowledge.md));
their tiles stay in the shared tile definitions for the editors that offer them, and an element of theirs that arrives
in a livedocuments JSON import still draws and edits.

**The category bar has bands**, the way the canvas-tool dropdown got them
([Tile grids for the palette dropdowns](../004-interface-design/dropdown-tile-grid.md)):

| Band          | Categories                |
| ------------- | ------------------------- |
| **Common**    | Shapes, Write             |
| **Structure** | Concepts, with the Sankey |
| **Decorate**  | Icons (with the stickers) |

## Why top-level

A group inside a Tools tab would mean two levels of navigation before you saw a tile: open Tools, then open the
category. That is the right cost for "which of the twenty tools is the polygon one" and the wrong cost for a set you
go to deliberately.

## No Popular

There is no Popular category, a pick of tiles from across the others
([Toolbar layout](../007-editor/toolbar-layout.md#what-is-on-it) "No Popular"): with every category one press away
on the bar, a pick from across them adds nothing. Every tile sits in exactly one category.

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
- **In the tab's look and the viewer's half**: the knowledgebase's theme (a tab has none of its own,
  [Knowledgebase Style](../030-knowledgebase/page-surface.md)) filling each colour the graphic leaves unset, in this
  viewer's appearance, and the tab's type, on the page's ground (white in light, the dark chrome's ground in dark),
  as the page draws its drawings.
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

Write renders as **rows with a one-line blurb**, not as the icon-over-caption grid; Concepts shows each graphic
itself, as a gallery of previews (above).

The rule is whether the picture explains the thing, and only **Shapes** and **Icons** (with its Stickers) pass it,
where the glyph IS the answer. A square tile explains a square; a concept graphic's glyph does not say what lands, so
its category shows the graphic itself (above).

`palette-tile-defs.test.tsx` requires a blurb on every tile in every row-rendered section, so a new one can't ship as
a bare row.

## No User element

There is no actor / stick-figure tile in the palette or the "Add to canvas" search catalogue, and no `actor` shape
kind in the model, the renderer or the wire schema, nor the other flowchart-only kinds.

## The body scrolls when it has to

A long category must not run off the bottom of a short window. The panel body's height is capped at the space between
its top edge and the bottom chrome (measured rather than assumed, since it hides in Zen mode), and only then does it
scroll. A category that fits shows no scrollbar and still animates its height on switch.

## Searching across the categories

The editor's **Search** panel answers "where does this tile live": it searches every tile of the layout by caption,
label, blurb and description, and picking a result arms the same placement the palette uses
([Canvas and palette](../008-canvas/canvas-and-palette.md)). The Icons category's four sides still search their own
catalogues ([Browsing the palette by category](palette-category-browse.md)).

## The picker unfolds from its trigger

A palette dropdown's menu (`PaletteDropdown`, the selection mode) takes the corner its trigger sits at as its
`transform-origin`: top-left for a left-aligned menu, top-right for a right-aligned one, and the bottom corners when
a menu flips up. One direction-agnostic keyframe scales uniformly out of that origin, rather than a `scaleY`-only
pair: squashing the Y axis on top of a corner origin read as a blind coming down rather than a menu growing out of a
button.

## The Structure band

Concepts sits in its own band above Decorate: the concept graphics are something you lay a drawing OUT with rather
than draw on it, and arranging comes before dressing, which is the order the bands read in: Common, Structure,
Decorate.

The category array must stay sorted by band: the category bar renders it straight through and groups under the
headings without sorting, so a misplaced entry appears under the wrong one.

## Group counts are a badge

A collapsible group shows its tile count as a badge beside the title, not folded into the blurb. Making the reader
parse a sentence to learn a quantity left the blurb unable to simply say what the group is for.

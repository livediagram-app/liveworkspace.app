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

## Rows, not tiles, for most categories

Write and Concepts render as **rows with a one-line blurb**, not as the icon-over-caption grid.

The rule is whether the picture explains the thing, and only **Shapes** and **Icons** (with its Stickers) pass it,
where the glyph IS the answer. A square tile explains a square; a miniature of a concept graphic shows its arrangement
but not its job.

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

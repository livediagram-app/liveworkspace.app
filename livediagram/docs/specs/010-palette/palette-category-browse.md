# Browsing the palette by category

Status: shipped

## What

The Icons category's sides (Icons, Tech, Brands, Stickers) browse the same way the Tools tab does: a grid of
category tiles, click one to open it, a breadcrumb back, and a search box that
cuts across every category at once.

Those two tabs have no category **filter dropdowns** and no "All" entry.

## Why

All three tabs hold a catalogue too big for one screen: Tools has ~25 tiles,
Icons 183 glyphs, Technology a few dozen brand marks, and all three were
answering that in different ways. Tools drilled in ([Canvas and palette](../008-canvas/canvas-and-palette.md) "Sub-categories");
Icons and Technology showed a flat scroll behind a dropdown.

The dropdown made the catalogue's own structure invisible. That there **is** a
People set, a Furniture set, an Emoji set is the single most useful thing to
know when you don't have a name in mind, and it sat inside a control you had to
open to read. The default view was instead a wall of 183 glyphs you scrolled.

Category tiles put that structure on the first screen, and each tile carries the
category's **first glyph** as its artwork, so a category looks like what it
holds, and no separate icon set can drift from the contents.

## No descriptions on Icons / Technology

Tool categories get a hover card describing what's inside ("Blocks: code blocks,
checklists, …"), because the label alone doesn't answer "is the thing I want in
here?".

"People", "Arrows", "AWS" and "Azure" already answer it. A hover card that restates
the label under the glyph is a delay in exchange for nothing, so `description`
on a category is now optional and those two tabs omit it: no hover card renders at
all.

## Search is never narrowed

Search runs over the **whole** catalogue, not the open category. The old
dropdown filtered first and searched within, so a search from the "People"
filter silently missed every match elsewhere. With browsing and searching now
two separate ways in, filtering one by the other would be the same trap with
better scenery.

A non-empty query replaces the whole navigation with one flat grid of hits:
the breadcrumb would be lying about where the results came from.

## Two panes in the category bar's flyouts

On the category bar ([Toolbar layout](../007-editor/toolbar-layout.md#the-category-bar)), Icons, Stickers, Technology
and Session browse as **two panes** instead of the drill-in: the groups down a rail on the left (each its glyph,
name and count badge, the open one raised with a brand edge), the open group's entries on the right under a sticky
heading, and the search across the top. There is no breadcrumb and no grid of group tiles: every group is in view
and one press away, so there is nothing to back out of. It opens on the first group, and after that on the one it
was left on, for the page load (`BrowseMemory`, keyed by the browse's root); the query is not kept. Search is never
narrowed, as above: a query replaces the right pane with "Results for “…”" across every group.

**Every group's name reads in full** (Work Tracker 1960, owner 2026-12-18: "the categories for brands cut off, make
them fit"). A name too long for the rail's 188 px
wraps onto a second line and its row grows to hold it; it is never clipped to one line with an ellipsis. The pane's
sticky heading wraps the same way where the pane is narrow. A phone's chip is as wide as its name, the row scrolling
sideways. This holds in every rail the browse draws: the Icons gallery's sides (Icons, Tech, Brands, Stickers), Shapes,
Diagrams and Session, in every editor that shares `PaletteCategoryRail`.

**On a phone** (under 640 px) the rail would take half the flyout and squeeze the entries into three narrow columns
whose names cut off ("Dynam…", "API Gat…"), so the groups run instead as a **row of chips** across the top, under
the search, scrolled sideways with the open one scrolled into view, and the entries take the flyout's full width. Each
chip keeps its glyph, name and count; the open one is raised as on the rail, without the rail's edge. A list row's
shortcut key is hidden on a touch screen (a coarse primary pointer), as a tile's already is: there is no key to press.

**Groups under headings.** A host may file its groups under sections (a group's `section`: an id, a name and a
glyph), as livesites's Connected gallery files its kinds under the app each reads (Thomas, 2026-12-29: "sub
categorise by app in the popover"). The rail draws a section's quiet heading, its glyph and name in small muted
type, above its first group; a section's groups sit together, in the host's order. A search's result groups keep the
heading of the section each is in, so the rail reads the same while searching. On a phone the heading is a quiet
label in the chip row, before its first chip. A browse with no sections draws no headings.

**One rule under the search.** In a category bar flyout the header (glyph, name, line) and the rail's search read as
one block: the header draws no hairline of its own above the search, and the one rule is the search row's, between it
and the panes (Thomas, 2026-12-29: "double seperator inside"). The search sits evenly between the header's line and
the rule, the same space above it as below. A flyout with no rail under its header keeps the header's rule.

`PaletteCategoryBrowser` draws either: the flyout sets `BrowseLayoutContext` to `rail` (`PaletteCategoryRail`), and
every other host keeps the drill-in grid.

## One implementation

`components/palette/PaletteCategoryBrowser.tsx` owns the navigation for all
three tabs: search box, category grid, breadcrumb, open-category body, empty and
loading states. Tabs supply their catalogue, their search function and their
tile rendering; nothing about a glyph, a tool tile or a brand mark leaks into
it.

`ToolsBreadcrumb` takes a `root` label so it reads "Icons › People" rather than
always "Tools ›".

## Every icon must be in a category

Without an "All" filter, an icon in no category is an icon nobody can reach
except by guessing its name into the search box. `../packages/workbench/src/lib/icons.test.ts` asserts
that every catalogue entry belongs to exactly one `ICON_CATEGORIES` entry, so
adding a glyph without filing it fails the suite rather than quietly hiding it.

## Telemetry

Both tabs emit the pair the Tools tab already did ([Telemetry + public transparency dashboard](../017-telemetry/telemetry.md)): `UI·Opened` with
`IconGroup` / `TechGroup` when a category opens, and one `UI·Searched` per mount
with `IconSearch` / `TechSearch` on the first keystroke. Which categories people
open, versus whether they skip straight to search, is the whole question this
change was meant to answer.

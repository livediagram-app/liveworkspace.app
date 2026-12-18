# Palette top-level categories and bands

Status: shipped

## What

A flattening of the palette's category structure.

In Diagram and Workshop the strip now shows these categories as a **category bar**, each opening a
flyout of its tiles, with no Popular, names that say what is inside, Text and Draw apart, and Workshop's session tools gathered
into Session ([Toolbar layout](../007-editor/toolbar-layout.md#the-category-bar)). The bands below are the bar's
dividers there.

This is the category catalogue and each category's **default** tiles. Which
categories a palette offers, under what names and holding which tiles, is now
per editor mode: see [Editor modes, "The palette per
mode"](../007-editor/editor-modes.md#the-palette-per-mode).

**There is no Tools tab.** Every tool group is a top-level palette category of its own.

The full set, in band order: **Popular**, then **Shapes / Write / Draw /
Devices**, then **Icons / Stickers / Technology / Media / Components**, then
**Data / Collaborate**. (Stickers joined the Decorate band later, in
[Stickers](stickers.md), and later still became the Icons category's Stickers side, and Devices left the
categories for Search (owner, 2026-11-15); a first Collaborate category was merged into Behaviours later
still, and Behaviours was then renamed Collaborate; see below.)

Where things landed, for anything that moved:

| Moved                           | To              |
| ------------------------------- | --------------- |
| Code Block, Checklist, Timeline | **Components**  |
| Table                           | **Data**        |
| Annotation                      | **Write**       |
| Frame                           | **Draw**        |
| Image, Avatar                   | **Media** (new) |

The **Blocks** and **Structure** groups emptied out and were deleted; **Write &
Draw** split into **Write** (the wordy elements) and **Draw** (the gesture
tools plus Frame). The **User / actor** tile was deleted outright; see below.

**The category dropdown gets bands**, the way the canvas-tool dropdown got them
([Tile grids for the palette dropdowns](../004-interface-design/dropdown-tile-grid.md)):

| Band            | Categories                                                                                                                                                                                                                                                             |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| _(no heading)_  | Popular, full width                                                                                                                                                                                                                                                    |
| **Common**      | Shapes, My shapes (the Library, once it holds an item; else only with a [shape library](../013-workspace/shape-libraries.md) to place), Text, Draw                                                                                                                     |
| **Structure**   | Diagrams (Diagram; [Concept graphics](../009-elements/concept-graphics.md) among them), Containers (Diagram, Workshop), Event Storming (on an event-storming board only); Components is in the catalogue but on no mode's strip, and the device frames are Search only |
| **Decorate**    | Icons (with its Icons, Tech, Brands and Stickers sides), Media                                                                                                                                                                                                         |
| **Dynamic**     | Data (Workshop)                                                                                                                                                                                                                                                        |
| **Collaborate** | Ask, Tools, Record, React, Selection Mode, Navigate ([Workshop](../012-collaboration/workshop-mode.md#the-palette) only)                                                                                                                                               |

## Names that say what is inside

First-run testing found the bar's names did not say what they held: **Concepts** hid the mind nodes, org charts,
flowcharts and the Sankey, some of the product's most distinctive elements, behind a word a newcomer would not try;
**Layout** and **Write** were vague; and **Draw** named both a category and a mode of the switch beside the strip. Each
category is now named for its contents, as few words as that takes (Work Tracker 1641). A name shows once on screen.
Draw came back (Work Tracker 1921, owner 2026-12-18: "there's a category called pen, it really should be called
draw"): the mode switch's chip names the mode in use, and the bar shows only in Diagram and Workshop, so the category's
Draw never sits beside the mode's; where a line names both it says which ("the Draw category", "Draw mode"). The category ids, which persist in the strip's state, palette layouts and
telemetry, are unchanged; only the label, the blurb and the group names move.

| Was (id)              | Now                          | Why                                                                                                                                                                                       |
| --------------------- | ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Concepts (`concepts`) | **Diagrams**                 | It holds the diagrams: the structures that grow as you type, then the layers, funnels, cycles and the Sankey                                                                              |
| Layout (`layout`)     | **Containers**               | Lanes, frames, stacks, boundaries and tables lead it, with the parts and pictures that go in them                                                                                         |
| Write (`write`)       | **Text**                     | Text, pages, notes and comments: the words                                                                                                                                                |
| Draw (`draw`)         | **Pen**, then **Draw** again | The pens, highlighter, polygon and arrows: what a stroke makes. Named Pen to stay clear of Draw mode, then Draw again at the owner's word (Work Tracker 1921); "pen" stays a search alias |
| Tech (`technology`)   | **Tech**                     | Kept, then folded into Icons as its Tech side (Work Tracker 1910); the id opens Icons on that side                                                                                        |
| Diagrams (`diagrams`) | **C4 model**                 | The unused C4 catalogue category gave its name up so Diagrams is one place                                                                                                                |

Flyout groups that would repeat their category's name are renamed with it: Diagrams opens with **Structures**
(was Diagrams), Containers' first group is **Grouping** (was Containers), and Text's first group is **Words** (was Text).
The Diagrams flyout's header and one-line description say what it holds (mind maps, flowcharts, pyramids, funnels and more,
each one element). **The old names stay as search aliases** (`aliases` on the category): typing "concepts", "smart
diagrams", "layout", "write", "pen" or "tech" in the Toolbar strip's Search still finds the tiles, and the Tech
marks, those categories hold ("tech icons" finds the Tech marks too).

**It must fit.** The bar shows its names while the strip, named, fits the room ([Toolbar layout](../007-editor/toolbar-layout.md#the-category-bar)),
and on a phone it always does and swipes. The new names are measured at the narrowest width the bar still names its
categories, and at the phone's, with no label cut.

## Why flatten

Every one of these was a group inside Tools, which meant two levels of
navigation before you saw a tile: open Tools, then open the category. That is
the right cost for "which of the twenty tools is the polygon one" and the wrong
cost for a set you go to deliberately.

It hurt Behaviour most. Selection Mode buttons, Session buttons,
Reveal zones and Pickers ([Selection Mode button](../009-elements/mode-button.md) to [Picker](../012-collaboration/picker.md)) are the palette's newest
elements and the ones a user is least likely to know exist. Burying them two
levels down is where a new feature goes to hide.

Data had been standalone before and was folded into Tools when the drill-in
landed; six charts sitting behind a category tile turned out to be the same
mistake in a smaller way.

## Why Popular has no band

Popular is not a _kind_ of thing: it draws from every category at once. Filing it under "Common" would
claim a peer relationship with Shapes and Write that it does not have.

So it sits **full width above the first heading**, with no band of its own. The
grid has a `fullWidth` option for this, and it lays its glyph beside the
label rather than above it.

## Shapes and Icons are galleries

Two categories are galleries with sides rather than lists of tiles (Work Tracker 1910, 1918): **Icons** (Icons, Tech,
Brands, Stickers) and **Shapes** (**Basic**, **Flowchart**, **BPMN** (Diagram mode) and **Other**). Shapes lists its sides down a left rail, each with
its glyph, name and count, on the rail shell the Icons and Diagrams galleries share (Work Tracker 1956: never a
segmented control or a row of badges across the top), with a footer naming the shape under the pointer; Icons picks
its side from a Browse dropdown beside its search. Each opens on the side last
used on this device, and searches every side at once, its results in labelled groups in the rail's order
([Canvas and palette](../008-canvas/canvas-and-palette.md), "Shapes category" and "Icons category"). A Shapes tile
keeps its id on its side, so a layout, Popular or a preset that names it still finds it.

## Diagrams is a gallery of previews

**Diagrams** (Diagram mode) is a gallery too (Work Tracker 1922, owner 2026-12-18: "make sure that they aren't just
showing an icon, but an actual representation of what I would get"), but of pictures rather than glyphs: a diagram's
glyph does not say what lands, so each item shows the diagram itself. Built as the design review's Option 1, **Two-Up
Cards** (resolved 2026-12-18; runners-up: one scroll three across, too small to read Chevrons, Timeline or Sankey; and
preview rows, the most words and fewest diagrams per screen).

- **Groups down the rail.** The category's four groups, **Structures** (Mind Node, Org Chart, Flowchart, Sequence),
  **Layers** (Layer Stack, Pyramid, Onion), **Process** (Funnel, Chevrons, Timeline, Sankey) and **Relationships**
  (Cycle, Hub and Spoke), are the two-pane browse's rail, each its glyph (the Mind Node's, Pyramid's, Chevrons' and Hub
  and Spoke's), name and count; on a phone they are the browse's row of chips that swipes. One group shows at a time.
  It opens on **Structures** the first time, then on the group last opened, remembered per person in this browser
  (`palette:diagrams-group`, read and written inside try/catch as the Shapes side is), in every palette.
- **Cards two across**, in the layout's order: each card is a **preview** on a scrap of the canvas (its plate at least
  136px tall, 112px on a phone, the canvas colour behind the picture), then the diagram's name (with its key cap where
  it has one) and its one-line blurb under it. The picture **fills its plate**: a hairline of canvas round it (6
  canvas units) and scaled up or down to the plate's width or height, so its labels are drawn as big as the plate
  allows. A **big strip** (a picture at least 480 units wide and two and a half times as wide as tall: Chevrons and
  Timeline, and the grown Org Chart) takes a row of its own at twice the size, and the next two cards pair up beside each other rather than
  leave a gap (the arrow keys go by position, so they follow). Hover lifts a card a pixel with a shadow (no lift with reduced motion); the armed one is
  ringed in the brand colour; the focus ring is the shared one.
- **The preview is exactly what the card places**: the element a tap on the canvas lands, built by the same builders
  (`buildDrawnBoxed` for a shape and its preset, `buildDrawnComponent` for the Flowchart's first step, then the
  preset's own colours), with their default rows, labels, values, arrows and colours, drawn by the export's headless
  renderer (`renderElementsToSvg`). A builder's change shows in its card at once; the two cannot drift. The person's
  remembered style is not applied: it is theirs, not the card's.
- **A structure shows itself grown** (Work Tracker 1958, owner 2026-12-18: "you need to show what it looks like with
  several nodes, otherwise they all just show a box"). Three tiles place the first node of a structure that grows as
  you type, so their tap alone draws one lone box: **Mind Node**, **Org Chart** and **Flowchart**. Their cards show a
  small sample grown from that first node by the same growth an editor's Tab runs (`planMindGrowth` with
  `dressMindNode` and `dressMindConnector`; `planFlowchartStep` with `dressFlowchartStep` and
  `dressFlowchartConnector`), in the tab's flow, spacing and colours:
  - Mind Node: a centre ("Launch plan") with four branches (Goals, Team, Budget, Risks), in the tree flow a new map
    starts in.
  - Org Chart: Ana Kim, Head of Engineering, over three reports (Sam Lee, Design Lead; Priya Shah, Platform Lead;
    Tom Reed, Product Lead), in the downward flow and the person look. Three people across is a big strip, so its
    card takes a row of its own.
  - Flowchart: Start, then the decision In stock?, whose Yes and No exits lead to Ship it and Reorder (three ranks,
    so its labels still read on the card's plate).
    The other ten tiles already place a whole graphic (Sequence its lifelines and messages, Timeline its milestones, the
    Layers, Process and Relationships graphics their rows) and show exactly that. What a tap places does not change:
    only the card's picture is grown.
- **In the tab's look and the viewer's half**: the active tab's scheme, canvas, type and finish, each colour the
  scheme painted redrawn in this viewer's appearance, on the backdrop the canvas paints (light on a light canvas, dark
  on a dark one), as the canvas draws the tab.
- **Fast to open**: each preview is drawn once per tile, look and appearance and then kept for the session (at most
  120 kept, the oldest dropped), as an image (`data:image/svg+xml`), decoded off the main path. Drawing all thirteen
  cold takes a few milliseconds; opening the category costs a few milliseconds more of render than its old list of
  thirteen cards (measured on the PR), the cost of laying out every group unseen to size the pane (below).
- **One search** (placeholder "Search…", accessible name "Search diagrams") looks through every group, by name first
  and then its words; its hits come in labelled groups in the rail's order, the rail listing those groups with their
  counts, and a miss says "No diagrams match" with every group left in the rail, dimmed at 0. It reports `UI`/`Searched`/`DiagramSearch` once per opening; picking a
  group reports `UI`/`Opened`/`DiagramGroup`.
- **The footer** names the pointed-at card, its line and what a press does ("Tiers in a triangle. Click, then click
  to drop or drag to draw."), and says the flyout's hint while nothing is pointed at; a new group or search clears it.
- **Press, drag and the keyboard as before**: a press arms the diagram (pressed again, puts it down), a drag carries it
  onto the canvas with the canvas ghost (the Flowchart, which arms only, as its tile always has), a card is named as it
  reads and described by what a press does, and the arrow keys walk the cards. Opened from the keyboard, the focus
  goes to the search, as in the Icons and Shapes galleries.
- On the category bar its flyout is the two panes, wider than a catalogue's (45rem, not 37.5rem) so the pictures read.
  **The pane is as tall as its tallest group** (each group laid out plainly, without its strips, unseen and measured),
  up to the room the flyout has under the popover's cap (100dvh less 14rem, less its header, search and footer; on a
  phone, less the chips too), so switching group or searching never moves the footer and the gallery uses the height
  it is allowed, on a phone as on a desktop. A group shorter than that stretches its cards to fill the pane (bigger
  pictures, no blank under them); one taller scrolls (Process, its two strips each a row). Its tiles stay the category's everywhere else: Search lists them, and a palette without the
  bar browses the same gallery.

Built once in `../packages/workbench/src/components/palette/PreviewGalleryTab.tsx` (the gallery, its cards and
footer), with this editor's groups, cards and previews in `apps/editor/components/palette/DiagramsCategoryTab.tsx` and
`apps/editor/lib/diagram-previews.ts`; the canvas host gives the tab's look (`diagram-preview-look.tsx`).

## Rows, not tiles, for most categories

Write, Draw, Collaborate, Data, Components, Concepts, Media and Devices render as **rows
with a one-line blurb**, not as the icon-over-caption grid.

The rule is whether the picture explains the thing, and only four categories
pass it: **Shapes**, **Icons**, **Stickers** and **Technology**, where the
glyph IS the answer. Diagrams (Concepts) fails it, so it shows each diagram itself rather than its glyph (above). A square tile explains a square. A cursor-on-a-target does not explain
a Picker, a donut does not explain "how far along something is", a wireframe
thumbnail shows a composite's arrangement but not its job, six device outlines
are six grey rectangles of slightly different proportions, and two picture
frames at 18px do not distinguish an image from an avatar.

`palette-tile-defs.test.tsx` requires a blurb on every tile in every
row-rendered section, so a new one can't ship as a bare row.

## No User element

There is no actor / stick-figure tile in the palette or the "Add to canvas" search catalogue: nothing creates one.

The `actor` **shape kind is kept** in the model, the renderer and the wire schema: removing it would coerce every
existing actor element to a square on next load (`coerceShape`'s fallback), silent data loss, and would break API
and MCP callers. So it renders wherever one exists, and nothing adds one.

## The body scrolls when it has to

A long category (Components runs to ten rows) must not run off the bottom of a
short window. The panel body's height is
capped at the space between its top edge and the bottom chrome: the zoom dock
and the tab bar, both measured rather than assumed, since the dock hides in Zen
mode, and only then does it scroll. A category that fits shows no scrollbar
and still animates its height on switch.

## Searching across the categories

Flattening put every element one click away but spread them over ten
categories, so "where does Checklist live now" needed an answer that isn't
"open each one". The editor's **Search** panel answers it: it searches every tile by caption,
label, blurb and description, and picking a result arms the same placement the
palette uses ([Canvas and palette](../008-canvas/canvas-and-palette.md)). The
Icons category's one search still looks through its own four catalogues
([Browsing the palette by category](palette-category-browse.md)).

## The pickers unfold from their trigger

Both palette dropdowns grew from their own centre-top, which made opening the
canvas-tool picker and the category picker look identical: the one thing the
animation exists to distinguish.

The menu's `transform-origin` is now the corner its trigger sits at: top-left
for the left-aligned canvas-tool picker, top-right for the right-aligned
category picker (and the bottom corners when a menu flips up). One
direction-agnostic keyframe scales uniformly out of that origin, replacing the
old `scaleY`-only pair: squashing the Y axis on top of a corner origin read as
a blind coming down rather than a menu growing out of a button.

## What did not move

The help centre's URLs. The data articles still live under
`/help/palette/tools/data-elements/`, and the Behaviour ones under
`/help/palette/tools/`. Those are a documentation hierarchy, not a mirror of
the palette's, and moving them would break every existing link for a cosmetic
match. The article **copy** was updated, since a reader sent to the Tools tab
looking for a chart would not find one.

The same call was made when **Collaborate merged into Behaviours**: its seven
articles keep their `/help/palette/collaborate/` URLs and their parent page,
and only the copy changed: it now says where the elements actually live and
which two groups they are. A rename that broke seven live links to say
"Behaviours" in a path would be a cosmetic match bought with real breakage.

## Collaborate: one category, fully grouped

**Collaborate is Workshop's, as six categories.** Only Workshop's layout ([Workshop mode](../012-collaboration/workshop-mode.md#the-palette)) offers the Collaborate elements, and it offers each group below as its
own category in a **Collaborate** band of its own (`collab-ask`, `collab-tools`, `collab-record`, `collab-react`,
`collab-mode`, `collab-navigate`), with no parent category; five of them sit behind the bar's Session category
([Toolbar layout](../007-editor/toolbar-layout.md)). Diagram
keeps only the Comment panel and the Action card, in its Write category. Search still finds every
Collaborate tile from any mode.

**Named Collaborate.** The category is what you open to run a session with the room, and "Collaborate" names that
job. The internal id is `behaviour` (persisted in the strip's state, palette layouts and telemetry types such as
`BehaviourSearch`), and the help article is at `/help/palette/behaviour/`. No group is called Collaborate, so the
name is not repeated one level down.

**One category, one test**: **does this element's content arrive at runtime rather than being drawn by the
author?** Pressing something that acts on your session and the canvas collecting an answer from everybody are
both what you reach for while running a session, so they are one category ([The Done check](../012-collaboration/done-check.md)
is filed with the estimate card, not apart from it).

| Group              | Holds                                                                                                                                                          |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Ask**            | the three estimate scales, Quiz, Temperature, Idea box, Dot vote, Poll                                                                                         |
| **Tools**          | Reveal, Done, Picker, Timer                                                                                                                                    |
| **Record**         | Comment panel, Agenda, Decision record, Roll call                                                                                                              |
| **Reactions**      | the five pads                                                                                                                                                  |
| **Selection Mode** | one button per mode (7)                                                                                                                                        |
| **Navigate**       | Bring Focus, Link card (the Portal, the furniture, Fence and Avatar Pad moved to livehuddle, [Not in livediagram](../002-project-scope/not-in-livediagram.md)) |

**There is no Session group**: a group named after the machinery rather than the job. A poll and a dot vote ARE
asking the room, so they sit with the estimate card and the temperature check, where somebody wanting to put a
question to everybody looks; a timer is facilitation, so it sits with the Reveal, the Done check and the Picker.

They remain one shape kind with a `session` config ([Session button](../012-collaboration/session-button.md)):
this is a palette grouping, not a model change.

The **Comment panel** is in **Record**: a comment thread is a thing you leave behind on the canvas for somebody to
find later, which is exactly what the agenda, the decision record and the roll call are. Every tile is in a group.

Order is **room-first**: the three groups a facilitator opens mid-session come
before the three you set up once and forget.

Data-side, the Collaborate tiles are `section: 'tools'` with `toolGroup: 'behaviour'`, so `tilesForCategory` and
the tab body need no special case.

The grouping is by **what the element does with the room**, not by what it
looks like. That is the same rule that produced the Build category ([The Build palette category](build-category.md)),
and it is why Bring Focus sits with the Link card (both take you somewhere:
one spot on the canvas, the page itself) rather than with Reveal
(which the facilitator drives). The Link card came here from Components, which
groups by what a thing looks like: a ready-made composite you recolour and
retitle. A link card is neither composite nor decoration, so it read as filler
in that category and as an obvious member of this one.

Three kinds were split into a tile per variant at the same time, on the
[More than YouTube](../009-elements/embed-providers.md) pattern: selection modes, session tools, reactions, and estimate
scales. In every case the variant IS the decision: you know which mode, which
tool, which scale before you reach for the palette, so placing a default and
then reconfiguring it was two steps for something already settled. They remain
one shape kind each with a mode field; the choice rides the draw intent.

## The Structure band

Build, Components and Devices sit in their own band above Decorate.

All three are things you lay a canvas OUT with rather than draw on it: Build's
containers, the ready-made page composites, the device frames a wireframe sits
inside. Arranging a canvas comes before dressing it, which is the order the
bands now read in: Common, Structure, Decorate, Dynamic.

The category array must stay sorted by band: the category picker renders it
straight through and groups under the headings without sorting, so a
misplaced entry appears under the wrong one.

## Group counts are a badge

A collapsible group shows its tile count as a badge beside the title, not
folded into the blurb. "5 ways to celebrate on the board" made the reader
parse a sentence to learn a quantity, and left the blurb unable to simply say
what the group is for ("React on the canvas").

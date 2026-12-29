# Palette top-level categories and bands

Status: shipped

## What

A flattening of the palette's category structure.

In Diagram and Workshop the strip now shows these categories as a **category bar**, each opening a
flyout of its tiles, with no Popular, names that say what is inside, Text and Draw apart, and Workshop's Collaborate
categories gathered into Facilitate ([Toolbar layout](../007-editor/toolbar-layout.md#the-category-bar)). The bands below are the bar's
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
| **Collaborate** | Polls & Votes, Tools, Record, React, Selection Mode, Navigate ([Workshop](../012-collaboration/workshop-mode.md#the-palette) only)                                                                                                                                     |

## Names that say what is inside

First-run testing found the bar's names did not say what they held: **Concepts** hid the mind nodes, org charts,
flowcharts and the Sankey, some of the product's most distinctive elements, behind a word a newcomer would not try;
**Layout** and **Write** were vague; and **Draw** named both a category and a mode of the switch beside the strip. Each
category is now named for its contents, as few words as that takes (Work Tracker 1641). A name shows once on screen.
Draw came back (Work Tracker 1921, owner 2026-12-18: "there's a category called pen, it really should be called
draw"): the mode switch's chip names the mode in use, and the bar shows only in Diagram and Workshop, so the category's
Draw never sits beside the mode's; where a line names both it says which ("the Draw category", "Draw mode"). The category ids, which persist in the strip's state, palette layouts and
telemetry, are unchanged; only the label, the blurb and the group names move.

| Was (id)              | Now                          | Why                                                                                                                                                                                                                                                  |
| --------------------- | ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Concepts (`concepts`) | **Diagrams**                 | It holds the diagrams: the structures that grow as you type, then the layers, funnels, cycles and the Sankey                                                                                                                                         |
| Layout (`layout`)     | **Containers**               | Lanes, frames, stacks, boundaries and tables lead it, with the parts and pictures that go in them                                                                                                                                                    |
| Write (`write`)       | **Text**                     | Text, pages, notes and comments: the words                                                                                                                                                                                                           |
| Draw (`draw`)         | **Pen**, then **Draw** again | The pens, highlighter and polygon: what a stroke makes (the Arrow and the Line moved to Shapes' Basic, Work Tracker 1977). Named Pen to stay clear of Draw mode, then Draw again at the owner's word (Work Tracker 1921); "pen" stays a search alias |
| Tech (`technology`)   | **Tech**                     | Kept, then folded into Icons as its Tech side (Work Tracker 1910); the id opens Icons on that side                                                                                                                                                   |
| Diagrams (`diagrams`) | **C4 model**                 | The unused C4 catalogue category gave its name up so Diagrams is one place                                                                                                                                                                           |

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
Brands, Stickers) and **Shapes**, whose groups are the common diagramming notations (below). Shapes lists its groups
down a left rail, each with its glyph, name and count, on the rail shell the Icons and Diagrams galleries share (Work
Tracker 1956: never a segmented control or a row of badges across the top), with a footer naming the shape under the
pointer; Icons picks its side from a side picker across its top, above its search (the start panel's mode switch
control; Work Tracker 1980). Each opens on the side last used on this
device, and searches every side at once, its results in labelled groups in the rail's order
([Canvas and palette](../008-canvas/canvas-and-palette.md), "Shapes category" and "Icons category"). A Shapes tile
keeps its id in every group it shows in, so a layout, Popular or a preset that names it still finds it.

### The Shapes gallery's groups

Thomas (2026-12-18, Work Tracker 1965): "Make sure that we have categories in shapes for all the common diagramming
styles like BPMN, Flowcharts, UML etc and others you see are valuable, you can duplicate shapes across these
categories if they are used by them also". So each group is a notation, and a shape a notation uses shows in its group
even when another group already has it: a square and a diamond are Basic's and the Flowchart's process and decision, a
cloud is Architecture's as well as Other's. A shape in several groups is **one tile**, the same definition and
id in each (`SHAPES_SIDE_DEFS` lists it by id), so it places, drags, tints and searches the same wherever it is
picked. A search lists each shape once, under the first group in the rail that holds it.

In the rail's order (Diagram mode; the counts are Diagram's):

| Group            | What it holds                                                                                                                                                                                                                | Count |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- |
| **Basic**        | Square, Circle, Diamond, Triangle, Hexagon, then the Arrow and the Line that join them                                                                                                                                       | 7     |
| **Flowchart**    | Stadium (start and end), Square (process), Diamond (decision), Parallelogram (input and output), Document, Cylinder (database), Trapezoid (manual step), Hexagon (preparation), Circle (connector)                           | 9     |
| **BPMN**         | Every BPMN tile: the three events, Task, User Task, Sub-Process, the three gateways, Data Object, Data Store, Pool, Message Flow, Association ([BPMN](../009-elements/bpmn.md))                                              | 14    |
| **UML**          | Class, Actor, Use Case, System (the Boundary), State, Initial, Final, Decision, Fork / Join, Sequence (the Sequence diagram), and the connectors Association, Inheritance, Realization, Dependency, Aggregation, Composition | 16    |
| **Entities**     | Entity, Attribute, Relationship, and the connectors One to One, One to Many, Many to Many, Zero or Many                                                                                                                      | 7     |
| **Architecture** | The C4 Person, Software System, Container, Component, External System and Database, then Server, Load Balancer, Queue, Web App, Phone, Internet, Cloud and the Boundary                                                      | 14    |
| **Wireframe**    | The device frames: Browser, Monitor, Laptop, Phone, Tablet, Foldable, Smartwatch                                                                                                                                             | 7     |
| **Other**        | Star, Cloud, Speech Bubble, and any Shapes tile no group claims                                                                                                                                                              | 3     |

- **Notation groups need their own shapes.** UML, Entities, Architecture, BPMN and Wireframe are
  offered only on a palette whose Shapes holds at least one of their own tiles (by id prefix: `uml:`, `erd:`,
  `arch:`, `bpmn:`, `devices:`), so a palette that borrows only their shared shapes (livedocuments,
  liveknowledge, livedesign, Workshop) never shows a group of borrowed basics. Basic, Flowchart and Other show
  wherever they hold a shape. livehuddle has no Shapes gallery and is left out.
- **New shapes are variants or icons, not new kinds.** Every new tile places an element kind the canvas, the export,
  the anchors and the agents already know, set up as the notation draws it (`applyNotationVariant`,
  `packages/document/src/notation-variants.ts`):
  - UML Class: an Entity titled `Order` with attribute and operation rows (`- id: UUID`, `+ total(): Money`); the
    entity is already the UML class box ([Entity](../009-elements/entity.md)).
  - Actor: the `actor` kind (stick figure, name beneath), which returns to the palette here (see "No User element").
  - Use Case and Attribute: a Circle stretched to an ellipse (160 by 72, 128 by 56), its aspect unlocked.
  - State: a Square with Large corners. Initial: a solid 28px dot. Final: the `final-state` bullseye at 34px.
    Decision: a 48px Diamond with no words. Fork / Join: a solid 120 by 8 bar. The sizes and the solid look are the
    ones Mermaid and PlantUML imports draw (graph authoring's `DOT_SIZE`, `FINAL_STATE_SIZE`, `BAR_THICKNESS`).
  - Relationship: a Diamond 140 by 80, its aspect unlocked.
  - Architecture's nodes (Server, Load Balancer, Queue, Web App, Phone, Internet): line-art icons from the one icon
    catalogue, placed as icon elements (glyph above an optional caption, 16 anchors like any box), drawn in its
    24-unit house style. Laptop, Switch, Firewall, Load Balancer and Queue are catalogue icons added for Work Tracker
    1965 (`laptop`, `network-switch`, `firewall`, `load-balancer`, `message-queue`), in the Icons gallery's Computing
    group.
  - Connectors: arrow tiles that arm the arrow in a notation's look (`CONNECTOR_LOOKS`), as BPMN's Message Flow
    does: Association a plain line; Inheritance a hollow triangle; Realization the same, dashed; Dependency dashed
    with an open head; Aggregation and Composition a hollow or filled diamond at the start (draw from the whole to the
    part); the ER connectors carry crow's-foot cardinality at both ends (One to One `one`/`one`, One to Many
    `one`/`many`, Many to Many `many`/`many`, Zero or Many `one`/`zero-or-many`). The heads are the canvas's own
    (`ArrowheadShape`), so nothing new is drawn.
- **The Arrow and the Line are Basic's** (Thomas, 2026-12-19, Work Tracker 1977: "In fact move Arrow and Line to Basic
  Shapes from Draw"), after the five shapes, in every editor whose palette offers them (livediagram's Diagram and
  Workshop, livedocuments' slides and pages, where the Polygon sits before them; livedesign and liveknowledge offer
  neither). They left the Draw category, which keeps the pens, the Highlighter and the Polygon. The tiles are the same
  (`tools:arrow`, `tools:line`): the same tool, tooltip and key (`A` for the Arrow, with the gallery closed too), and
  Popular, Quick Pick and Search list each once.
- **Glyphs.** Each group's rail glyph is one of its tiles: Basic's Square, Flowchart's Document, BPMN's Exclusive
  Gateway, UML's Class, Entities' Entity, Architecture's Server, Wireframe's Browser,
  Other's Star.
- **Network devices are the Icons gallery's**, not a Shapes group (Thomas, 2026-12-19, Work Tracker 1970: "Remove
  Network category from shapes, its covered by icons"). Router, Switch, Firewall, Server, Desktop, Laptop, Phone,
  Wireless, Internet and Storage are icons in the Icons gallery's Computing group, found there by the same words. A
  diagram that already holds one placed from the old Network group keeps it: those tiles placed ordinary icon
  elements (`iconId` `router`, `network-switch`, `firewall`, `server`, `monitor`, `laptop`, `smartphone`, `wifi`,
  `globe`, `hard-drive`), whose icons stay in the catalogue, so they draw, edit and export as before. A remembered
  Shapes group of `network` names no group now, so Shapes opens on Basic. Architecture keeps its Server, Phone and
  Internet as its own tiles (`arch:server`, `arch:phone`, `arch:internet`).
- **Entities** is the Entity Relationship group's name (Thomas, 2026-12-19, Work Tracker 1970: "Entity Relationships
  -> Entities"), in the rail, a search's groups and help. Its side is still `erd`, so a remembered Entity
  Relationship group opens Entities.
- **Notations left out**, judged against this list: **Org Chart** and **Mind Map** are grown, not assembled from
  shapes: their builders are the Diagrams gallery's Structures, and a Shapes group would hold one tile. **Venn** is a
  picture of overlap, not a vocabulary of shapes: a Concept graphic in the Diagrams gallery is its home. **Electrical**
  circuits need dozens of symbols whose pins are their connection points, a library of its own rather than a group
  of icons with box anchors.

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
- **A structure shows itself grown, and drops what its card shows** (Work Tracker 1958, owner 2026-12-18: "you need
  to show what it looks like with several nodes, otherwise they all just show a box"; Work Tracker 1978, owner
  2026-12-19: "don't just drop 1 node, drop what is in the preview, multiple nodes"). Three tiles place the first node
  of a structure that grows as you type: **Mind Node**, **Org Chart** and **Flowchart**. Each has a **starter**: a few
  nodes grown from that first node by the same growth an editor's Tab runs (`planMindGrowth` with `dressMindNode` and
  `dressMindConnector`; `planFlowchartStep` with `dressFlowchartStep` and `dressFlowchartConnector`), in the tab's
  flow, spacing and colours. The card draws the starter, and adding the tile drops it: one definition per structure
  (`@liveworkspace/element-model/structure-starter`), so the card and the drop never drift. Its words are placeholders
  that say what goes there:
  - Mind Node: a centre (Main idea) with four branches (Idea 1 to Idea 4), in the tree flow a new map starts in.
  - Org Chart: Manager over three reports (Report 1 to Report 3), each with Role on its second line, in the downward
    flow and the person look. Three people across is a big strip, so its card takes a row of its own.
  - Flowchart: Start, then a Decision whose Yes and No exits lead to Step 1 and Step 2 (three ranks, so its labels
    still read on the card's plate).
    The drop is a real map or chart, so Tab, Enter, Tidy and growth work on it as on one grown by hand. It is grown on
    its own, so nothing already on the canvas moves, and lands as **one change**: one undo step, and one change to
    everyone in a shared document, never a burst of single adds. Its first node lands where the tile's one node would
    (where it is dropped, tapped or drawn, or the viewport's centre on Enter), the rest laid out from it as the card
    shows, and the **whole starter lands selected**, every node and connector in one multi-selection, with no label
    open (Work Tracker 1984, owner 2026-12-19: "when I add a diagram like flowchart etc it auto goes into text edit
    mode, don't do that ... auto select all of its elements"), so it can be moved, styled or deleted at once; a
    double-click on a node names it. The view then brings the **whole starter** into view, on every screen (a minimal pan, zooming out only when it cannot fit), so an org chart dropped on a phone never lands with its outer reports clipped at the edges.
    A tile that places one element (a Square, a Sticky note, a Text box) keeps its own rule: a note and a text box
    open for typing, a dragged shape opens its label. The same tile anywhere it appears (Popular, the
    Toolbar strip, Search) drops the same starter: its glyph already draws several nodes. A Participant has no
    structure tile ([Share roles](../013-workspace/share-roles.md) "The Participant palette"): it grows a map from a
    selected node. The other ten tiles already place a whole graphic as one element (Sequence its lifelines and
    messages, Timeline its milestones, the Layers, Process and Relationships graphics their rows) and show and drop
    exactly that.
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
footer) and `DiagramsGalleryTab.tsx` beside it (the Diagrams gallery's cards, press, drag and remembered group, with
the pictures' cache in `diagram-previews.ts` and the look in `preview-look.tsx`), which livedocuments, livedesign and
liveknowledge bind for their Concepts category too (Work Tracker 1955); this editor's groups and binding are in
`apps/editor/components/palette/DiagramsCategoryTab.tsx`, its pictures in `apps/editor/lib/diagram-previews.ts`, and
the canvas host gives the tab's look (`diagram-preview-look.tsx`).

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

There is no general-purpose User / stick-figure tile: the Common band has none, as people drew it where a person
card or an icon said more. The stick figure is UML's Actor, though, so it returns as the **Actor** tile in the Shapes
gallery's UML group (Work Tracker 1965), and only there.

The `actor` **shape kind is kept** in the model, the renderer and the wire schema: removing it would coerce every
existing actor element to a square on next load (`coerceShape`'s fallback), silent data loss, and would break API
and MCP callers.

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
`collab-mode`, `collab-navigate`), with no parent category; all six sit behind the bar's Facilitate category, Polls &
Votes first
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
| **Polls & Votes**  | the three estimate scales, Quiz, Temperature, Idea box, Dot vote, Poll                                                                                         |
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

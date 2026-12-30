> **Not in livesites's editor.** A site holds no canvas elements, so the editor neither draws nor edits this. It stays as the rule the stored element, the api, the agents' element tools and the exports keep. See [Not in livesites](../002-project-scope/not-in-livesites.md).

# Layout cleanup

**Auto Layout** lays an arrow graph out as a clean diagram. The agents' `layout` operation runs it ([Edit operations](../024-agents/edit-operations.md)).

## Auto Layout (Tidy up)

`autoLayoutElements` (`../packages/element-model/src/auto-layout.ts`, a pure transform over the
element model so importers and the editor share it; see GitHub issue #12). A
**structural layout**: it reads the arrow graph, splits it into connected components,
and computes brand-new positions: a layered (Sugiyama-style) layout for DAG-ish
components, with cycle-breaking for cyclic graphs (when a loop stalls the order it resumes from the loop's entry: a
waiting node some placed node already feeds, with the fewest predecessors still to come, so a node or group the loop
does not hold is never ranked ahead of what feeds it); direction is inferred from the elements' current rough
positions. It can legitimately relocate an element across the
canvas.

- **Scope:** the whole active tab. Boxed elements that aren't wired to anything
  (loose stickies / text / images) pass through with their positions untouched;
  spacing respects element sizes.
- **The plain layout** (`autoLayoutElements` with no tidy profile) gets the layout described in the sections up to
  "Two-way edges bow apart", pinned to the origin the caller gives.
- **The editor's Tidy Up** runs the **tidy profile** instead (`tidyLayoutElements`,
  [below](#tidy-up-keeps-a-flowchart-a-flowchart)): an author's drawing carries intent a generated
  graph does not, and the plain layout trashed it.
- One undoable op (`commit` snapshots the pre-layout state), so it can be
  undone in a single step.

### Fewer crossings

The flow layout ranks nodes, then orders each rank. The first order follows the
nodes' current positions, which respects a drawing the author (or a model)
already arranged. It is then refined by a few alternating barycentre sweeps
(each node moved toward the average position of its neighbours in the rank
above, then below), and the refined order is **kept only if it crosses fewer
edges** than the one it started from. A graph whose nodes all start at one point
therefore gets a readable order instead of
its input order, and a hand-arranged one is only changed where that removes a
crossing.

### Long edges keep a lane

An edge that skips ranks (a branch that rejoins two ranks down) has no node in
the ranks it passes, so nothing kept a real node off its line: in a checkout
flow the "Yes" arrow from a decision ran straight through the "No" branch's box
to the step both lead to. The flow layout now splits such an edge into a chain
of **lane** nodes, one per rank it crosses (`LANE_WIDTH` = 32 across the rank,
nothing along it), which take part in ordering and placement like any node and
are dropped once placed (`auto-layout-long-edges.ts`). Only forward edges are
split; a back edge (a cycle) is drawn as it lands.

### Nodes sit by their neighbours

Ranks are not simply packed and centred on the widest one: each node is pulled toward the weighted mean
position of its neighbours in the adjacent rank, in alternating downward and
upward sweeps (four pairs, then one pass using both sides), and the wanted
positions are made legal (order kept, `SIBLING_GAP` between boxes) by isotonic
regression, the closest legal positions to the wanted ones
(`auto-layout-placement.ts`). An edge between two lane nodes pulls with weight
8, one lane end 2, a plain edge 1, so a long edge runs straight and the node it
skips moves aside. A final pass **straightens one-to-one links**: a node whose
only neighbour above has it as its only neighbour below sits right under it when
there is room, so a plain chain runs dead straight instead of drifting a few
pixels per rank.

### Edges use the flow faces

In the flow and tree layouts, an edge to a later rank leaves by the face that
points down the flow and lands on the opposite one (`s` to `n` top to bottom,
`e` to `w` left to right), however far across the rank its target sits. Picked
by angle alone, a parent with wide-spread children left by its side and entered
each child's side. Same-rank and backward edges, and every mindmap spoke, still
pick by angle (`reanchorArrow`'s `axis`).

### Angled lines bend twice

An angled arrow on its own is an L: from a parent's bottom to a child's top it
runs down to the child's level and meets the child's top edge sideways. The plain layout
gives each angled arrow two bends through `curvePoints` (down to half height,
across, down into the child), the shape an org chart is read in; one whose ends
already line up runs straight rather than drawing a zero-length elbow with a
sideways head (`arrow-orthogonal.ts`). An arrow with one end on a side across
the flow and the other along it (a group's edge leaving its frame's side, a
decision's exit from its top or bottom in a swimlane) bends once instead: out of
that side first, then along the flow into the other end, so it meets each end
square. The bends are ordinary curve points, so the author can drag them like any
other.

Elements an agent places itself (the MCP's raw `elements`, any layout) get the
same two bends on every angled arrow it gave no curve points whose ends face each
other across a gap: a bottom to a lower top, a top to a higher bottom, a right
side to a box further right, a left side to one further left. Such an arrow drew
as an L that ran its last stretch along the far box's edge. Its cross run sits half way between its ends when that
is clear, else at the clear level nearest half way: off every other box, off every container's border and the band
under its top edge its heading takes (a subnet's name and CIDR), and 16 px off any cross run placed before it whose
span overlaps or meets its own, so two never read as one line. An angled arrow whose two ends sit on the same side
of their boxes (a bottom to a bottom) loops out 24 px past the farther end and back, a U, where its L ran along the
boxes' own edges. An arrow whose ends
do not face each other keeps its L, which already meets both ends square.

### Two-way edges bow apart

In the plain layout's output, a
pair of straight arrows between the same two boxes in opposite directions (a
state diagram's Private -> Shared and Shared -> Private) is curved apart, each
bowing to its own side of the line between the boxes (`arrow-reciprocal.ts`):
at least `RECIPROCAL_BOW` (36), and for a labelled pair running up and down, far
enough for the two labels to sit side by side (a curve's label moves half its
bow), capped at 140. Drawn straight they lay on top of each other, only the
fan-out's few pixels apart, with their labels colliding. Arrows that already
carry a curve or a routing are left as they are.

### Tidy Up keeps a flowchart a flowchart

`tidyLayoutElements` (a separate entry so plain-layout callers never load it,
`auto-layout-tidy.ts`) reads the drawing as well as the graph. On the checkout template the
plain layout squared both decisions, straightened every elbow into a diagonal, ran the retry
loop back through the column it returns along, and landed the flow on top of the title. The tidy
profile:

- **Keeps sizes as drawn.** No peer sizing, no squared diamonds.
- **Reads the direction from the arrows' faces.** An arrow that lands on a top or bottom face runs
  down the flow whichever way it set off (a decision's answers leave by its sides and land on top
  of the steps below); one that lands on a side runs across; only an arrow without a landing face
  is judged by where its ends are. Arrows are counted, not summed, so one long loop arrow cannot
  tip a flowchart sideways. Arrows inside a [unit](#what-moves-together) do not vote.
- **Breaks loops where the drawing turns back** (`auto-layout-tidy-rank.ts`): a depth-first walk
  from the sources, children in drawn order down the flow, marks the edge that returns to a node
  still on the walk ("Try again") as the loop's way back, drawn against the flow.
- **Steps a decision's other answers aside.** A flowchart sets a No beside the question rather than
  a rank below: when a diamond has one exit drawn straight below it (within `IN_LINE_PX`, 12),
  that exit continues the column and each other exit with no other way in takes a side, one per
  side, on the side it was drawn. An exit the author already drew level with its node takes the
  side whatever the node. A yes / no tree drawn with both answers below stays a tree; an org
  chart's reports stay below their manager. Side steps share their decision's rank (zero-length
  edges in longest-path layering) and are held right beside it in placement.
- **Sizes gaps to the labels in them** (`auto-layout-tidy-flow.ts`): ranks `TIDY_RANK_GAP` (56)
  apart and neighbours `TIDY_SIBLING_GAP` (48), each widened to fit the arrow labels that sit
  there.
- **Routes every arrow square, around the boxes** ([below](#arrows-route-square-around-the-boxes)).
- **Lands where the flow starts.** The first shape in reading order stays where it is, its centre
  on the grid, and the block hangs off it; every centre lands on the grid, so boxes that share a
  line keep sharing it. The block then steps the shortest way (up and left cost three times as
  much: that is where a title sits) clear of every box it does not move and that no node already
  sat on (a title, a key, a legend), `TIDY_CLEARANCE` (24) away. Lanes and panels are cleared as
  one block, so nothing lands in the gaps between them.
- **Settles.** A layout reads the drawing it is given, so laying out its own result can refine it
  a little further. It runs until a pass moves nothing (`MAX_LAYOUT_PASSES`, 3), so one press lands
  on the settled layout and the next finds it already tidy; on a tab of more than
  `SETTLE_ELEMENT_LIMIT` (300) elements one pass is the press, to keep a hover quick.
- No final Auto-align: the profile is already on the grid by its centres, and snapping again would
  resize what the layout does not own (a key's miniatures).

### What moves together

`auto-layout-tidy-graph.ts` reads the tab as a graph of **nodes**, so moving a node never tears a
drawing apart:

- **A unit** is a box that holds wired shapes: a department panel, a lane, a group card, a state
  machine's composite state. It moves as one rigid block with everything inside it, keeping its
  inner layout; the arrows into it, or into the shapes it holds, are its edges, and an arrow
  inside it moves with it as drawn. Only the outermost such box is a unit, and one holding a
  locked element is not one.
- **A box whose arrows all stay inside it** (a panel wired only within itself) is no node: it and what it holds
  stay put and are in the way of the rest like anything else, rather than being carried by a node they overlap.
- **A rider** goes with a free node: a smaller unwired box overlapping it (an icon badge, a "Usually
  1 day" chip, a caption laid over it), moved exactly as the node moved.
- **A dashed or dotted arrow** is a secondary link by convention (a dotted-line report, an async
  call): it is routed with the rest but does not shape the layout, unless every arrow is one.

### Arrows route square, around the boxes

`auto-layout-route.ts` gives each arrow between two nodes a route of right-angled legs, worked out
top to bottom (a left-to-right layout is transposed in and out). Candidates are tried in order and
the first that clears every box but its own two (`CLEARANCE`, 10) is kept; failing that, the one
through the fewest boxes:

- **Down the flow:** straight when the ends line up; a side step rejoining the column comes down and
  turns into the side of the box it joins; a decision's answer to a box wholly to one side leaves
  by that side's point and drops in; otherwise one jog in the gap between bands, through a long
  edge's lanes.
- **Across a band:** straight between the facing sides; over the top or under the bottom when the
  row between is full.
- **Back up the flow (a loop):** up from the top and into the facing side when the two are not in
  line; otherwise out past everything beside them (`LOOP_OFFSET`, 32), up, and back in; under the
  bottom as a last resort.
- An arrow pinned to a shape inside a unit routes from that shape. The result is ordinary arrow
  data: angled arrows threaded through their corners (`curvePoints`), with any dragged elbow,
  curve or label position cleared, since it fitted the old route. The mindmap keeps its straight
  spokes, with the old elbow, curve and bends cleared the same way.

## Out of scope

Force-directed ("organic") layouts, laying shapes out inside their lanes (a lane moves only as a
rigid block), routing the plain layout's arrows around
obstacles, and any LLM
involvement (Auto Layout is deterministic and offline-safe, and every deployment
gets it). See issue #12 for the fuller rationale and open questions.

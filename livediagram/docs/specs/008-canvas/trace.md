# Trace

**Status: built, on trial** (Work Tracker 1929). Thomas, 2026-12-18, going through tools that would bring big value
to livediagram, logged it for his review once built, like Diagram Check (Work Tracker 1928), to
decide whether to keep it. Its PR carries a Before merging step for him to try it and keep or drop it.

Architecture and flow diagrams are livediagram's core use, and the questions people ask of them are about how things
connect: "what breaks if this goes down?" and "how does a request get from here to there?". Until now the only way to
answer was to follow the arrows by eye. **Trace** answers them on the canvas: pick a box and everything it depends on,
or everything it affects, stays at full strength while the rest of the tab fades; pick a second and every route
between the two is listed, shortest first.

## Where it sits

- A tool in the footer's **Tools**, category **Organise**
  ([footer-tools-menu.md](../../../../liveworkspace/docs/specs/004-index/footer-tools-menu.md) "Which tools each app
  offers"), named **Trace**, its line "See what a box depends on and affects." Its glyph is a route (two points joined
  by a winding line). It is not pinned by default; it can be pinned like any tool.
- **Every mode**: an arrow joins two boxes the same way in Diagram, Draw and Workshop modes.
- **Everyone who can see the tab**, Viewers included: it reads the tab and changes nothing (share roles below).
- It opens **inside Tools** like every tool there, its body drawn by the editor, so the tab it reads and the selection
  it follows are the canvas's own. It stays open while the canvas is pressed (`keepOpen`): its close button or Escape
  shuts it.

## Picking

- **Trace follows the selection.** Opening it with one box selected traces that box straight away. With nothing
  selected it opens on **Pick a box to trace**, with a line under it: "Press a box on the canvas. Shift-click a second
  box for the routes between them."
- Pressing a box on the canvas (selecting it, as a press always does) traces that box. Pressing empty canvas, or
  selecting several boxes at once, keeps the trace as it is.
- **A second box**: Shift-click one while a box is traced. The selection then holds exactly the two, and Trace lists
  the **routes** from the first to the second (below). Shift-clicking a different second box replaces it; pressing a
  single box goes back to tracing that box.
- **Without a pointer**: the view's **Box** picker (a native select listing every box joined by an arrow, by label, A
  to Z, and the traced box though it has none) picks the traced box, and its **Route to** picker (shown once a box is
  traced, the traced box left out) the second box. On a tab where no arrow joins two boxes the view is the shared
  compact empty state, **Nothing to trace yet**: "Draw an arrow from one box to another, then pick a box to trace."
- Only boxes are traced. An arrow, a freehand drawing or a box no arrow touches can be selected without changing the
  trace (a box with no arrows can still be picked: it traces to nothing, and the view says so).

## What counts as a connection

- An arrow whose two ends are pinned to boxes on this tab joins them. Its **arrowheads decide the direction**: a head
  at its `to` end (`arrowEnds` `to`, the default) runs from its `from` box to its `to` box; a head only at its `from`
  end (`from`) runs the other way; **no heads** (`none`) or **heads at both ends** (`both`) count both ways.
- **Upstream** of a box is what it depends on: the boxes with arrows running into it, and theirs, and so on.
  **Downstream** is what it affects: the boxes its arrows run to, and theirs.
- **Frames**: a box inside a frame traces its own arrows, not the frame's; picking a frame traces the arrows pinned to
  the frame itself. Membership is never followed.
- **Left out for now**: an arrow with a free end, an arrow pinned to another arrow (`on-arrow`), and links to elements
  on other tabs. An arrow from a box to itself joins nothing.

## Direction and depth

- **Direction** is said in the words people use: **Depends on** (upstream) and **Affects** (downstream), never
  "upstream" or "downstream" on screen. It is chosen with the two tiles either side of the traced box (The view,
  below): both pressed is Both (first chosen), one pressed shows only that side. Both is the two together, each followed
  on its own: a box's siblings (another box its parent feeds) are not part of its trace.
- **Depth**: **1 step**, **2 steps** or **All** (a segmented control, All first chosen). A step is one arrow. All
  follows every arrow until nothing new is reached.
- **Cycles never loop**: each box is reached once, at its fewest steps. An arrow that closes a cycle back into the
  traced set is still drawn at full strength, so the loop is visible.
- Direction and depth are kept while the tool is open, for every box picked; they start again at Both and All the next
  time it opens.

## On the canvas

- The traced box, every box reached and every arrow followed stay as they are; **everything else on the tab fades** to
  `TRACE_FADE_OPACITY` (0.15), at once: an ease would replace the transitions some elements already carry.
- **The panel's colours ring the boxes** (Work Tracker 1975: the canvas and the panel use the same colours and words for
  each direction): the traced box wears a sky ring (the brand's, as a selection does), each box it depends on a violet
  ring, each box it affects a teal ring, each an outline just outside the box, so its own fill and border are never
  changed. A box on both sides (a cycle) wears the violet ring. With routes showing, the chosen route's boxes wear the
  sky ring of the two ends and the violet of the hops between. The rings are drawn in the same stylesheet as the fade.
- The fade is a style the editor adds to its own page while the tool is open, keyed by element id: it never touches a
  stored style, never reaches an export, a snapshot, a thumbnail or the Map, and nobody else on the tab sees it.
- Changing the tab (an edit by anyone) traces again from the tab as it is; a traced box that is deleted ends the trace,
  back to Pick a box to trace. Switching tabs does the same.

## The view

Redesigned (Work Tracker 1975; Thomas, 2026-12-19: "Trace Tool UI needs improving its basic and rubbish and hard to
understand"), in one visual language with [Diagram Check](diagram-check.md) (Work Tracker 1976). The design and the
directions weighed are on the Design canvas linked from the PR (Option A, Flow Header).

From top to bottom, under Tools' band (its title **Trace**, its line the tool's line):

1. **The flow card**, a soft card that reads the way the arrows run: on the left the **Depends on** tile, in the
   middle the traced box, on the right the **Affects** tile, small arrows between them.
   - Each tile holds its word in small caps, its count in large figures and "box" or "boxes" under it, in its colour:
     violet for Depends on, teal for Affects, the colours the canvas rings use. A pressed tile is filled with its
     colour's tint and ringed; an unpressed one is a dashed outline. Pressing a tile toggles it; the last pressed tile
     stays pressed (one side is always shown). They are toggle buttons (`aria-pressed`).
   - The traced box is the **Box** picker itself: a native select drawn as a chip with the sky ring, listing every box
     joined by an arrow, by label, A to Z (and the traced box though it has none), with "Traced box" under it.
   - A box no arrow touches: both tiles read 0 and "nothing" and are disabled, and the list is replaced by the shared
     compact empty state, **No arrows to or from "Audit Log"**: "Draw an arrow to or from it, or press another box."
2. **Depth**, a segmented control: 1 step, 2 steps, All.
3. **Route to**, a native select under it ("None", or the second box), for the routes between two boxes.
4. **The summary line**, naming the box by its label in quotes:
   - Affects only: `"Payments" affects 7 boxes`; none: `Nothing depends on "Payments"`.
   - Depends on only: `"Payments" depends on 3 boxes`; none: `"Payments" depends on nothing`.
   - Both: `"Payments" depends on 3 boxes and affects 7` (either side may read "nothing"); none:
     `"Payments" has no arrows to other boxes`.
5. **The lists**: **Depends On** then **Affects**, each a small-caps heading in its colour with its count, each row a
   small square in that colour holding the row's step count ("1", "2"), its label, and "1 step" / "2 steps" on the
   right, in steps order (fewest first), then by label. A box in both (a cycle) is in both. Past `TRACE_GROUP_SHOWN`
   (8) rows a group ends with **Show N more**, which shows the rest. Pressing a row brings that box into view, centred,
   at the zoom the canvas is at; it does not change the selection, so the trace stays.
6. **Copy as List** and **Stop Tracing** at the foot, Stop Tracing showing its key, Esc, on a wide screen. Stop
   Tracing ends the trace (back to Pick a box to trace) and keeps the tool open.

**Nothing traced**: in place of the flow card, a dashed card with the route glyph, **Pick a box to trace**, its line
("Press a box on the canvas. Shift-click a second box for the routes between them.") and the **Box** picker; under it a
two-line key of the colours: "**Depends on**: the boxes whose arrows run into it, and theirs." and "**Affects**: the
boxes its arrows run to, and theirs.", so someone new reads the words and colours before the first trace.

Copy as List is disabled while nothing but the box itself is traced. A box with no label is named by its kind
("Square (no label)"). A long label is cut to `TRACE_NAME_MAX` (40) characters with an
ellipsis in the list; the copied list carries it whole.

## Routes between two boxes

- With a second box, the view lists **every route from the first to the second, shortest first**: each route a row
  reading `"Web" → "API" → "Payments"` with its step count. Routes follow arrows downstream (a headless or two-headed
  arrow either way) and never pass through a box twice.
- When nothing runs from the first to the second but something runs back, the routes listed are the ones from the
  second to the first, and the summary says so: `Nothing runs from "Web" to "Payments". 2 routes run back.`
- With none either way: `No route between "Web" and "Payments"`, the two boxes kept and the rest faded.
- With a second box the flow card reads the two ends, the traced box on the left and the second on the right, an
  arrow between, and Depth and the tiles step aside (a route has no direction or depth to choose).
- **The first route is chosen**; pressing another chooses it. Each route row reads its boxes as small chips joined by
  "›", a round mark on its left showing which is chosen. The chosen route's boxes and arrows stay at full
  strength and the rest fades. The rows are a `listbox` of options.
- **Capped**: at most `TRACE_MAX_ROUTES` (20) routes are listed, and the search stops after `TRACE_ROUTE_BUDGET`
  (20,000) steps, so a dense tab never stalls. When either cap is reached the list ends with "Showing the first 20
  routes." (or the number found).
- Several arrows between the same two boxes in the same direction make one hop of a route, every one of them drawn.

## Copy as List

**Copy as List** puts the trace on the clipboard as plain text, for pasting into an incident doc, then reads
**Copied** for two seconds:

```
"Payments" affects 7 boxes:
- Orders (1 step)
- Ledger (2 steps)
```

With Both, the two groups under their own lines (`Depends on 3 boxes:`, `Affects 7 boxes:`). With routes, the chosen
route: `Route from "Web" to "Payments": Web → API → Payments`. Labels are copied whole. Where the browser refuses the
clipboard the button reads **Copy Failed** for two seconds.

## Local only

Nothing is saved or synced: the trace, its direction and depth, and its fade live in the browser tab while the tool is
open. **Closing the tool, Stop Tracing or pressing Escape clears the highlight**: while a box is traced, the trace is a level of
its own in Tools (footer-tools-menu.md "A level inside a tool"), so Escape, or the band's back button ("Back to
Trace"), ends the trace first (back to Pick a box to trace); Escape again leaves for Tools' list, and again closes
Tools, as it always does. Leaving Trace by any way clears it. Others never see your trace.

## On a phone

Tools is a drawer over the canvas, so the canvas's fade would sit behind it. Pressing a row, or **Show on Canvas**
under the summary, steps Tools aside (footer-tools-menu.md "Stepping aside") to a **peek**: a bar at the foot with the
line **Tracing "Payments"** with the two counts as chips in their colours ("Depends on 3", "Affects 7"), and **Show
List**, the canvas whole above it. Tapping another box while peeking traces it, the bar's line
following. Show List (or Escape) brings the view back. Routes are picked with **Route to**, as a phone has no Shift.
With nothing traced, the line under Pick a box to trace says so, since the drawer covers the canvas: "Choose a box
below. Route to then picks a second, for the routes between them."

## Share roles

- **Editor**, **Participant**, **Viewer**, a Community visitor and a one-tab link's reader: all of it. It changes
  nothing on the tab, so there is nothing to hold back.
- An embed has no footer Tools, so no Trace.

## Keyboard and screen readers

- Tab moves through the Depends on tile, the Box picker, the Affects tile (each tile a toggle button named
  "Depends on, 3 boxes" / "Affects, 7 boxes", with `aria-pressed`), Depth (a `radiogroup`: Left and Right move the
  choice, Home and End to the first and last, one tab stop), Route to, the rows and Show N more, Copy as List and
  Stop Tracing.
- The list is a `list` of buttons, each named "<label>, <n> steps, show on canvas". Up and Down move between rows,
  Home and End to the first and last.
- The routes are a `listbox`: Up and Down choose the route (and the canvas follows), Home and End the first and last.
- The summary line is a polite live region: picking, switching direction or depth, and the tab changing read the new
  summary out.

## Performance

- The graph (each box's arrows in and out) is built once per change of the tab's elements, in one pass over them; a
  trace is a breadth-first walk of it, so tracing All on a 600-element tab costs well under a millisecond
  (`trace-graph.perf.test.ts` holds a CPU budget).
- The fade is one stylesheet rule naming the traced ids, rewritten when the trace changes: no element re-renders for
  it.
- Routes are found by a depth-first search bounded by each box's distance to the target, so only routes of the length
  being listed are walked, shortest lengths first, and capped as above.

## Telemetry

Per [Telemetry](../017-telemetry/telemetry.md): `UI·Opened·Trace` when the tool opens; `UI·Used·TraceRoutes` when a
second box is picked; `UI·Used·TraceCopy` when Copy as List copies. Never a label, an id or a count.

## Out of scope

- Arrows to arrows, arrows across tabs, and frame membership (above).
- Saving a trace, sharing it, or showing it to others.
- Highlighting in exports.

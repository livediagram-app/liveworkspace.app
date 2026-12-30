# Data charts (pie + bar + line)

Data charts are elements whose marks are sized by value, in a categorical
palette, with an optional legend. The palette holds them in its own top-level **Data**
category (Palette top-level categories and bands):
**Pie**, **Column**, and **Line**, built so more chart kinds slot in beside them. Each draws as one of seven
**chart types** (Chart types, below): Column, Bar, Line, Area, Scatter, Pie and Doughnut. They share the
animation set, legend toggle, and context-menu categories; pie + bar also share
the same 1-D data model, while the line chart carries a 2-D dataset (see Model).

## Behaviour

- Drag a **Pie**, **Column**, or **Line** chart in from the palette's **Data**
  category. It drops with sample data. (The Column tile makes the
  `bar-chart` element, named as Google Sheets and Excel name a chart of upright bars.) Any of them then becomes any
  chart type from its menu's **Chart Type** section. Each is a row with a one-line blurb
  ("Proportions of a whole", "A trend over time") rather than a caption tile:
  the picture names the chart, not the job it does.
- A **Chart** context-menu category holds display options: a **Legend**
  placement picker: **Off / Top / Left / Right / Below** (glyph-over-label
  tiles). Picking a side both turns the legend on and positions it (setting
  `chartLegend: true` and `chartLegendPosition`), while **Off** sets
  `chartLegend: false`. The default is **Below**: a side legend spends up to
  130px of a 280px-wide chart on series names, squeezing the plot into a third
  of the card, and it is the plot people are reading; a bottom band costs
  height, which these charts have more of to give. The resolved default applies
  to every chart that never picked a placement, which is the point of a default
  rather than a per-element field. The chart default sizes are squarer to match. The chart layout (`chartFrame`) reserves a
  vertical strip for a left/right legend or a horizontal band for a top/bottom
  one, and the chart body fills the remaining `area`; `ChartLegend` stacks in a
  column on the side, or wraps in a centred row on top/bottom. A name longer than the strip is cut with an
  ellipsis inside it, on the canvas and in an export alike, so a long name never runs past the chart. A key with more names than its strip
  holds is cut to the strip in both.
- Under the legend, **Show Values** (`chartValues`, off by default, so a chart made before it draws as it did) prints
  each mark's number on the chart: above a column, after a bar, above each point of a line, area or scatter series, and
  inside a pie's or doughnut's wedge, as typed (a count is never guessed to be a percentage). A column chart with values also
  names each column under its baseline, so its legend can be turned off; a name wider than its column's share is cut
  with an ellipsis, and dropped when not one letter fits, so neighbours never overprint. A bar chart's
  plot leaves its numbers their room, so the longest bar's is never cut by the chart's edge, nor one below zero set over
  its bar's name. Numbers read short from
  10,000 up: 120000 as 120k, 1500000 as 1.5M, at most one decimal, in the unit the rounded number reads in (999,960 is
  1M, not 1000k); under that in full (1,080). A small value that rounds to nothing reads 0, never -0. A wedge's number takes the ink that reads on its colour; the rest take the chart's text
  colour, at the key's size. The editor's toggle fires `Element·Changed·ChartValues`. It is a display option of the
  chart, so it follows the Chart category's gating: an Editor changes it; a Participant or Viewer sees the numbers.
- Under Show Values, **Show Axis** (`chartAxis`, off by default, so a chart made before it draws as it did) draws the
  value axis on a column, bar, line, area or scatter chart (a pie has none): tick labels at round values (1, 2 or 5
  times a power of ten, four or five of them, the range widened to the next round value past the largest and
  smallest, zero always in it; a flat range, or one only a rounding apart such as 0.3 beside 0.1 + 0.2, widened to a round span) and a faint gridline across the plot at each, the plot drawn in from the side the
  labels take. A column or line chart labels its left side; a bar chart its bottom. Numbers read as Show Values'
  do (120k, 1.5M), with as many decimals as a step under one needs, so no two ticks read the same (0.02, 0.04; past 10,000 over
  a narrow range, 12.02k, 12.04k). The
  toggle fires `Element·Changed·ChartAxis`; the gating is Show Values'.
- **A second axis**: a line, area or scatter series marked `axis: "right"` is drawn against a scale of its own,
  worked out from the right-hand series alone, so a series in the thousands and one in the tens both read (signups
  against paid). With Show Axis on, the right side carries that scale's tick labels in the chart's text colour,
  the plot's right edge drawn in the first right-hand series' colour so the two read as one (labels in a light
  series' colour were too faint to read); the gridlines follow the left scale. A chart whose series are all on the right draws them on the left
  scale, as if none were. In the editor, the Chart category of a line chart with two or more series has **Right
  Axis**, a choice of None or one series, which moves that series to the right (one commit, `Element·Changed·
ChartAxis`); a series on the right shows "(right)" after its name in the Data summary. An Editor changes it.
- The **Animation** category carries the chart-specific animations
  (None / Grow / Pop / Spin / Pulse, with a **Speed** row + **Repeat** toggle)
  in place of the boxed-element animation set: a chart animates its marks, not
  the whole box. Grow / Pop play once (an entrance); Spin / Pulse loop.
- Mark colours default to the **theme's categorical palette** (`themeChartPalette`, `chart-categorical.ts`): the
  theme's own hues first, its lead always first, each stepped into the lightness band its surface reads in (OKLCH
  0.43 to 0.78 on a light page, 0.48 to 0.70 on a dark one) with a chroma of at least 0.10, then the reference
  categorical hues to fill out, kept only where neighbours stand at least 8 apart (ΔE) for a reader with protan or
  deutan colour vision and 15 for normal vision, and any two at least 14 apart on a light page, 9 on a dark one. Five
  to eight colours a theme; a test keeps every theme passing the dataviz validator's gates. On a filled page the colours are picked as they will be drawn there, after the 3:1 contrast step
  (`chartMarkInk`), so what is drawn is what passes. Overridable per datum. A column or bar chart takes the lead alone (How a chart is drawn).
- A chart drops at its own default (260 x 220; a line chart 300 x 240), which fits this canvas. (The products with slide and
  infographic pages size a chart dropped on one for the page,
  `../packages/element-model/src/chart-drop-size.ts`.)

## Chart types

A **chart type** is how a chart draws its data, named as Google Sheets names it. Seven ship; each is a chart kind
(the stored `shape`) and, for all but the first of its kind, a `chartVariant`:

A chart is **named by its type** wherever the editor names an element: the selection badge says "Selected Column
Chart" and a screen reader hears "Column chart", as the palette's tile says, never the kind's "Bar Chart"
(`elementKindLabel`, `kindLabel`).

| Chart type | Kind (`shape`) | `chartVariant` | Draws                                                                                              |
| ---------- | -------------- | -------------- | -------------------------------------------------------------------------------------------------- |
| Column     | `bar-chart`    | (none)         | Upright bars from a zero baseline, one per datum; a negative one hangs below it                    |
| Bar        | `bar-chart`    | `horizontal`   | Bars to the right from a zero baseline, one per datum, top to bottom; a negative one to its left   |
| Line       | `line-chart`   | (none)         | A line with point markers per series                                                               |
| Area       | `line-chart`   | `area`         | Line's lines, each with the area between it and zero filled in its colour fading down, overlapping |
| Scatter    | `line-chart`   | `scatter`      | A point per category per series, no lines, at x = the category read as a number (below)            |
| Pie        | `pie-chart`    | (none)         | Wedges clockwise from twelve o'clock                                                               |
| Doughnut   | `pie-chart`    | `doughnut`     | Pie's wedges with the middle open: a ring whose hole is 60% of its radius                          |

- A chart with no `chartVariant`, or one its kind does not take, draws as its kind's first type, so every chart
  made before chart types draws as it did.
- **Below zero on a column or bar chart.** The value range runs from the smallest value or zero, whichever is less,
  to the largest or zero, whichever is more, and the baseline is drawn at zero: a column for a negative value hangs
  below it (a bar runs left of it), as standard charts draw them. Its value reads under the column's end (left of a
  bar's), and a column's name stays under the whole plot, never in among the hanging columns. Show Axis covers the
  negatives too: its ticks run from a round value under the smallest to one over the largest, zero always a tick.
  A chart with no negative value draws exactly as before (the baseline at the plot's foot). Only a pie reads below
  zero as zero. A value that is not a number draws as zero. The chart's data rows take a negative value on a column or bar chart, the minus typed first or last, as Edit
  Data's grid does on a line chart; on a pie its values stop at zero. An agent's write keeps them the same way: a column or bar chart's value below zero is stored as written (and one
  already stored survives an agent's edit to the chart), a pie's is stored as zero.
- **Scatter's x**: when every category reads as a number (`12`, `-3.5`, `1,200`), each point sits at its number on
  an x-axis running from the least to the greatest (widened by 1 when they are all equal or only a rounding apart), labelled at five evenly
  spaced values; otherwise the categories are evenly spaced, as Line's are, and labelled as Line's. Its readout reads
  `x · series: y`.
- Who may: as every other chart change, someone who may edit the canvas (an Editor); a Participant and a Viewer get
  no Chart Type section.

## How a chart is drawn

Every chart looks finished the moment it lands, on a slide, an infographic or a board, with no setting changed
(Work Tracker 1500). The look is a rendering rule, not stored data, so every chart, old or new, draws this way, on the
canvas and in every export alike (`../packages/element-model/src/chart-style.ts`, one copy for every product, as are
the views in `../packages/workbench/src/components/canvas/charts/`):

- **Chrome in the chart's own ink.** The baseline the marks grow from and Show Axis's gridlines are the chart's text
  colour, faded (35% and 12%), so they stay quiet on every theme and on a dark page, where fixed slate greys glared.
  A line, area or scatter chart has no vertical axis line; its baseline and gridlines carry it.
- **Text that grows with the chart.** Its Text Size is the size at the board default (a short side of 240 px), never
  a cap: a bigger chart scales the key, its numbers and its axis together by its short side over 240, eased (to the
  power 0.6), so a 1600 x 880 chart on a 1920 x 1080 slide draws a 31 px key, 26 px numbers and 24 px axis text at
  Medium, where it drew 14, 12 and 12. Axis and category text is a fifth under the key, never under 9 px. The key's
  strip and the axis's room grow with it (`chartTextScale`, `chartLegendPx`, `chartValuePx`, `chartTickPx`). A line
  chart keeps room at each end for half its end category's name, so "Jan" is never cut by the chart's edge.
- **Columns and bars** round their value end (a radius of 14% of the bar's thickness, at least 2 px, so a slide's
  wide bar is as round as a slim one, and never more than half its length) and keep their baseline end square, so
  every bar grows from the one baseline; a value below zero rounds its own end. Each is at most 48 px thick, or a
  sixth of the chart's short side on a larger chart, and two thirds of its slot.
- **A column or bar chart is one hue.** Its bars are one series, so they all wear the palette's lead colour and each
  is named on its axis, always, Show Axis or not: under a column, or left of a bar, right-aligned against the plot in
  a column up to 30% of the chart wide; a name cut to its room with an ellipsis. Its key, a second copy of those
  names, shows only when a bar wears a colour of its own (set per datum in Data), and then those colours lead.
  Rainbow bars said "these differ" of bars that differ only in height.
- **Lines** are smooth (a monotone curve, so a peak stays the peak and a flat run stays flat: the line never claims a
  value the data does not hold), from 2 px thick on a small chart to 3.5 px on a slide-sized one, with small beads at
  their points and a full dot at the end, where the latest value is. Hovering anywhere near a point reads it.
  **Show Values** on a line, area or scatter chart is thinned so no number overprints another: each series' end
  first, then its highest and lowest, then every other point that still fits, each kept inside the plot's ends.
- **Areas** fade from their line (32%) down to the baseline (3%), so the line leads and overlapping areas stay
  readable through each other.
- **Pies and doughnuts** set their wedges a clear gap apart (2% of the radius, 1 to 3.5 px) that the page shows
  through, light or dark, where a white outline glared on a dark page; a sliver too thin to give up the gap keeps its
  width. A doughnut's hole is 60% of its radius.
- **The key** marks each name with a round dot, as the Legend element does.
- **Colours that tell apart.** A pie, a doughnut and a chart of several series take a categorical palette made for
  the theme's surface (`../packages/element-model/src/chart-categorical.ts`, see Chart palettes), where the theme's
  near-twin tints sat about 5 apart (ΔE) and could not be told apart.

**Existing charts change look.** None of this is stored: a chart made before it draws this way too, the first time it
is opened or exported. A column chart that never set a colour turns one hue and shows its names on the axis instead
of a key; its Data and its settings are untouched, and a colour set per datum still wins.

## Model

Each chart is a `ShapeKind` (`'pie-chart'` / `'bar-chart'` / `'line-chart'`),
not a new top-level type, so they inherit boxed-element behaviour. `isChartShape`
groups all three (they're all in `isSelfDrawingShape` too).

- Pie + bar: `ShapeElement.pieSlices?: PieSlice[]` (`{ label, value, color? }`).
- `ShapeElement.chartValues?: boolean`: the numbers on the marks (Show Values); absent means off.
- `ShapeElement.chartAxis?: boolean`: the value axis, its tick labels and gridlines (Show Axis); absent means off.
  A `LineSeries` may carry `axis?: 'right'`, its own scale (a second axis); any other value reads as absent. The
  axes are laid out with the marks, in `chartValueAxis` (`../packages/element-model/src/chart-axis.ts`) for both renderers.
- Line: `ShapeElement.lineCategories?: string[]` + `lineSeries?: LineSeries[]`
  (`{ name, color?, values: number[] }`), aligned to the categories: a 2-D
  dataset. `LINE_DEFAULT_CATEGORIES` / `LINE_DEFAULT_SERIES` seed a fresh chart.
- **Rows on the way in**: validation refuses a slice that is not `{ label, value, ... }` with a finite number value, a series that is
  not `{ name, values, ... }` and a category that is not text. A row that arrives malformed anyway
  (stored before, a peer's op, a file) is settled as it enters (`settleChartRows`): a slice or series
  that is not an object is dropped; a label, name or category that is not text reads as its number or flag written out, else as empty, a slice's value that is not a finite number reads as its number when it is numeric text, else as 0, and a series' values that are not a list as none, so categories keep their places.
- All three share `pieAnim?` / `pieAnimSpeed?` / `pieAnimRepeat?` / `chartLegend?` / `chartLegendPosition?` and
  `chartVariant?` (`'horizontal' | 'area' | 'scatter' | 'doughnut'`, Chart types above); `chartTypeOf(el)` and
  `chartShapeOf(type)` map between a chart and its type, `chartTypeChange(el, type)` gives the patch that changes it
  (`../packages/element-model/src/chart-types.ts`), and `pieMarks` / `barMarks` / `lineMarks`
  (`../packages/element-model/src/chart-marks.ts`) lay out every type's marks for both the canvas views and the exporter, so
  the two never draw a chart differently. An exported chart's (and Sankey's) text names the theme's font, else the
  export's sans default, never bare: a standalone viewer drew bare text in its serif default.
  The types + constants + `isPieShape` / `isBarShape` / `isLineShape` /
  `isChartShape` live in `@livesites/design` (`../packages/element-model/src/data-shapes.ts`).
- Telemetry ([Telemetry + public transparency dashboard](../017-telemetry/telemetry.md)): `track('Element', 'Added', 'Pie-chart' | 'Bar-chart' |
'Line-chart')` on create, `track('Element', 'Changed', 'ChartData' | 'LineData'
| 'ChartAnim' | 'ChartLegend' | 'ChartType')` on edits.

Follows the composite-component pattern ([Timeline rail](timeline-rail.md)): a dedicated
`ShapeKind` + small `ShapeElement` fields + a bespoke `*View` + a borderless variant + a
context-menu category. New chart kinds reuse it under the same Data palette category.

## Charts linked to a liveplanner sheet

A metric tree, a KPI board or a cost chart gets its numbers copied by hand from a spreadsheet, and goes stale the week
after it is made. A pie, bar or line chart can instead take its data from a range of a liveplanner Sheet and keep in
step with it (Work Tracker 1133). It stays a native chart: drawn in the site's theme, styled and exported like any other; only
its numbers come from the sheet. It works as livedocuments' linked charts do, from one copy of the editor's side in
`@liveworkspace/workbench` (`components/sheet-links/`); the platform's side (the range read, the door, the change
signal) is [liveworkspace sheet-sources.md](../../../../liveworkspace/docs/specs/004-index/sheet-sources.md).

- **The source** (`chartSheetSource`, `@liveworkspace/element-model/chart-sheet-source`) names the plan, the sheet and
  the range by stable row and column ids (so rows inserted inside it are read, and moves are followed), with the
  plan's and sheet's names, the range as A1 text and when it was last read (`readAt`).
- **The first read waits for sign-in.** The first read of each range goes out once sign-in has answered and the
  design has loaded, and carries the site's grant, so it is read with the person's own access (never an
  anonymous read first) and the plan counts the site as watching from that first read: the first change to the
  sheet updates the chart (Work Tracker 1215). Meanwhile the saved values show; if sign-in has not answered
  within 10 seconds the line says "saved" as for a reader without access, and the read still goes once it does.
- **Keeping in step.** While the site is open, each linked chart on the open tab is read on open, on a tab change
  and whenever its sheet changes (the room's `source-changed` frame), never by polling. Each person reads with their
  own access:
  - who can open the plan sees the values it holds now; an Editor's editor also saves them on the chart, quietly (no
    undo step), so the saved values follow;
  - who cannot open the plan (or has lost access, or the plan or sheet was deleted) sees the values last saved on the
    chart, and the line says "saved 2 hours ago" with no Update;
  - when the read fails (offline, the plan's app down) the line says "Couldn't update" and Update tries again.
- **A site saved Offline** has no room, so no change signal reaches it: its linked charts are read on
  open, on a tab change and on Update, each with the person's own access, and draw the saved values when offline.
- **The range breaks** when a corner row or column is deleted: the chart keeps its values, and the line says "The
  linked range is gone" with **Change…** to pick it again. Update is not offered then: a read of a range that is gone
  is refused again (Work Tracker 1212).
- **Unlink** removes the source and keeps the last values, as one undo step.
- **Not linked yet.** A chart can be meant to come from a sheet before one is linked (`chartSheetPending`): a
  template's chart whose numbers belong in a sheet (livedocuments' Status Report, Work Tracker 1281). Until a sheet is
  linked it never passes its sample numbers off as real: its marks draw faded, under a centred chip, a sheet glyph and
  "Not linked to a sheet yet", on the canvas, in a thumbnail and in every export (SVG, PNG, PDF), whoever looks. The
  chip takes no pointer, so the chart selects and drags as any. Its Data section opens with "Sample numbers, meant to
  come from a sheet." and, for an Editor, **Link to Sheet** and **Use These Numbers** (they become the chart's own and
  the mark goes, one undo step). Linking drops the mark in the link's own undo step; Unlink never sets it again. A hand
  edit to the rows keeps it until Use These Numbers. The mark names no other item, so copies, exports and Community
  copies keep it. A Participant and a Viewer see the faded chart and its chip, never the actions.
- **Exports and copies.** An export (SVG, PNG, PDF, the site's file) draws the saved values and the file carries no
  source, as does a copy made through a Community link and a Community visitor's read. A duplicate, a copy-paste or a
  tab copied within livesites keeps the source.
- **Who may.** Link to Sheet, Update, Change and Unlink are an Editor's (`can.level === 'edit'`, not read only). A
  Participant and a Viewer see the line and the live values on the terms above; they never write.
- **Telemetry.** `Element·Changed·ChartSheetLink` on Link, `Element·Changed·ChartSheetUnlink` on Unlink.

## Live data from a plan

A chart, and a table, can take its numbers from more of a liveplanner plan than a Sheet range (Work Tracker 1368): the
platform's [live-data.md](../../../../liveworkspace/docs/specs/004-index/live-data.md) sets the sources, the reads and
the bounds; this site's side is the shared workbench copy above.

- **Freeze** keeps the numbers and stops reading ("Frozen · as of 12 Nov"); **Unfreeze** reads again. Both are one
  undo step.
- **Tables.** A table's Data section offers the same **From a Plan…**. Linked, its cells are the read (a header row,
  then a row per category), not typed into, and its look stays the Editor's; Unlink keeps the cells.
- **An empty read.** A read that holds nothing (a board counted by label where no card has one, a range a filter
  empties) draws an empty chart, never the sample numbers a new chart drops with.
- **Readers without the plan** see the snapshot, never the live source; exports, thumbnails, Offline and Community
  copies draw the snapshot and carry no link.
- **Who may.** From a Plan, Update, Freeze, Unfreeze, Change and Unlink are an Editor's; a Participant and a Viewer see
  the mark and the numbers on their own access.
- **Telemetry.** `Element·Changed·ChartBoardLink`, `ChartMetricLink`, `TableLiveLink`, `LiveDataFreeze` and
  `LiveDataUnfreeze`, beside `ChartSheetLink` and `ChartSheetUnlink`.

## Chart palettes

Without a chart-level palette, saying "this chart is greys" would mean opening
the data editor and setting a colour on every row by hand, and a row added later
would still come out in the theme's colours.

`chartPalette` (a `ChartPaletteId` from `../packages/element-model/src/chart-palettes.ts`)
slots in as the middle rung: **per-datum colour > the chart's palette > the tab
theme's > the built-in ramp**. Stored as an id, so it keeps applying as the data
grows, and it never touches the data, so a slice somebody coloured on purpose
keeps its colour.

Eight ship, eight colours each: **Vivid** (the built-in ramp, named so it can be
picked deliberately rather than only landed on), **Ocean**, **Forest**,
**Sunset**, **Berry**, **Earth**, **Grey** (for print, and for a chart whose
point is the shape of the data), **Contrast** (maximally separated hues, for the
chart read from the back of a room). A palette's first two colours, the two largest slices or the first two series, stay plainly apart (a
CIELAB ΔE of 15 or more), so even Forest's dark run starts green-900 then green-700.

## Legend

A `legend` shape: a card of colour-coded rows, a dot and a label each, in the
**Data** palette category. It is a KEY, not a chart, so it carries no values and
no geometry to argue about, and nothing on it is clickable: the colours and the
words are edited from the menu's **Legend** section, where every other data
shape's rows are edited.

`legendItems` is `{ label, color? }[]`, bounded in `validate.ts`. The colour is
**optional** and falls back to the chart palette by index, which is what makes a
legend dropped beside a chart already match it: first row, first slice. A row
added from the menu is created with no colour for the same reason, so it picks up
the next colour rather than leaving a blank swatch to go and fill in. Setting a
legend's own `chartPalette` re-colours every uncoloured row, so a legend and a
chart set to the same palette stay in step. It is set from the **Palette** tiles at
the foot of the Legend section (the same eight as a chart's Presets, with a reset
back to the theme's ramp); the legend's Presets grid keeps the card looks, which
colour the card itself.

The **Legend** section also carries **Text Size** (the same slider, without Scale), on
the same `legendFontPx` scale as a chart's key, so a Legend beside a chart can
match it. The dot and row pitch scale with it.

Self-drawing (`isSelfDrawingShape`), so no centred label editing, and its wrapper
paints no box; `LegendView` draws the card from the element's fill + stroke, and
`svgLegendShape` draws the same thing for exports and thumbnails.

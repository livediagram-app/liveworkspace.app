// Boxed-element type definitions (shape / text / table / sticky / image /
// freehand / annotation / link-card), split out of index.ts to keep it under
// the ~1000-line budget. Pure types; re-exported through index.ts so the
// public `@liveplanner/project` surface is unchanged. ElementLink + the enums
// stay in index.ts and are imported here (type-only, so no runtime cycle).
import type { Finish } from '@liveworkspace/element-model/finish';
import type {
  CardSearchFilter,
  ForecastSettings,
  PlanBoardSetup,
  PlanViewId,
  SwimlaneBy,
} from '@liveplanner/items';
import type { TextRun } from '@liveworkspace/model-core/rich-text';
import type { CommentThread } from './comments';
import type { CellCommentThreads } from './cell-comments';
import type { ElementAction } from '@liveworkspace/element-model/element-action';
import type {
  BorderStroke,
  BorderStyle,
  BorderRadius,
} from '@liveworkspace/model-core/border-style';
import type { ElementShadow } from '@liveworkspace/element-model/shadow';
import type { ShapeMarker } from '@liveworkspace/model-core/shape-marker';
import type { AccentEdge } from '@liveworkspace/element-model/accent-edge';
import type { PenColourName } from '@liveworkspace/element-model/pen-colours';
import type { QuickSwatchSlot } from '@liveworkspace/element-model/quick-swatches';
import type { ChartPaletteId } from '@liveworkspace/element-model/chart-palettes';
import type { ChartVariant } from '@liveworkspace/element-model/chart-types';
import type { ChartSource, SheetAnchor } from './chart-source';
import type { PickerSource, SessionButtonConfig } from './behaviour-config';
import type { IconSize } from '@liveworkspace/model-core/icon-size';
import type { IconWeight } from '@liveworkspace/model-core/icon-weight';
import type { EmbedProvider } from './youtube';
import type { ParticipantResponse } from './responses';
import type { HeroCaption } from '@liveworkspace/element-model/web-components';
import type {
  AnimationSpeed,
  ElementId,
  ElementLink,
  IconAnimation,
  IconPosition,
  LineSeries,
  Padding,
  PieAnim,
  PieSlice,
  ShapeKind,
  TextAlignX,
  TextAlignY,
  TextSize,
  TextSizePreset,
} from './index';

// Where a chart's legend sits relative to the plot (docs/specs/009-elements/pie-chart.md). 'off' is modelled
// separately by `chartLegend: false`, so this only covers the four placements.
export type ChartLegendPosition = 'top' | 'right' | 'bottom' | 'left';

export type ShapeElement = {
  id: ElementId;
  type: 'shape';
  // Layer membership (docs/specs/006-project/layers.md): id of the Tab.layers entry this element
  // renders inside. Absent / unknown = the tab's default layer, so every
  // element authored before layers existed keeps rendering unchanged.
  // Carried by every element variant (arrows included, see index.ts).
  layerId?: string;
  shape: ShapeKind;
  // Registry key for the glyph (e.g. 'server', 'database', 'user'). Two
  // uses: when `shape === 'icon'` it IS the element (glyph above an
  // optional caption); on any OTHER shape kind it's an inline icon shown
  // beside the shape's text label (drag an icon onto a shape, or add one
  // while a shape is selected). The valid keys + their SVG live in the
  // editor app's icon catalogue; an unknown key falls back to a placeholder
  // glyph so a project authored against a newer catalogue still renders.
  iconId?: string;
  // Registry key for a `sticker` shape's art (docs/specs/010-palette/stickers.md) — e.g.
  // 'emoji-thumbs-up', 'badge-blocked'. Only meaningful when
  // `shape === 'sticker'`; the entry resolves in the sticker catalogue
  // (@liveworkspace/icons), and an unknown key renders nothing rather than
  // guessing, so a project authored against a newer catalogue still opens.
  //
  // Kept separate from `iconId` on purpose: an element that predates
  // docs/specs/010-palette/stickers.md carries an emoji as an `iconId` on an `icon` shape and must
  // keep rendering as one. See `isLegacyEmojiIconId`.
  stickerId?: string;
  // Looping animation for an `icon` shape's glyph (docs/specs/008-canvas/canvas-and-palette.md "Animated icons").
  // Icons get their own motion set (IconAnimationTiles), since a spinning gear /
  // beating heart wants glyph-level motion. Undefined = static. Applied as a
  // `lvd-icon-*` CSS class on the glyph by IconGlyph / IconPrims.
  iconAnimation?: IconAnimation;
  // Loop speed for `iconAnimation`
  // (a duration multiplier fed to the `lvd-icon-*` keyframes via
  // `--lvd-icon-anim-speed`). Undefined = the shared default ('slow').
  iconAnimationSpeed?: AnimationSpeed;
  // Whether `iconAnimation` loops. Undefined / true = loop forever (the
  // default); false = play once and hold.
  iconAnimationRepeat?: boolean;
  // Fixed render size for a Technology (brand) icon's tile (docs/specs/010-palette/technology-icons.md):
  // the mark draws at ICON_SIZE_PX[iconSize] regardless of the element's
  // box, so resizing the element never inflates the chip. Undefined = the
  // default preset ('md'). Ignored by line-art icons, which keep scaling
  // with their box.
  iconSize?: IconSize;
  // Line weight of a line-art icon glyph (docs/specs/004-interface-design/iconography.md): thin / regular /
  // bold on-screen stroke. Undefined = regular. Ignored by Technology marks, which are filled tiles.
  iconWeight?: IconWeight;
  // Where the inline icon sits relative to the shape's text label (only
  // meaningful on a non-'icon' shape carrying an `iconId`). Defaults to
  // 'left' when unset. Chosen by which side of the shape the icon was
  // dropped on.
  iconPosition?: IconPosition;
  x: number;
  y: number;
  width: number;
  height: number;
  label?: string;
  locked?: boolean;
  textSize?: TextSize;
  textAlignX?: TextAlignX;
  textAlignY?: TextAlignY;
  // Inline label styling. Each is independent so you can combine
  // bold + italic + underline + strikethrough however you like.
  // Stored on the element (not derived from a className) so saved
  // projects round-trip the formatting.
  textBold?: boolean;
  textItalic?: boolean;
  textUnderline?: boolean;
  textStrikethrough?: boolean;
  // Font-family id (see ../packages/model-core/src/fonts.ts — e.g. 'inter', 'caveat').
  // Unset = inherit the tab's font (Tab.font), which itself falls back to
  // the editor default. Stored as a stable id and mapped to a CSS stack
  // at render time so saved projects round-trip independent of the
  // catalogue's exact font stacks.
  font?: string;
  // Drawing style (docs/specs/008-canvas/finish.md); unset follows the tab's.
  finish?: Finish;
  fillColor?: string;
  strokeColor?: string;
  // A whiteboard marker's named colour (docs/specs/004-interface-design/colour-picker.md):
  // drawn in the version tuned for the viewer's board (penColourHex) when `strokeColor` is unset.
  penColour?: PenColourName;
  textColor?: string;
  // A whiteboard stock colour for the label's text (docs/specs/007-editor/editor-modes.md
  // "Imported and pasted content"): drawn in the version tuned for the viewer's board when
  // `textColor` is unset.
  penTextColour?: PenColourName;
  // Fill for a shape's heading area (docs/specs/008-canvas/canvas-and-palette.md). Unset falls back to its own
  // default.
  headerFill?: string;
  // When set, theme transforms (recolour / switch / reset) leave this
  // shape's `fillColor` alone, so an intrinsic fill survives a theme
  // change the way a sticky note keeps its amber. Used by template
  // scaffolds whose fills carry meaning that a single theme element-fill
  // would erase — e.g. the Gantt chart's per-milestone bar colours,
  // which must stay distinct so the timeline reads as separate tasks.
  // Stroke + text still theme normally.
  themeLockFill?: boolean;
  // The element is one size for life: no resize handles, union-scales move
  // it without scaling it, and the menu's Size category stays away. The fixed-size SHAPE kinds (the session
  // button, docs/specs/012-collaboration/session-button.md) get the same treatment from their kind. See
  // isFixedSizeElement.
  fixedSize?: boolean;
  // Border styling (shapes + stickies). Each is a preset bucket so
  // saved projects round-trip without carrying arbitrary numeric
  // values; the renderer maps to pixel widths / SVG dasharrays /
  // border-radius pixels (BORDER_STROKE_PX, BORDER_DASH_ARRAY,
  // BORDER_RADIUS_PX further down).
  strokeWidth?: BorderStroke;
  strokeStyle?: BorderStyle;
  borderRadius?: BorderRadius;
  // A coloured bar along one edge of a box shape (docs/specs/008-canvas/accent-edge.md); absent = none. Only
  // the kinds in ACCENT_EDGE_SHAPES draw it. Its colour is its own, else the border's as drawn.
  accentEdge?: AccentEdge;
  accentEdgeColor?: string;
  // Colour-preset binding (docs/specs/010-palette/style-presets.md). When a one-click colour preset is applied
  // to a shape, we store the preset's stable id (e.g. 'bold', 'soft',
  // 'branch-0') alongside the concrete fill / stroke / text it wrote. This lets
  // a later theme change RE-DERIVE the preset for the new theme (the Bold look
  // of theme B instead of staying pinned to theme A's Bold colours) rather than
  // treating the preset colours as an immovable manual override. Cleared the
  // moment the user hand-edits a colour or resets to theme, since the binding
  // no longer holds. Only meaningful on shapes.
  colorPreset?: string;
  // Quick-swatch bindings (docs/specs/008-canvas/quick-style-panel.md): the slot (1-6) a stroke or
  // background colour was picked from in the quick style panel, stored beside
  // the concrete colour so a theme change re-derives it from the new theme's
  // same slot. Cleared the moment that colour is set any other way.
  strokeSwatch?: QuickSwatchSlot;
  fillSwatch?: QuickSwatchSlot;
  // Session button (docs/specs/012-collaboration/session-button.md): which session tool pressing this element starts
  // for the room, and its one setting. Only meaningful on 'session-button';
  // absent means a default five-minute timer, so a button authored without one
  // still does something sensible.
  session?: SessionButtonConfig;
  // Picker (docs/specs/012-collaboration/picker.md): where the candidates come from, the written list when
  // that source is 'options', and the last result — kept on the element so the
  // canvas still shows it after a reload. Only meaningful on the 'picker' kind.
  pickerSource?: PickerSource;
  pickerOptions?: string[];
  pickerResult?: string;
  // Remove Once Drawn (docs/specs/012-collaboration/picker.md "Remove once drawn"): when on, a drawn
  // name leaves the pool until a Reset. `pickerDrawn` is the names drawn since the last Reset, in
  // order, written in the same update as the result so the pick and the pool never disagree.
  pickerRemoveDrawn?: boolean;
  pickerDrawn?: string[];
  // When the last roll was pressed (epoch ms), written with the result. Every press writes a new one, so the
  // room replays the spin even when the same name lands twice in a row (picker.md "The room watches").
  pickerRolledAt?: number;
  // --- The collaboration family (docs/specs/012-collaboration/participant-responses.md, decision-record.md) ---------------------
  // One value per participant (docs/specs/012-collaboration/participant-responses.md), the temperature check's
  // readings. At most one entry per participant: re-casting REPLACES,
  // via `setResponse`. Bounded in validate.ts.
  responses?: ParticipantResponse[];
  // Which round of answers this card is on (docs/specs/012-collaboration/collab-race-hardening.md): a random id
  // minted by each clear or reset. Answers travel as their own
  // element deltas stamped with it, so one cast before a clear can't land in
  // the round after, and an element update for the SAME round leaves the
  // receiver's answers alone. Absent until the first clear.
  collabRound?: string;
  // Data charts (docs/specs/009-elements/pie-chart.md): the labelled data + its optional animation, shared
  // by the pie + bar chart kinds (the `pie*` names are kept for data
  // round-trip). `chartLegend` toggles the legend (default on).
  pieSlices?: PieSlice[];
  pieAnim?: PieAnim;
  pieAnimSpeed?: AnimationSpeed;
  pieAnimRepeat?: boolean;
  chartLegend?: boolean;
  // Show Values (docs/specs/009-elements/pie-chart.md): each mark's number printed on the chart. Absent = off.
  chartValues?: boolean;
  // Show Axis (docs/specs/009-elements/pie-chart.md): the value axis, its tick labels and gridlines. Absent = off.
  chartAxis?: boolean;
  // Legend placement (docs/specs/009-elements/pie-chart.md); ignored when `chartLegend` is false. Missing /
  // undefined === 'right', the historical default.
  chartLegendPosition?: ChartLegendPosition;
  // Chart type (docs/specs/009-elements/pie-chart.md "Chart types"): which of its kind's types a chart draws as
  // (bar-chart `horizontal`, line-chart `area` / `scatter`, pie-chart `doughnut`); absent, or one its kind does not
  // take, is the kind's first (Column, Line, Pie).
  chartVariant?: ChartVariant;
  // Line chart (docs/specs/009-elements/pie-chart.md): the shared x-axis categories + one or more named
  // series (CSV-importable). Only meaningful on the 'line-chart' kind.
  lineCategories?: string[];
  lineSeries?: LineSeries[];
  // Chart palette (docs/specs/009-elements/pie-chart.md): which categorical ramp the slices / series take
  // when they carry no colour of their own. Only meaningful on the chart
  // kinds; absent = the tab theme's palette, as before.
  chartPalette?: ChartPaletteId;
  // A chart drawn from a sheet range (docs/specs/029-sheets/sheet.md "Charts"): its data is read live from there,
  // the fields above holding the last read. Only meaningful on the pie, bar and line chart kinds.
  chartSource?: ChartSource;
  // Where a chart drawn from a sheet sits in its Sheet (docs/specs/029-sheets/sheet.md "Charts"): the Sheet draws it
  // over its cells and the canvas does not. Only meaningful with chartSource; absent = it floats over the canvas.
  sheetAnchor?: SheetAnchor;
  // Plan board set-up and Plan card reference (docs/specs/026-plan/plan-board.md). Only meaningful on
  // the 'plan-board' and 'plan-card' kinds; the items they show live in the project's item store.
  planBoard?: PlanBoardSetup;
  planCard?: PlanCardRef;
  // Plan view (docs/specs/026-plan/plan-views.md): which view of the project's cards a 'plan-view' shows.
  planView?: PlanViewRef;
  // Sheet (docs/specs/029-sheets/sheet.md): which sheet of the project's sheet store a 'plan-sheet' frames.
  planSheet?: PlanSheetRef;
  // A Sheet's cell comment threads (docs/specs/029-sheets/sheet.md "Cell comments"), keyed `rowId:colId`. Only on
  // a 'plan-sheet'; written by comment deltas, like `commentThread`.
  cellComments?: CellCommentThreads;
  // Status marker (docs/specs/009-elements/shape-markers.md): a small glyph (traffic-light dot / checkbox) shown
  // just left of the label, or centred when the shape has no label. `markerSize`
  // is a TextSize preset where 'scale' tracks the element's text size (never a px: a marker is a dot).
  marker?: ShapeMarker;
  markerSize?: TextSizePreset;
  aspectLocked?: boolean;
  opacity?: number; // 0..1, defaults to 1
  // Drop shadow (docs/specs/008-canvas/element-shadows.md). Absent = no shadow; see shadow.ts.
  shadow?: ElementShadow;
  // Clockwise rotation in degrees about the element's centre. Absent
  // or 0 means unrotated. See docs/specs/008-canvas/canvas-and-palette.md "Rotation".
  rotation?: number;
  link?: ElementLink;
  commentThread?: CommentThread;
  // Assigned action (docs/specs/012-collaboration/assigned-actions.md): at most one per element, non-undoable like
  // the comment thread. See element-action.ts.
  action?: ElementAction;
  // An Action panel's list (docs/specs/012-collaboration/action-panel.md "The data"): the card holds many
  // actions where an ordinary element holds one. Read through elementActions.
  actions?: ElementAction[];
  // Optional note. Distinct from `commentThread`: one note per
  // element, no author / timestamp / multi-message structure, just a
  // small project the user can leave on any shape / text / sticky to
  // capture private context. Empty string strips the field on commit
  // (see `setNote` in useEditorNotes.ts) so persisted JSON stays clean.
  note?: string;
  // Per-range note formatting (docs/specs/009-elements/rich-text-notes.md): runs carrying bold / italic /
  // underline / heading / link deltas. `note` stays the plain-text mirror,
  // always === runsPlainText(noteRich). Absent = an unformatted note, which
  // renders exactly as it always did.
  noteRich?: TextRun[];
  padding?: Padding;
  // Per-range label formatting (docs/specs/008-canvas/canvas-and-palette.md): runs storing only the deltas
  // over the whole-element text* fields above. Absent, empty, or a single
  // override-free run => the legacy whole-element render. `label` is
  // always kept === runsPlainText(richText). See rich-text.ts.
  richText?: TextRun[];
};

// --- Text ------------------------------------------------------------------

// How a text box sizes itself (TextElement.sizing): 'fit' to its words, or 'wrap' at a set width.
export type TextSizing = 'fit' | 'wrap';

export type TextElement = {
  id: ElementId;
  type: 'text';
  // Who added it, when a Participant did (docs/specs/013-workspace/share-roles.md "What a Participant changes"):
  // the server-derived adder key the room stamped. Absent on everything an Editor added. Never set by a client.
  addedBy?: string;
  // Layer membership (docs/specs/006-project/layers.md) — see ShapeElement.layerId.
  layerId?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  label?: string;
  locked?: boolean;
  textSize?: TextSize;
  textAlignX?: TextAlignX;
  textAlignY?: TextAlignY;
  // Inline label styling. Each is independent so you can combine
  // bold + italic + underline + strikethrough however you like.
  // Stored on the element (not derived from a className) so saved
  // projects round-trip the formatting.
  textBold?: boolean;
  textItalic?: boolean;
  textUnderline?: boolean;
  textStrikethrough?: boolean;
  // Font-family id (see ../packages/model-core/src/fonts.ts — e.g. 'inter', 'caveat').
  // Unset = inherit the tab's font (Tab.font), which itself falls back to
  // the editor default. Stored as a stable id and mapped to a CSS stack
  // at render time so saved projects round-trip independent of the
  // catalogue's exact font stacks.
  font?: string;
  // Drawing style (docs/specs/008-canvas/finish.md); unset follows the tab's.
  finish?: Finish;
  fillColor?: string;
  strokeColor?: string;
  textColor?: string;
  // A whiteboard stock colour for the text (docs/specs/007-editor/editor-modes.md "Imported and
  // pasted content"): drawn in the version tuned for the viewer's board when `textColor` is unset.
  penTextColour?: PenColourName;
  // Quick-swatch binding (docs/specs/008-canvas/quick-style-panel.md): the slot (1-6) the text
  // colour was picked from in the quick style panel's Text colour row, so a
  // theme change re-derives it. Cleared the moment the colour is set any other way.
  textSwatch?: QuickSwatchSlot;
  // Fill for an element's HEADING area, where it has one distinct from its
  // body: a table's header row (docs/specs/008-canvas/canvas-and-palette.md) and a lane's title gutter
  // (docs/specs/009-elements/lane.md). Unset falls back to each one's own historical default, a
  // tint of the grid stroke for a table and a 10% wash of the lane's stroke
  // for a lane, so an unset heading looks exactly as it always did.
  //
  // Separate from `fillColor` because they are separate surfaces: a lane's
  // body and its title strip are the two halves a swimlane is made of, and
  // wanting a coloured heading over a plain body is the normal case, not an
  // exotic one.
  headerFill?: string;
  aspectLocked?: boolean;
  opacity?: number; // 0..1, defaults to 1
  // Clockwise rotation in degrees about the element's centre. Absent
  // or 0 means unrotated. See docs/specs/008-canvas/canvas-and-palette.md "Rotation".
  rotation?: number;
  link?: ElementLink;
  commentThread?: CommentThread;
  // Assigned action (docs/specs/012-collaboration/assigned-actions.md): at most one per element, non-undoable like
  // the comment thread. See element-action.ts.
  action?: ElementAction;
  // Optional note. Distinct from `commentThread`: one note per
  // element, no author / timestamp / multi-message structure, just a
  // small project the user can leave on any shape / text / sticky to
  // capture private context. Empty string strips the field on commit
  // (see `setNote` in useEditorNotes.ts) so persisted JSON stays clean.
  note?: string;
  // Per-range note formatting (docs/specs/009-elements/rich-text-notes.md): runs carrying bold / italic /
  // underline / heading / link deltas. `note` stays the plain-text mirror,
  // always === runsPlainText(noteRich). Absent = an unformatted note, which
  // renders exactly as it always did.
  noteRich?: TextRun[];
  padding?: Padding;
  // Per-range label formatting (docs/specs/008-canvas/canvas-and-palette.md); see ShapeElement.richText.
  richText?: TextRun[];
  // How the box sizes itself (docs/specs/007-editor/editor-modes.md "A text box's sizing"):
  // 'fit', the width follows the words up to the wrap width and the height hugs the lines (clicked
  // into place in Draw mode); 'wrap', the width is set and the height hugs the lines (dragged out
  // or resized in Draw mode). Absent = a fixed box, its text wrapping inside it. Honoured in both
  // editor modes and for everyone.
  sizing?: TextSizing;
  // Multiplier on the label size, set by a Shift resize of a whiteboard text box
  // (docs/specs/007-editor/editor-modes.md "A text box's sizing"). Absent = 1.
  textScale?: number;
};

// --- Tables ----------------------------------------------------------------

// An editable grid. `cells` is row-major (`cells[r][c]`) and is the
// source of truth for the grid size: `cells.length` rows, each row the
// same length = the column count (helpers keep it rectangular). A
// double-click on a cell edits its text in place. The whole table
// resizes via the normal element handles (cells share the space
// evenly); per-column / per-row sizing can come later. The first row
// is rendered as a header when `headerRow` is set.
export type TableCellStyle = {
  // Per-cell overrides of the table's text styling (each falls back
  // to the table default when unset).
  bg?: string;
  textColor?: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  textSize?: TextSize;
  alignX?: TextAlignX;
  // Optional per-cell link (tab / project / element / external URL).
  // Lives on the cell style so it rides the same parallel `cellStyles`
  // grid the table helpers already splice on row / column edits, staying
  // aligned with no extra bookkeeping (docs/specs/008-canvas/canvas-and-palette.md).
  link?: ElementLink;
};

export type TableElement = {
  id: ElementId;
  type: 'table';
  // Layer membership (docs/specs/006-project/layers.md) — see ShapeElement.layerId.
  layerId?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  // Row-major cell text. Always rectangular (every row same length).
  cells: string[][];
  // Render the first row as a header (tinted band + bold text).
  headerRow?: boolean;
  // Render the first column as a header (same treatment). Combinable
  // with headerRow (the corner cell is then both).
  headerColumn?: boolean;
  // Alternating body-row background tint (a 'zebra' table).
  zebra?: boolean;
  // The table look this was painted with (docs/specs/010-palette/style-presets.md), if any: the id of a
  // `tableColorPresets` entry. Stored for the same reason a shape stores
  // `colorPreset` — the colours below are resolved values, so without the id a
  // theme change cannot tell "the theme's Banded" from four hand-picked
  // colours, and the table strands on the old theme. Cleared the moment any of
  // those colours (or the banding) is set by hand.
  tablePreset?: string;
  // Per-cell style overrides, row-major + aligned with `cells`
  // (null = inherit the table defaults). Splices alongside cells
  // when rows / columns are added or removed.
  cellStyles?: (TableCellStyle | null)[][];
  // Header-band TEXT colour, independent of the body cells. Unset = the cell
  // text colour. (The band's FILL is the shared `headerFill` on the base
  // element: a table's header row and a lane's title gutter are the same
  // idea, so they are the same field.)
  headerTextColor?: string;
  // Per-column width override in element-space px. An entry of
  // null / undefined (or a short array) means "auto": that column
  // shares the remaining width as a 1fr track. Lets some columns
  // be pinned while the rest fill the space.
  colWidths?: (number | null)[];
  // Per-row height override in element-space px (null / undefined =
  // auto: shares the remaining height as a 1fr track).
  rowHeights?: (number | null)[];
  // Tables have no single label (cells carry the text). Declared as an
  // always-undefined optional so the generic "boxed element has a
  // label" code paths (export, search) compile without a
  // per-type guard, mirroring ImageElement.
  label?: string;
  locked?: boolean;
  // Text controls apply to every cell uniformly (a table is one styled
  // grid, not per-cell formatting — that can come later).
  textSize?: TextSize;
  textAlignX?: TextAlignX;
  textAlignY?: TextAlignY;
  textBold?: boolean;
  textItalic?: boolean;
  textUnderline?: boolean;
  textStrikethrough?: boolean;
  // Font-family id (see ../packages/model-core/src/fonts.ts — e.g. 'inter', 'caveat').
  // Unset = inherit the tab's font (Tab.font), which itself falls back to
  // the editor default. Stored as a stable id and mapped to a CSS stack
  // at render time so saved projects round-trip independent of the
  // catalogue's exact font stacks.
  font?: string;
  // Drawing style (docs/specs/008-canvas/finish.md); unset follows the tab's.
  finish?: Finish;
  // fillColor tints the cell background; strokeColor draws the grid
  // lines + border; textColor is the cell text.
  fillColor?: string;
  strokeColor?: string;
  textColor?: string;
  // Fill for an element's HEADING area, where it has one distinct from its
  // body: a table's header row (docs/specs/008-canvas/canvas-and-palette.md) and a lane's title gutter
  // (docs/specs/009-elements/lane.md). Unset falls back to each one's own historical default, a
  // tint of the grid stroke for a table and a 10% wash of the lane's stroke
  // for a lane, so an unset heading looks exactly as it always did.
  //
  // Separate from `fillColor` because they are separate surfaces: a lane's
  // body and its title strip are the two halves a swimlane is made of, and
  // wanting a coloured heading over a plain body is the normal case, not an
  // exotic one.
  headerFill?: string;
  strokeWidth?: BorderStroke;
  strokeStyle?: BorderStyle;
  aspectLocked?: boolean;
  opacity?: number; // 0..1, defaults to 1
  rotation?: number;
  link?: ElementLink;
  commentThread?: CommentThread;
  // Assigned action (docs/specs/012-collaboration/assigned-actions.md): at most one per element, non-undoable like
  // the comment thread. See element-action.ts.
  action?: ElementAction;
  note?: string;
  // Per-range note formatting (docs/specs/009-elements/rich-text-notes.md): runs carrying bold / italic /
  // underline / heading / link deltas. `note` stays the plain-text mirror,
  // always === runsPlainText(noteRich). Absent = an unformatted note, which
  // renders exactly as it always did.
  noteRich?: TextRun[];
  padding?: Padding;
};

// --- Sticky notes ----------------------------------------------------------

export type StickyElement = {
  id: ElementId;
  type: 'sticky';
  // Who added it, when a Participant did: see TextElement.addedBy.
  addedBy?: string;
  // Layer membership (docs/specs/006-project/layers.md) — see ShapeElement.layerId.
  layerId?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  label?: string;
  locked?: boolean;
  // One size for life — see ShapeElement.fixedSize / isFixedSizeElement.
  fixedSize?: boolean;
  textSize?: TextSize;
  textAlignX?: TextAlignX;
  textAlignY?: TextAlignY;
  // Inline label styling. Each is independent so you can combine
  // bold + italic + underline + strikethrough however you like.
  // Stored on the element (not derived from a className) so saved
  // projects round-trip the formatting.
  textBold?: boolean;
  textItalic?: boolean;
  textUnderline?: boolean;
  textStrikethrough?: boolean;
  // Font-family id (see ../packages/model-core/src/fonts.ts — e.g. 'inter', 'caveat').
  // Unset = inherit the tab's font (Tab.font), which itself falls back to
  // the editor default. Stored as a stable id and mapped to a CSS stack
  // at render time so saved projects round-trip independent of the
  // catalogue's exact font stacks.
  font?: string;
  // Drawing style (docs/specs/008-canvas/finish.md); unset follows the tab's.
  finish?: Finish;
  fillColor?: string;
  strokeColor?: string;
  textColor?: string;
  // A whiteboard stock colour for the note's text (docs/specs/007-editor/editor-modes.md
  // "Imported and pasted content"), drawn in its board's version when `textColor` is unset.
  penTextColour?: PenColourName;
  // Fill for an element's HEADING area, where it has one distinct from its
  // body: a table's header row (docs/specs/008-canvas/canvas-and-palette.md) and a lane's title gutter
  // (docs/specs/009-elements/lane.md). Unset falls back to each one's own historical default, a
  // tint of the grid stroke for a table and a 10% wash of the lane's stroke
  // for a lane, so an unset heading looks exactly as it always did.
  //
  // Separate from `fillColor` because they are separate surfaces: a lane's
  // body and its title strip are the two halves a swimlane is made of, and
  // wanting a coloured heading over a plain body is the normal case, not an
  // exotic one.
  headerFill?: string;
  aspectLocked?: boolean;
  opacity?: number; // 0..1, defaults to 1
  // Drop shadow (docs/specs/008-canvas/element-shadows.md). Absent = no shadow; see shadow.ts.
  shadow?: ElementShadow;
  // Clockwise rotation in degrees about the element's centre. Absent
  // or 0 means unrotated. See docs/specs/008-canvas/canvas-and-palette.md "Rotation".
  rotation?: number;
  link?: ElementLink;
  commentThread?: CommentThread;
  // Assigned action (docs/specs/012-collaboration/assigned-actions.md): at most one per element, non-undoable like
  // the comment thread. See element-action.ts.
  action?: ElementAction;
  // Optional note. Distinct from `commentThread`: one note per
  // element, no author / timestamp / multi-message structure, just a
  // small project the user can leave on any shape / text / sticky to
  // capture private context. Empty string strips the field on commit
  // (see `setNote` in useEditorNotes.ts) so persisted JSON stays clean.
  note?: string;
  // Per-range note formatting (docs/specs/009-elements/rich-text-notes.md): runs carrying bold / italic /
  // underline / heading / link deltas. `note` stays the plain-text mirror,
  // always === runsPlainText(noteRich). Absent = an unformatted note, which
  // renders exactly as it always did.
  noteRich?: TextRun[];
  padding?: Padding;
  // Per-range label formatting (docs/specs/008-canvas/canvas-and-palette.md); see ShapeElement.richText.
  richText?: TextRun[];
};

// --- Images ---------------------------------------------------------------

// An empty picture placeholder used by diagram and Pages templates. liveplanner keeps no uploaded
// pictures, so `imageId` is never resolved to bytes and the element always draws its empty face;
// the kind goes with the other diagram kinds.
export type ImageElement = {
  id: ElementId;
  type: 'image';
  // Layer membership (docs/specs/006-project/layers.md) — see ShapeElement.layerId.
  layerId?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  // R2 object key for the uploaded bytes. Null when the user has
  // dropped a placeholder but not yet picked an image: the canvas
  // renders the dashed empty-state thumbnail in that case.
  imageId: string | null;
  // Captured at upload from the file's natural dimensions. Drives
  // the aspect-lock default + the "Reset to natural size" context-
  // menu action; the element's own width/height drive layout.
  naturalWidth?: number;
  naturalHeight?: number;
  // How the bitmap fills its box. Defaults to 'contain' (the whole image
  // shows, letterboxed) which suits screenshots / diagrams. 'cover' fills the
  // box (cropping) — used by the hero + avatar (docs/specs/008-canvas/canvas-and-palette.md, docs/specs/009-elements/web-components-and-no-groups.md) so a
  // photo fills the area / circle rather than letterboxing.
  objectFit?: 'cover' | 'contain';
  // Hero caption card (docs/specs/009-elements/web-components-and-no-groups.md): a themed card inset near the bottom of the
  // image carrying a title + a supporting line, in `fillColor` with
  // `textColor` (white by default). Present = shown; the palette's Hero is an
  // image created with one, and any image can gain or lose it from the menu.
  heroCaption?: HeroCaption;
  // Optional alt text (accessibility + future export-to-markdown).
  // Aliases as the element's `label` so the surrounding "boxed
  // element has a label" code paths (Markdown export, search
  // index) all see the alt text without needing an
  // ImageElement-specific branch.
  alt?: string;
  // Shared boxed-element fields. ImageElement doesn't render text
  // or borders inside the image (the bitmap fills the box), but the
  // shape / sticky / text variants do, and a wide swath of code
  // (format painter, Markdown / canvas export, Editor
  // panel state plumbing in Canvas.tsx) reads these fields off
  // every BoxedElement. Declaring them here as always-undefined
  // optionals keeps the TS union ergonomic without forcing every
  // call site to gate on `el.type !== 'image'`. Setting them on an
  // image is a no-op visually (the renderer ignores them).
  label?: string;
  textSize?: TextSize;
  textAlignX?: TextAlignX;
  textAlignY?: TextAlignY;
  textBold?: boolean;
  textItalic?: boolean;
  textUnderline?: boolean;
  textStrikethrough?: boolean;
  // Font-family id (see ../packages/model-core/src/fonts.ts — e.g. 'inter', 'caveat').
  // Unset = inherit the tab's font (Tab.font), which itself falls back to
  // the editor default. Stored as a stable id and mapped to a CSS stack
  // at render time so saved projects round-trip independent of the
  // catalogue's exact font stacks.
  font?: string;
  textColor?: string;
  fillColor?: string;
  strokeColor?: string;
  strokeWidth?: BorderStroke;
  strokeStyle?: BorderStyle;
  borderRadius?: BorderRadius;
  padding?: Padding;
  locked?: boolean;
  aspectLocked?: boolean;
  opacity?: number;
  // Drop shadow (docs/specs/008-canvas/element-shadows.md). Absent = no shadow; see shadow.ts.
  shadow?: ElementShadow;
  // Clockwise rotation in degrees about the element's centre. Absent
  // or 0 means unrotated. See docs/specs/008-canvas/canvas-and-palette.md "Rotation".
  rotation?: number;
  link?: ElementLink;
  commentThread?: CommentThread;
  // Assigned action (docs/specs/012-collaboration/assigned-actions.md): at most one per element, non-undoable like
  // the comment thread. See element-action.ts.
  action?: ElementAction;
  note?: string;
  // Per-range note formatting (docs/specs/009-elements/rich-text-notes.md): runs carrying bold / italic /
  // underline / heading / link deltas. `note` stays the plain-text mirror,
  // always === runsPlainText(noteRich). Absent = an unformatted note, which
  // renders exactly as it always did.
  noteRich?: TextRun[];
};

// Freehand "pencil tool" element (docs/specs/008-canvas/canvas-and-palette.md Pencil (freehand)
// subsection). A polyline sampled during a pointer drag, simplified
// + smoothed at commit, rendered as an inline SVG path inside the
// element's bounding box. Points are stored normalised into [0..1]
// across the box so resize scales the path proportionally;
// `closed: true` adds the closing segment + a theme fill (the
// "sketch a custom shape" path) when the user released near where
// they started.
export type FreehandElement = {
  id: ElementId;
  type: 'freehand';
  // Layer membership (docs/specs/006-project/layers.md) — see ShapeElement.layerId.
  layerId?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  /**
   * The stroke's points, normalised into its box, and a pen's pressure at each when it reported
   * one, packed into one block: base64 of a version byte, a flags byte and a little-endian record
   * per point (x u16, y u16, optional pressure u8). See docs/specs/006-project/stroke-points.md.
   * @format byte
   */
  packedPoints: string;
  // True when the path auto-closes (release-near-start). The
  // renderer adds `Z` + a fill; open paths render stroke-only.
  closed: boolean;
  // Highlighter strokes (docs/specs/006-project/stroke-points.md): the renderers swap the border
  // presets for the marker recipe — a wide round stroke, translucent
  // multiply blend, never filled. The stroke colour stays
  // user-overridable; the recipe owns translucency.
  pen?: 'highlighter';
  // Marker stroke width in px (docs/specs/006-project/stroke-points.md), chosen from the highlighter
  // banner's strength control at draw time. Absent = the default 14.
  penWidth?: number;
  // A whiteboard pen stroke's perfect-freehand streamline (docs/specs/007-editor/editor-modes.md
  // "Pens"; absent: a stroke stored before it was recorded, drawn with none). Its pressures, when
  // the pen reported them, ride in `packedPoints`. A pen stroke's points are its raw samples.
  streamline?: number;
  // A whiteboard marker's named colour (docs/specs/004-interface-design/colour-picker.md):
  // drawn in the version tuned for the viewer's board (penColourHex) when `strokeColor` is unset.
  penColour?: PenColourName;
  // Polygon-tool paths (docs/specs/008-canvas/finish.md "Polygons"): the canvas renderer draws straight
  // M/L segments instead of Catmull-Rom smoothing, so deliberately
  // placed corners stay corners. Absent on pencil / highlighter
  // strokes (which want the smoothing).
  straightEdges?: boolean;
  // Shared boxed-element fields, see ImageElement above for the
  // rationale: the union code paths (format painter, export,
  // Editor panel) all read these uniformly. Labels render
  // on top of the SVG path (BoxedElementView), fill / stroke /
  // border-width / border-style follow the Colours + Border
  // accordions, and the rest of the bag (lock, group, opacity,
  // link, comment, note) flows through the generic boxed-element
  // machinery; persisting the fields keeps copy / paste /
  // format-paint symmetrical with the other boxed kinds.
  label?: string;
  textSize?: TextSize;
  textAlignX?: TextAlignX;
  textAlignY?: TextAlignY;
  textBold?: boolean;
  textItalic?: boolean;
  textUnderline?: boolean;
  textStrikethrough?: boolean;
  // Font-family id (see ../packages/model-core/src/fonts.ts — e.g. 'inter', 'caveat').
  // Unset = inherit the tab's font (Tab.font), which itself falls back to
  // the editor default. Stored as a stable id and mapped to a CSS stack
  // at render time so saved projects round-trip independent of the
  // catalogue's exact font stacks.
  font?: string;
  textColor?: string;
  fillColor?: string;
  // Keep this fill through a theme change (themeColourFields), as a shape may: a drawn scene's colours.
  themeLockFill?: boolean;
  strokeColor?: string;
  strokeWidth?: BorderStroke;
  strokeStyle?: BorderStyle;
  borderRadius?: BorderRadius;
  padding?: Padding;
  locked?: boolean;
  aspectLocked?: boolean;
  opacity?: number;
  // Clockwise rotation in degrees about the element's centre. Absent
  // or 0 means unrotated. See docs/specs/008-canvas/canvas-and-palette.md "Rotation".
  rotation?: number;
  link?: ElementLink;
  commentThread?: CommentThread;
  // Assigned action (docs/specs/012-collaboration/assigned-actions.md): at most one per element, non-undoable like
  // the comment thread. See element-action.ts.
  action?: ElementAction;
  note?: string;
  // Per-range note formatting (docs/specs/009-elements/rich-text-notes.md): runs carrying bold / italic /
  // underline / heading / link deltas. `note` stays the plain-text mirror,
  // always === runsPlainText(noteRich). Absent = an unformatted note, which
  // renders exactly as it always did.
  noteRich?: TextRun[];
};

// --- Annotations -----------------------------------------------------------

// See docs/specs/009-elements/annotations.md. A fixed-size themed circle holding a note
// glyph: hover it to read its `note` floating above the canvas, click it to
// edit the note. It is a boxed element so it flows through every generic
// path (selection, drag, layering, lock, group, link, colours, comments,
// the note feature), but it does NOT resize (no handles) — it stays a tidy
// marker. There is no inline label; the content lives entirely in `note`.
// The shared boxed fields are declared (mostly always-undefined here) so the
// union code paths compile without per-type guards, mirroring ImageElement.
export type AnnotationElement = {
  id: ElementId;
  type: 'annotation';
  // Layer membership (docs/specs/006-project/layers.md) — see ShapeElement.layerId.
  layerId?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  // The note this marker carries. Edited via NotePopover / useEditorNotes,
  // previewed on hover. Empty string strips the field on commit.
  note?: string;
  // Per-range note formatting (docs/specs/009-elements/rich-text-notes.md): runs carrying bold / italic /
  // underline / heading / link deltas. `note` stays the plain-text mirror,
  // always === runsPlainText(noteRich). Absent = an unformatted note, which
  // renders exactly as it always did.
  noteRich?: TextRun[];
  // fillColor tints the circle; strokeColor draws the ring + the note glyph.
  // textColor is unused (no inline label) but declared for the generic
  // colour code paths.
  fillColor?: string;
  strokeColor?: string;
  textColor?: string;
  // Fill for an element's HEADING area, where it has one distinct from its
  // body: a table's header row (docs/specs/008-canvas/canvas-and-palette.md) and a lane's title gutter
  // (docs/specs/009-elements/lane.md). Unset falls back to each one's own historical default, a
  // tint of the grid stroke for a table and a 10% wash of the lane's stroke
  // for a lane, so an unset heading looks exactly as it always did.
  //
  // Separate from `fillColor` because they are separate surfaces: a lane's
  // body and its title strip are the two halves a swimlane is made of, and
  // wanting a coloured heading over a plain body is the normal case, not an
  // exotic one.
  headerFill?: string;
  // An annotation has no editable label; declared always-undefined so the
  // generic "boxed element has a label" paths compile (mirrors Table/Image).
  label?: string;
  locked?: boolean;
  opacity?: number; // 0..1, defaults to 1
  link?: ElementLink;
  commentThread?: CommentThread;
  // Assigned action (docs/specs/012-collaboration/assigned-actions.md): at most one per element, non-undoable like
  // the comment thread. See element-action.ts.
  action?: ElementAction;
  // Shared boxed-element fields that the generic union code paths (format
  // painter, geometry, search) read uniformly. An annotation doesn't expose
  // UI for these — it's a fixed, non-rotating marker with no inline text —
  // so they stay undefined in practice; declared for parity the same way
  // ImageElement / TableElement declare their always-undefined text fields.
  rotation?: number;
  aspectLocked?: boolean;
  padding?: Padding;
  textSize?: TextSize;
  textAlignX?: TextAlignX;
  textAlignY?: TextAlignY;
  textBold?: boolean;
  textItalic?: boolean;
  textUnderline?: boolean;
  textStrikethrough?: boolean;
  font?: string;
};

// --- Link cards ------------------------------------------------------------

// See docs/specs/009-elements/link-cards.md. A rectangular bookmark element: the user sets
// its URL via the normal element-link UI (`link` with `{ kind: 'url' }`),
// and draws the preview (title / site / favicon / image) cached in `meta`,
// which livediagram's editor fetched from its worker (liveplanner fetches
// none). The metadata rides the normal tab sync.
// Resizable like a shape; carries the shared boxed fields (mostly
// always-undefined, mirroring AnnotationElement) for the generic code paths.
// Only the fields the card actually renders (title / image / favicon).
// siteName + description are never drawn, so they aren't cached.
export type LinkCardMeta = {
  // The URL this metadata was fetched for — guards against showing stale
  // preview after the link changes.
  url: string;
  title?: string;
  image?: string; // og:image URL (referenced directly, not stored)
  favicon?: string; // resolved favicon URL
};

export type LinkCardElement = {
  id: ElementId;
  type: 'link-card';
  // Layer membership (docs/specs/006-project/layers.md) — see ShapeElement.layerId.
  layerId?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  // Cached preview for `link` (a url-kind ElementLink). Absent → the card
  // shows the bare URL.
  meta?: LinkCardMeta;
  // fillColor = card background; strokeColor = card border; textColor = the
  // title/site text.
  fillColor?: string;
  strokeColor?: string;
  textColor?: string;
  // Fill for an element's HEADING area, where it has one distinct from its
  // body: a table's header row (docs/specs/008-canvas/canvas-and-palette.md) and a lane's title gutter
  // (docs/specs/009-elements/lane.md). Unset falls back to each one's own historical default, a
  // tint of the grid stroke for a table and a 10% wash of the lane's stroke
  // for a lane, so an unset heading looks exactly as it always did.
  //
  // Separate from `fillColor` because they are separate surfaces: a lane's
  // body and its title strip are the two halves a swimlane is made of, and
  // wanting a coloured heading over a plain body is the normal case, not an
  // exotic one.
  headerFill?: string;
  // The URL source + everyday boxed fields.
  link?: ElementLink;
  label?: string;
  locked?: boolean;
  opacity?: number;
  // Drop shadow (docs/specs/008-canvas/element-shadows.md). Absent = no shadow; see shadow.ts.
  shadow?: ElementShadow;
  rotation?: number;
  aspectLocked?: boolean;
  commentThread?: CommentThread;
  // Assigned action (docs/specs/012-collaboration/assigned-actions.md): at most one per element, non-undoable like
  // the comment thread. See element-action.ts.
  action?: ElementAction;
  note?: string;
  // Per-range note formatting (docs/specs/009-elements/rich-text-notes.md): runs carrying bold / italic /
  // underline / heading / link deltas. `note` stays the plain-text mirror,
  // always === runsPlainText(noteRich). Absent = an unformatted note, which
  // renders exactly as it always did.
  noteRich?: TextRun[];
  // Declared for the generic union code paths (format painter, geometry,
  // search), unused by the card UI — mirrors AnnotationElement.
  padding?: Padding;
  textSize?: TextSize;
  textAlignX?: TextAlignX;
  textAlignY?: TextAlignY;
  textBold?: boolean;
  textItalic?: boolean;
  textUnderline?: boolean;
  textStrikethrough?: boolean;
  font?: string;
};

// --- Video -----------------------------------------------------------------

// See docs/specs/009-elements/youtube-video.md. A 16:9 card showing a YouTube video's poster
// frame, which plays inline when pressed. Added through the same new-type
// surface as the link card above, and shares its URL-editing flow: the user
// sets the link with the normal element-link UI.
//
// Aspect-locked to 16:9 on resize (`aspectLocked` defaults true from
// createVideo) — a stretched video frame is never what anyone wants.
export type VideoElement = {
  id: ElementId;
  type: 'video';
  // Layer membership (docs/specs/006-project/layers.md) — see ShapeElement.layerId.
  layerId?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  // Which provider this embed was created FOR (docs/specs/009-elements/embed-providers.md). A creation-time
  // hint only: it names the empty state and the link dialog, so a Figma embed
  // says "Add a Figma link" rather than something generic. The link itself
  // stays authoritative — paste a Vimeo URL into one made from the Figma tile
  // and it renders Vimeo, because refusing a link that plainly works would be
  // pedantry.
  embedProvider?: EmbedProvider;
  // NOTE there is no `videoId` field, deliberately. The YouTube URL lives in
  // `link` (a url-kind ElementLink) and the id is parsed from it on demand by
  // `youtubeVideoId` (youtube.ts). A link card caches its preview in `meta`
  // because unfurling costs a network round trip; parsing an id costs
  // nothing, so storing it would only be a second copy of the truth that can
  // drift from the link.
  //
  // fillColor = card background; strokeColor = card border; textColor = the
  // caption text.
  fillColor?: string;
  strokeColor?: string;
  textColor?: string;
  // Fill for an element's HEADING area, where it has one distinct from its
  // body: a table's header row (docs/specs/008-canvas/canvas-and-palette.md) and a lane's title gutter
  // (docs/specs/009-elements/lane.md). Unset falls back to each one's own historical default, a
  // tint of the grid stroke for a table and a 10% wash of the lane's stroke
  // for a lane, so an unset heading looks exactly as it always did.
  //
  // Separate from `fillColor` because they are separate surfaces: a lane's
  // body and its title strip are the two halves a swimlane is made of, and
  // wanting a coloured heading over a plain body is the normal case, not an
  // exotic one.
  headerFill?: string;
  // The URL source + everyday boxed fields.
  link?: ElementLink;
  label?: string;
  locked?: boolean;
  opacity?: number;
  // Drop shadow (docs/specs/008-canvas/element-shadows.md). Absent = no shadow; see shadow.ts.
  shadow?: ElementShadow;
  rotation?: number;
  aspectLocked?: boolean;
  commentThread?: CommentThread;
  // Assigned action (docs/specs/012-collaboration/assigned-actions.md): at most one per element, non-undoable like
  // the comment thread. See element-action.ts.
  action?: ElementAction;
  note?: string;
  // Per-range note formatting (docs/specs/009-elements/rich-text-notes.md): runs carrying bold / italic /
  // underline / heading / link deltas. `note` stays the plain-text mirror,
  // always === runsPlainText(noteRich). Absent = an unformatted note, which
  // renders exactly as it always did.
  noteRich?: TextRun[];
  // Declared for the generic union code paths (format painter, geometry,
  // search), unused by the card UI — mirrors AnnotationElement.
  padding?: Padding;
  textSize?: TextSize;
  textAlignX?: TextAlignX;
  textAlignY?: TextAlignY;
  textBold?: boolean;
  textItalic?: boolean;
  textUnderline?: boolean;
  textStrikethrough?: boolean;
  font?: string;
};

// Does this element take a TYPED label — i.e. is dropping one an invitation
// to start writing? True for the paper-and-text kinds (sticky, shape, text,
// icon), false for the ones whose face is a picture or a control the user
// configures instead of writes: a sticker is artwork, a session button
// renders its own caption from its setting, so opening a text caret on it
// would offer to edit something that isn't its to edit.
const UNTYPED_SHAPES = new Set<string>([
  'sticker',
  'session-button',
  // Plan boards, cards and views draw their own faces from the item store; a caret on one left a
  // newly placed board stuck in label editing, unable to move until reselected.
  'plan-board',
  'plan-card',
  'plan-view',
  'plan-sheet',
]);

export function takesTypedLabel(el: { type: string; shape?: string }): boolean {
  if (el.type === 'arrow') return false;
  if (el.type !== 'shape') return true;
  return !UNTYPED_SHAPES.has(el.shape ?? '');
}

// What a Plan card points at: one item of the project's item store (docs/specs/026-plan/items.md).
// `size`: how much of the card shows (docs/specs/026-plan/plan-board.md "The Plan card"), as a board's Card Size;
// absent is Detailed. An older card may still store the retired `'compact'`, which reads as Detailed (items'
// readCardSize), so read it through that, never compare it raw.
export type PlanCardRef = { itemId: string; size?: 'minimal' | 'detailed' };

// What a Sheet element frames: one sheet of the project's sheet store (docs/specs/029-sheets/sheet-store.md).
// `copyOf` marks a copy not yet made (a duplicate, a paste, a duplicated tab): the Sheet makes its sheet from that
// one when it is first drawn, then drops the mark (docs/specs/029-sheets/sheet.md "Copying a Sheet element").
// `fillTab`: the Sheet fills its tab (docs/specs/029-sheets/sheet.md "Fill Tab"), as a board can.
// `start`: a template's Sheet not yet made (docs/specs/029-sheets/sheet-store.md "Template starts"): the template
// start its sheet is made from, by whatever makes the tabs (or, failing that, the first editor to draw it), which then
// drops the mark.
export type PlanSheetRef = { sheetId: string; copyOf?: string; fillTab?: true; start?: string };

// A template start's id (@liveplanner/sheets TEMPLATE_STARTS): kebab-case words.
const PLAN_SHEET_START_PATTERN = /^[a-z][a-z-]{0,39}$/;

// A fresh sheet id for a copy (the sheets engine's makeSheetId, without importing it).
export function newPlanSheetId(): string {
  return crypto.randomUUID().replace(/-/g, '').slice(0, 16);
}

// The sheet id pattern (@liveplanner/sheets SHEET_ID_PATTERN), repeated here so the project package never
// imports the engine.
export const PLAN_SHEET_ID_PATTERN = /^[A-Za-z0-9_-]{6,32}$/;

export function isPlanSheetRef(v: unknown): v is PlanSheetRef {
  if (typeof v !== 'object' || v === null) return false;
  const {
    sheetId: id,
    copyOf,
    fillTab,
    start,
    ...rest
  } = v as {
    sheetId?: unknown;
    copyOf?: unknown;
    fillTab?: unknown;
    start?: unknown;
  };
  // An empty id is a Sheet element not yet given its sheet (the factory's), as a Plan card's empty item id.
  const idOk = typeof id === 'string' && (id === '' || PLAN_SHEET_ID_PATTERN.test(id));
  const copyOk =
    copyOf === undefined || (typeof copyOf === 'string' && PLAN_SHEET_ID_PATTERN.test(copyOf));
  return (
    idOk &&
    copyOk &&
    (fillTab === undefined || fillTab === true) &&
    (start === undefined || (typeof start === 'string' && PLAN_SHEET_START_PATTERN.test(start))) &&
    Object.keys(rest).length === 0
  );
}

// What a plan view shows (docs/specs/026-plan/plan-views.md): a metric or a visualisation.
// The Gantt chart adds its swimlanes and its names column width (px), validated by isPlanViewSettings.
export type PlanViewRef = {
  view: PlanViewId;
  // The card types the view shows (card type ids, docs/specs/026-plan/plan-views.md "Card types"); absent is every
  // type it can show (for a Gantt chart, every type with a Start and a Due field).
  types?: string[];
  swimlaneBy?: SwimlaneBy;
  swimlaneField?: string;
  namesWidth?: number;
  // The Gantt chart's own row order (card ids); absent is date order (docs/specs/026-plan/plan-views.md "Row order").
  rowOrder?: string[];
  // Card Search's filters, each a grouping (and field) and the lane a card must fall in (docs/specs/026-plan/plan-views.md
  // "Card Search"); absent is every card.
  filters?: CardSearchFilter[];
  // The statuses a chart counts (status ids; docs/specs/026-plan/plan-views.md "Statuses"); absent is every card.
  statuses?: string[];
  // Fields by role (docs/specs/026-plan/plan-views.md "Dates", "Cards by Field"): the Date fields a Gantt chart or a
  // calendar reads for its start and its due dates, and the Number field Cards by Field adds up; absent is Start, Due
  // and counting cards.
  startField?: string;
  dueField?: string;
  measure?: string;
  // A flow chart's range in days (docs/specs/026-plan/plan-views.md "Flow charts"): 14, 90 or 180; absent is 30.
  rangeDays?: 14 | 30 | 90 | 180;
  // A Forecast's scope and question (docs/specs/026-plan/plan-views.md "Forecast"); its history window is `rangeDays`
  // (absent is 90 for a Forecast).
  forecast?: ForecastSettings;
  // Its own title in place of the view's name (a Visualisation tab's chart, named with its tab,
  // docs/specs/026-plan/plan-tabs.md "Names"); absent is the view's name.
  title?: string;
};

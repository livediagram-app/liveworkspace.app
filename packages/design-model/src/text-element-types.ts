// The elements that hold words: text, tables and sticky notes.
// Re-exported by ./element-types.
import type { Finish } from '@liveworkspace/element-model/finish';
import type { TextRun } from '@liveworkspace/model-core/rich-text';
import type { CommentThread } from './comments';
import type { ElementAction } from '@liveworkspace/element-model/element-action';
import type { BorderStroke, BorderStyle } from '@liveworkspace/model-core/border-style';
import type { ElementShadow } from '@liveworkspace/element-model/shadow';
import type { PenColourName } from '@liveworkspace/element-model/pen-colours';
import type { QuickSwatchSlot } from '@liveworkspace/element-model/quick-swatches';
import type { ChartSheetSource } from '@liveworkspace/element-model/chart-sheet-source';
import type { ComponentMember } from './components';
import type {
  AnimationSpeed,
  ElementAnimation,
  TextAnimation,
  ElementId,
  Padding,
  TextAlignX,
  TextAlignY,
  TextSize,
} from './index';
import type { ElementLink, ItemLink } from './element-union';

// How a text box sizes itself (TextElement.sizing): 'fit' to its words, or 'wrap' at a set width.
export type TextSizing = 'fit' | 'wrap';

export type TextElement<L = ItemLink> = {
  id: ElementId;
  type: 'text';
  // Who added it, when a Participant did (docs/specs/013-workspace/share-roles.md "What a Participant changes"):
  // the server-derived adder key the room stamped. Absent on everything an Editor added. Never set by a client.
  addedBy?: string;
  // Layer membership (docs/specs/006-design/layers.md) — see ShapeElement.layerId.
  layerId?: string;
  // An element of an open component edit session (docs/specs/009-elements/components.md "Editing the main").
  componentMember?: ComponentMember;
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
  // designs round-trip the formatting.
  textBold?: boolean;
  textItalic?: boolean;
  textUnderline?: boolean;
  textStrikethrough?: boolean;
  // Font-family id (see ../packages/model-core/src/fonts.ts — e.g. 'inter', 'caveat').
  // Unset = inherit the tab's font (Tab.font), which itself falls back to
  // the editor default. Stored as a stable id and mapped to a CSS stack
  // at render time so saved designs round-trip independent of the
  // catalogue's exact font stacks.
  font?: string;
  // Drawing style (docs/specs/008-canvas/finish.md); unset follows the tab's.
  finish?: Finish;
  fillColor?: string;
  strokeColor?: string;
  textColor?: string;
  // A stock colour for the text (docs/specs/008-canvas/canvas-and-palette.md "Colours"):
  // drawn in the version tuned for the viewer's canvas when `textColor` is unset.
  penTextColour?: PenColourName;
  // Quick-swatch binding (docs/specs/008-canvas/quick-style-panel.md): the slot (1-6) the text
  // colour was picked from in the quick style panel's Text colour row, so a
  // theme change re-derives it. Cleared the moment the colour is set any other way.
  textSwatch?: QuickSwatchSlot;
  // Fill for an element's HEADING area, where it has one distinct from its
  // body: a table's header row (docs/specs/008-canvas/canvas-and-palette.md). Unset falls back to
  // a tint of the grid stroke, so an unset heading looks exactly as it always did.
  //
  // Separate from `fillColor` because they are separate surfaces: wanting a
  // coloured heading over a plain body is the normal case, not an exotic one.
  headerFill?: string;
  aspectLocked?: boolean;
  opacity?: number; // 0..1, defaults to 1
  // Clockwise rotation in degrees about the element's centre. Absent
  // or 0 means unrotated. See docs/specs/008-canvas/canvas-and-palette.md "Rotation".
  rotation?: number;
  // Looping CSS animation (docs/specs/008-canvas/canvas-and-palette.md "Animated elements"). Undefined = static.
  animation?: ElementAnimation;
  // Speed of `animation` (multiplier on its base duration). Default 'slow'
  // (DEFAULT_ANIMATION_SPEED).
  animationSpeed?: AnimationSpeed;
  // Whether `animation` loops. Undefined / true = loop forever (the
  // default); false = play once and hold.
  animationRepeat?: boolean;
  // Text animation on the words this element carries (docs/specs/028-animation/element-animations.md).
  // Undefined = still words. Speed as for `animation`. Repeat is OFF by default (the words play once
  // and stay revealed): stored only when true.
  textAnimation?: TextAnimation;
  textAnimationSpeed?: AnimationSpeed;
  textAnimationRepeat?: boolean;
  link?: ElementLink<L>;
  commentThread?: CommentThread;
  // Assigned action (docs/specs/012-collaboration/assigned-actions.md): at most one per element, non-undoable like
  // the comment thread. See element-action.ts.
  action?: ElementAction;
  // Optional note. Distinct from `commentThread`: one note per
  // element, no author / timestamp / multi-message structure, just a
  // small design the user can leave on any shape / text / sticky to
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
  // How the box sizes itself (docs/specs/006-design/design-structure.md "Data model"):
  // 'fit', the width follows the words up to the wrap width and the height hugs the lines; 'wrap',
  // the width is set and the height hugs the lines. Absent = a fixed box, its text wrapping inside
  // it. Honoured for everyone.
  sizing?: TextSizing;
  // Multiplier on the label size, set by a Shift resize of a text box
  // (docs/specs/006-design/design-structure.md "Data model"). Absent = 1.
  textScale?: number;
  // Wordmark type (docs/specs/007-editor/logo-pages.md "Wordmark type"), drawn wherever the text
  // is. Tracking: em added between letters, -0.2 to 1; absent is none.
  letterSpacing?: number;
  // The weight it paints in; wins over `textBold` while set. Absent follows `textBold`.
  fontWeight?: 400 | 500 | 700;
  // Shown in capitals or lower case; the label keeps what was typed. Absent is as typed.
  textCase?: 'upper' | 'lower';
  // Bends the text along a circle, -360 to 360 degrees: positive bows up, negative down. Absent is
  // flat. Arched text is one line.
  textArc?: number;
  // Words a template wrote about its page rather than for the artwork (docs/specs/007-editor/logo-pages.md "Export"):
  // a lockup's number and name, where it gets used, how to use the template. Drawn like any text; the Logo Kit leaves
  // it out. Absent on everything a person makes.
  templateNote?: true;
};

// --- Tables ----------------------------------------------------------------

// An editable grid. `cells` is row-major (`cells[r][c]`) and is the
// source of truth for the grid size: `cells.length` rows, each row the
// same length = the column count (helpers keep it rectangular). A
// double-click on a cell edits its text in place. The whole table
// resizes via the normal element handles (cells share the space
// evenly); per-column / per-row sizing can come later. The first row
// is rendered as a header when `headerRow` is set.
export type TableCellStyle<L = ItemLink> = {
  // Per-cell overrides of the table's text styling (each falls back
  // to the table default when unset).
  bg?: string;
  textColor?: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  textSize?: TextSize;
  alignX?: TextAlignX;
  // Optional per-cell link (tab / design / element / external URL).
  // Lives on the cell style so it rides the same parallel `cellStyles`
  // grid the table helpers already splice on row / column edits, staying
  // aligned with no extra bookkeeping (docs/specs/008-canvas/canvas-and-palette.md).
  link?: ElementLink<L>;
};

export type TableElement<L = ItemLink> = {
  id: ElementId;
  type: 'table';
  // Layer membership (docs/specs/006-design/layers.md) — see ShapeElement.layerId.
  layerId?: string;
  // An element of an open component edit session (docs/specs/009-elements/components.md "Editing the main").
  componentMember?: ComponentMember;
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
  // Live data from a liveplanner plan (liveworkspace/docs/specs/004-index/live-data.md "Tables"): what of the plan fills
  // the cells. The cells are the last read, so a reader who cannot open the plan, an export and a copy still show them.
  chartSheetSource?: ChartSheetSource;
  // Per-cell style overrides, row-major + aligned with `cells`
  // (null = inherit the table defaults). Splices alongside cells
  // when rows / columns are added or removed.
  cellStyles?: (TableCellStyle<L> | null)[][];
  // Header-band TEXT colour, independent of the body cells. Unset = the cell
  // text colour. (The band's FILL is the shared `headerFill` on the base
  // element.)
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
  // at render time so saved designs round-trip independent of the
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
  // body: a table's header row (docs/specs/008-canvas/canvas-and-palette.md). Unset falls back to
  // a tint of the grid stroke, so an unset heading looks exactly as it always did.
  //
  // Separate from `fillColor` because they are separate surfaces: wanting a
  // coloured heading over a plain body is the normal case, not an exotic one.
  headerFill?: string;
  strokeWidth?: BorderStroke;
  strokeStyle?: BorderStyle;
  aspectLocked?: boolean;
  opacity?: number; // 0..1, defaults to 1
  rotation?: number;
  // Looping CSS animation (docs/specs/008-canvas/canvas-and-palette.md "Animated elements"). Undefined = static.
  animation?: ElementAnimation;
  // Speed of `animation` (multiplier on its base duration). Default 'slow'
  // (DEFAULT_ANIMATION_SPEED).
  animationSpeed?: AnimationSpeed;
  // Whether `animation` loops. Undefined / true = loop forever (the
  // default); false = play once and hold.
  animationRepeat?: boolean;
  // Text animation on the words this element carries (docs/specs/028-animation/element-animations.md).
  // Undefined = still words. Speed as for `animation`. Repeat is OFF by default (the words play once
  // and stay revealed): stored only when true.
  textAnimation?: TextAnimation;
  textAnimationSpeed?: AnimationSpeed;
  textAnimationRepeat?: boolean;
  link?: ElementLink<L>;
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

export type StickyElement<L = ItemLink> = {
  id: ElementId;
  type: 'sticky';
  // Who added it, when a Participant did: see TextElement.addedBy.
  addedBy?: string;
  // Layer membership (docs/specs/006-design/layers.md) — see ShapeElement.layerId.
  layerId?: string;
  // An element of an open component edit session (docs/specs/009-elements/components.md "Editing the main").
  componentMember?: ComponentMember;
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
  // designs round-trip the formatting.
  textBold?: boolean;
  textItalic?: boolean;
  textUnderline?: boolean;
  textStrikethrough?: boolean;
  // Font-family id (see ../packages/model-core/src/fonts.ts — e.g. 'inter', 'caveat').
  // Unset = inherit the tab's font (Tab.font), which itself falls back to
  // the editor default. Stored as a stable id and mapped to a CSS stack
  // at render time so saved designs round-trip independent of the
  // catalogue's exact font stacks.
  font?: string;
  // Drawing style (docs/specs/008-canvas/finish.md); unset follows the tab's.
  finish?: Finish;
  fillColor?: string;
  strokeColor?: string;
  textColor?: string;
  // A stock colour for the note's text (docs/specs/008-canvas/canvas-and-palette.md "Colours"),
  // drawn in its canvas's version when `textColor` is unset.
  penTextColour?: PenColourName;
  // Fill for an element's HEADING area, where it has one distinct from its
  // body: a table's header row (docs/specs/008-canvas/canvas-and-palette.md). Unset falls back to
  // a tint of the grid stroke, so an unset heading looks exactly as it always did.
  //
  // Separate from `fillColor` because they are separate surfaces: wanting a
  // coloured heading over a plain body is the normal case, not an exotic one.
  headerFill?: string;
  aspectLocked?: boolean;
  opacity?: number; // 0..1, defaults to 1
  // Drop shadow (docs/specs/008-canvas/element-shadows.md). Absent = no shadow; see shadow.ts.
  shadow?: ElementShadow;
  // Clockwise rotation in degrees about the element's centre. Absent
  // or 0 means unrotated. See docs/specs/008-canvas/canvas-and-palette.md "Rotation".
  rotation?: number;
  // Looping CSS animation (docs/specs/008-canvas/canvas-and-palette.md "Animated elements"). Undefined = static.
  animation?: ElementAnimation;
  // Speed of `animation` (multiplier on its base duration). Default 'slow'
  // (DEFAULT_ANIMATION_SPEED).
  animationSpeed?: AnimationSpeed;
  // Whether `animation` loops. Undefined / true = loop forever (the
  // default); false = play once and hold.
  animationRepeat?: boolean;
  // Text animation on the words this element carries (docs/specs/028-animation/element-animations.md).
  // Undefined = still words. Speed as for `animation`. Repeat is OFF by default (the words play once
  // and stay revealed): stored only when true.
  textAnimation?: TextAnimation;
  textAnimationSpeed?: AnimationSpeed;
  textAnimationRepeat?: boolean;
  link?: ElementLink<L>;
  commentThread?: CommentThread;
  // Assigned action (docs/specs/012-collaboration/assigned-actions.md): at most one per element, non-undoable like
  // the comment thread. See element-action.ts.
  action?: ElementAction;
  // Optional note. Distinct from `commentThread`: one note per
  // element, no author / timestamp / multi-message structure, just a
  // small design the user can leave on any shape / text / sticky to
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

// The shape element's stored fields (docs/specs/006-document/document-structure.md), re-exported through
// element-types.ts. Pure types.
import type { MapPin, MapRegion } from './map-model';
import type { Finish } from '@liveworkspace/element-model/finish';
import type { TextRun } from '@liveworkspace/model-core/rich-text';
import type { CommentThread } from './comments';
import type { ElementAction } from './element-action';
import type {
  BorderStroke,
  BorderStyle,
  BorderRadius,
} from '@liveworkspace/model-core/border-style';
import type { ElementShadow } from './shadow';
import type { ShapeMarker } from '@liveworkspace/model-core/shape-marker';
import type { AccentEdge } from '@liveworkspace/element-model/accent-edge';
import type { ElementBuild } from './build-types';
import type { CardMedia } from '@liveworkspace/element-model/card';
import type { QuoteLook } from './quote';
import type { ChipLook } from '@liveworkspace/element-model/chip';
import type { AttachPoint } from '@liveworkspace/element-model/attachment';
import type { ConceptAnim, ConceptRow, PyramidVariant } from '@liveworkspace/element-model/concept';
import type { PenColourName } from '@liveworkspace/element-model/pen-colours';
import type { QuickSwatchSlot } from '@liveworkspace/element-model/quick-swatches';
import type { CodeThemeId } from '@liveworkspace/model-core/code-themes';
import type { ChartPaletteId } from '@liveworkspace/element-model/chart-palettes';
import type { ChartVariant } from '@liveworkspace/element-model/chart-types';
import type { ChartSheetSource } from '@liveworkspace/element-model/chart-sheet-source';
import type {
  SankeyAlign,
  SankeyLeftover,
  SankeyAnim,
  SankeyFlow,
  SankeyLinkColor,
  SankeyNodeStyle,
  SankeyValueLabel,
} from '@liveworkspace/element-model/sankey-model';
import type { IconSize } from '@liveworkspace/model-core/icon-size';
import type { IconWeight } from '@liveworkspace/model-core/icon-weight';
import type { StatItem } from './web-components';
import type {
  AnimationSpeed,
  ChecklistItem,
  LegendItem,
  CodeLanguage,
  ElementAnimation,
  TextAnimation,
  ElementId,
  ElementLink,
  IconAnimation,
  IconPosition,
  LineSeries,
  Padding,
  PieAnim,
  PieSlice,
  ProgressAnim,
  RatingAnim,
  ShapeKind,
  TextAlignX,
  TextAlignY,
  TextSize,
  TextSizePreset,
} from './index';
import type { StackAlign, StackDirection } from '@liveworkspace/element-model/stack';
import type { Anchor } from './arrow-types';

// Where a chart's legend sits relative to the plot (docs/specs/009-elements/pie-chart.md). 'off' is modelled
// separately by `chartLegend: false`, so this only covers the four placements.
export type ChartLegendPosition = 'top' | 'right' | 'bottom' | 'left';

export type ShapeElement<Action = ElementAction> = {
  id: ElementId;
  type: 'shape';
  // Layer membership (docs/specs/006-document/layers.md): id of the Tab.layers entry this element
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
  // glyph so a document authored against a newer catalogue still renders.
  iconId?: string;
  // Registry key for a `sticker` shape's art (docs/specs/010-palette/stickers.md) — e.g.
  // 'emoji-thumbs-up', 'badge-blocked'. Only meaningful when
  // `shape === 'sticker'`; the entry resolves in the sticker catalogue
  // (@liveworkspace/icons), and an unknown key renders nothing rather than
  // guessing, so a document authored against a newer catalogue still opens.
  //
  // Kept separate from `iconId` on purpose: an element that predates
  // docs/specs/010-palette/stickers.md carries an emoji as an `iconId` on an `icon` shape and must
  // keep rendering as one. See `isLegacyEmojiIconId`.
  stickerId?: string;
  // Looping animation for an `icon` shape's glyph (docs/specs/008-canvas/canvas-and-palette.md "Animated icons").
  // Independent of the boxed-element `animation` field above: icons get their
  // own motion set (the icon context menu swaps in IconAnimationTiles), since
  // a spinning gear / beating heart wants glyph-level motion, not the
  // wrapper ring / glow a shape uses. Undefined = static. Applied as a
  // `lvd-icon-*` CSS class on the glyph by IconGlyph / IconPrims.
  iconAnimation?: IconAnimation;
  // Loop speed for `iconAnimation`, mirroring the boxed-element `animationSpeed`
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
  // Progress elements (docs/specs/009-elements/progress.md), only meaningful when `shape` is
  // 'progress-bar' / 'progress-ring'. `progress` is the filled percentage
  // (0–100, defaults to 50); `progressAnim` animates how the fill behaves.
  // Edited from the element's context menu.
  progress?: number;
  progressAnim?: ProgressAnim;
  // Loop speed for `progressAnim` (slow / normal / fast), same multiplier as
  // boxed-element animations. Undefined = normal.
  progressAnimSpeed?: AnimationSpeed;
  // Whether the animation repeats. `fill` defaults to playing ONCE and holding
  // the filled state (so a dropped progress bar fills in and stays done, not a
  // perpetual loop); `pulse` / `stripes` are continuous and default to looping.
  // The context-menu toggle overrides this per element.
  progressAnimRepeat?: boolean;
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
  // documents round-trip the formatting.
  textBold?: boolean;
  textItalic?: boolean;
  textUnderline?: boolean;
  textStrikethrough?: boolean;
  // Font-family id (see ../packages/model-core/src/fonts.ts — e.g. 'inter', 'caveat').
  // Unset = inherit the tab's font (Tab.font), which itself falls back to
  // the editor default. Stored as a stable id and mapped to a CSS stack
  // at render time so saved documents round-trip independent of the
  // catalogue's exact font stacks.
  font?: string;
  // Drawing style (docs/specs/008-canvas/finish.md); unset follows the tab's.
  finish?: Finish;
  fillColor?: string;
  strokeColor?: string;
  // A stock colour by name (docs/specs/008-canvas/canvas-and-palette.md "Colours"):
  // drawn in the version tuned for the viewer's canvas (penColourHex) when `strokeColor` is unset.
  penColour?: PenColourName;
  textColor?: string;
  // A stock colour for the label's text (docs/specs/008-canvas/canvas-and-palette.md "Colours"):
  // drawn in the version tuned for the viewer's canvas when `textColor` is unset.
  penTextColour?: PenColourName;
  // Fill for an element's HEADING area, where it has one distinct from its
  // body: a table's header row (docs/specs/008-canvas/canvas-and-palette.md). Unset falls back to
  // a tint of the grid stroke, so an unset heading looks exactly as it always did.
  //
  // Separate from `fillColor` because they are separate surfaces: wanting a
  // coloured heading over a plain body is the normal case, not an exotic one.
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
  // it without scaling it, and the menu's Size category stays away. The fixed-size SHAPE kinds
  // (the badge, docs/specs/009-elements/badge.md) get the same treatment from their kind. See
  // isFixedSizeElement.
  fixedSize?: boolean;
  // Border styling (shapes + stickies). Each is a preset bucket so
  // saved documents round-trip without carrying arbitrary numeric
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
  // Tab window (docs/specs/009-elements/tab-window.md): the id of the tab of this document it shows. Only meaningful
  // on the 'tab-window' kind. Absent until chosen; a tab that is gone (or not shared) shows as unavailable.
  windowTabId?: string;
  // A timeline rail saved before the Timeline (docs/specs/009-elements/concept-graphics.md "Timeline"): its point count
  // and labels, read once to make its milestones (element-normalise railToTimeline) and never written again.
  railCount?: number;
  railLabels?: string[];
  // Rating (docs/specs/009-elements/rating.md): the score in filled stars (0..RATING_MAX) + its optional
  // animation. Only meaningful on the 'rating' kind.
  rating?: number;
  ratingAnim?: RatingAnim;
  ratingAnimSpeed?: AnimationSpeed;
  ratingAnimRepeat?: boolean;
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
  // Linked to a liveplanner sheet (docs/specs/009-elements/pie-chart.md "Charts linked to a liveplanner sheet"): the
  // plan, Sheet and range the data fields are read from; the fields are the last read. Only meaningful on a chart.
  chartSheetSource?: ChartSheetSource;
  // Meant to come from a liveplanner sheet, not linked yet (docs/specs/009-elements/pie-chart.md "Not linked yet"):
  // drawn faded under a chip saying so until a sheet is linked or an Editor keeps the numbers. Only meaningful on a chart.
  chartSheetPending?: boolean;
  // Legend (docs/specs/009-elements/pie-chart.md): the colour-coded rows. Only meaningful on the 'legend'
  // kind; bounded in validate.ts.
  legendItems?: LegendItem[];
  // Sankey diagram (docs/specs/009-elements/sankey.md): the flows (by node name), the nodes somebody
  // recoloured, and how the diagram draws. Only meaningful on the 'sankey' kind; bounded in validate.ts.
  // Absent options read as their defaults: bands blended, end nodes to the right, amounts shown, no unit.
  sankeyFlows?: SankeyFlow[];
  // Map (docs/specs/009-elements/map.md): the region it shows (absent: the world), or one country it
  // frames (outranks the region); the countries filled in the accent; the pins. Only meaningful on the
  // 'map' kind; bounded in validate-shape.ts.
  mapRegion?: MapRegion;
  mapCountry?: string;
  mapHighlights?: string[];
  mapPins?: MapPin[];
  sankeyNodes?: SankeyNodeStyle[];
  sankeyLinkColor?: SankeyLinkColor;
  sankeyAlign?: SankeyAlign;
  sankeyValueLabel?: SankeyValueLabel;
  sankeyUnit?: string;
  sankeyLeftover?: SankeyLeftover;
  sankeyLeftoverName?: string;
  sankeyAnim?: SankeyAnim;
  sankeyAnimSpeed?: AnimationSpeed;
  sankeyAnimRepeat?: boolean;
  // Chart palette (docs/specs/009-elements/pie-chart.md): which categorical ramp the slices / series take
  // when they carry no colour of their own. Only meaningful on the chart
  // kinds; absent = the tab theme's palette, as before.
  chartPalette?: ChartPaletteId;
  // Code block (docs/specs/009-elements/code-block.md): the snippet text + its highlight language. Only
  // meaningful on the 'code-block' kind; bounded in validate.ts.
  code?: string;
  codeLanguage?: CodeLanguage;
  // Which colour scheme the card paints in (see code-themes.ts). Absent =
  // 'midnight', the single look the block shipped with, so older documents are
  // untouched.
  codeTheme?: CodeThemeId;
  // Whether a line longer than the card wraps instead of running off it.
  // Absent = true: a snippet you cannot read the end of is not a snippet, and
  // the card is usually narrower than the code someone pastes into it. Set
  // false to keep long lines on one line (and off the card).
  codeWrap?: boolean;
  // A heading line beside the multi-line label, used by the web components
  // (docs/specs/009-elements/web-components-and-no-groups.md): a banner's subtitle (`pageSubtitle`), a card's
  // heading (`pageTitle`, a Callout's included) and meta line (`pageSubtitle`). Bounded in validate.ts.
  //
  // Separate fields, not the first lines of the body: the label can be reordered, reformatted or
  // emptied without the heading moving or vanishing.
  //
  // Plain strings, not rich runs: a title has one look, set by the element.
  pageTitle?: string;
  pageSubtitle?: string;
  // Card slots (docs/specs/009-elements/card.md): media at the top left (absent = none), the header band (stored
  // only when on) and up to six tag chips along the bottom. Title and meta line are pageTitle / pageSubtitle.
  cardMedia?: CardMedia;
  cardHeader?: boolean;
  tags?: string[];
  // Badge and Step number (docs/specs/009-elements/badge.md): the look (absent = the kind's default), the host it is
  // attached to and the point it sits on (both or neither), and a step's Play in Order (stored only when true).
  chipLook?: ChipLook;
  attachedTo?: ElementId;
  attachAt?: AttachPoint;
  // A pointer note's tip held on an arrow anchor of its host (pointer-note.md "Attaching the tip"); wins over attachAt.
  pointerAnchor?: Anchor;
  stepSequence?: boolean;
  // A pointer note's tip, relative to its top-left (docs/specs/009-elements/pointer-note.md).
  pointerTip?: { x: number; y: number };
  // A stack's arrangement (docs/specs/009-elements/stack.md); each absent = its default.
  stackDirection?: StackDirection;
  stackAlign?: StackAlign;
  stackGap?: number;
  stackPadding?: number;
  stackColumns?: number;
  // Concept graphics (docs/specs/009-elements/concept-graphics.md): the rows (a layer, tier or step each, with an
  // optional note), a pyramid's variant (absent = pyramid) and the Concept animation with its speed and repeat.
  conceptRows?: ConceptRow[];
  pyramidVariant?: PyramidVariant;
  conceptAnim?: ConceptAnim;
  conceptAnimSpeed?: AnimationSpeed;
  conceptAnimRepeat?: boolean;
  // A hub's spokes (docs/specs/009-elements/concept-graphics.md); absent = drawn, `false` = off.
  hubSpokes?: boolean;
  // Web components (docs/specs/009-elements/web-components-and-no-groups.md), bounded in validate.ts: a stat row's KPI
  // cards, a process's step captions (one circle each, numbered by position)
  // and a header's nav links. Each only meaningful on its own kind.
  stats?: StatItem[];
  // A stat row's count-up while its slide is presented (docs/specs/009-elements/stat-row.md); absent = on.
  statCountUp?: boolean;
  processSteps?: string[];
  navLinks?: string[];
  // The quote (docs/specs/009-elements/quote.md): its look (absent = card) and its portrait's photo, a gallery id (or a
  // data: URI in an offline document) placed like an image element's (elementImageId).
  quoteLook?: QuoteLook;
  imageId?: string;
  // Checklist (docs/specs/009-elements/checklist.md): the checkable rows. Only meaningful on the
  // 'checklist' kind; bounded in validate.ts.
  checklistItems?: ChecklistItem[];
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
  // Looping CSS animation (docs/specs/008-canvas/canvas-and-palette.md "Animated elements"). Undefined = static.
  animation?: ElementAnimation;
  // Speed of `animation` (multiplier on its base duration). Default 'slow'
  // (DEFAULT_ANIMATION_SPEED).
  animationSpeed?: AnimationSpeed;
  // Whether `animation` loops. Undefined / true = loop forever (the
  // default); false = play once and hold.
  animationRepeat?: boolean;
  // When it comes onto a presented slide (docs/specs/012-collaboration/presentation-mode.md "Builds").
  build?: ElementBuild;
  // Text animation on the words this element carries (docs/specs/028-animation/element-animations.md).
  // Undefined = still words. Speed as for `animation`. Repeat is OFF by default (the words play once
  // and stay revealed): stored only when true.
  textAnimation?: TextAnimation;
  textAnimationSpeed?: AnimationSpeed;
  textAnimationRepeat?: boolean;
  link?: ElementLink;
  commentThread?: CommentThread;
  // Assigned action (docs/specs/012-collaboration/assigned-actions.md): at most one per element, non-undoable like
  // the comment thread. See element-action.ts.
  action?: Action;
  // Optional note. Distinct from `commentThread`: one note per
  // element, no author / timestamp / multi-message structure, just a
  // small document the user can leave on any shape / text / sticky to
  // capture private context. Empty string strips the field on commit
  // so persisted JSON stays clean. Retired in the document products
  // (docs/specs/009-elements/links-and-notes-retired.md): kept on stored documents, never shown or written.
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
  // Multiplier on the label's size, set when a page re-fit scales the shape with its page
  // (docs/specs/007-editor/pages-mode.md "Sizes"), so its words stay inside it. Absent = 1.
  textScale?: number;
};

// --- Text ------------------------------------------------------------------

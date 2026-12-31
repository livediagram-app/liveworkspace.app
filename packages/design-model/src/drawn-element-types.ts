// The drawn lines: freehand strokes and paths.
// Re-exported by ./element-types.
import type { TextRun } from '@liveworkspace/model-core/rich-text';
import type { CommentThread } from './comments';
import type { ElementAction } from '@liveworkspace/element-model/element-action';
import type {
  BorderStroke,
  BorderStyle,
  BorderRadius,
} from '@liveworkspace/model-core/border-style';
import type { PenColourName } from '@liveworkspace/element-model/pen-colours';
import type { QuickSwatchSlot } from '@liveworkspace/element-model/quick-swatches';
import type { ComponentMember } from './components';
import type {
  AnimationSpeed,
  ElementAnimation,
  ElementId,
  Padding,
  TextAlignX,
  TextAlignY,
  TextSize,
} from './index';
import type { ElementLink, ItemLink } from './element-union';

// Freehand "pencil tool" element (docs/specs/008-canvas/canvas-and-palette.md Pencil (freehand)
// subsection). A polyline sampled during a pointer drag, simplified
// + smoothed at commit, rendered as an inline SVG path inside the
// element's bounding box. Points are stored normalised into [0..1]
// across the box so resize scales the path proportionally;
// `closed: true` adds the closing segment + a theme fill (the
// "sketch a custom shape" path) when the user released near where
// they started.
export type FreehandElement<L = ItemLink> = {
  id: ElementId;
  type: 'freehand';
  // Layer membership (docs/specs/006-design/layers.md) — see ShapeElement.layerId.
  layerId?: string;
  // An element of an open component edit session (docs/specs/009-elements/components.md "Editing the main").
  componentMember?: ComponentMember;
  x: number;
  y: number;
  width: number;
  height: number;
  /**
   * The stroke's points, normalised into its box, and a pen's pressure at each when it reported
   * one, packed into one block: base64 of a version byte, a flags byte and a little-endian record
   * per point (x u16, y u16, optional pressure u8). See stroke-points.md.
   * @format byte
   */
  packedPoints: string;
  // True when the path auto-closes (release-near-start). The
  // renderer adds `Z` + a fill; open paths render stroke-only.
  closed: boolean;
  // Highlighter strokes (docs/specs/008-canvas/highlighter.md): the renderers swap the border
  // presets for the marker recipe — a wide round stroke, translucent
  // multiply blend, never filled. The stroke colour stays
  // user-overridable; the recipe owns translucency.
  pen?: 'highlighter';
  // Marker stroke width in px (docs/specs/008-canvas/highlighter.md), chosen from the highlighter
  // banner's strength control at draw time. Absent = the default 14.
  penWidth?: number;
  // A pen stroke's perfect-freehand streamline (absent: a stroke stored before it was recorded,
  // drawn with none). Its pressures, when
  // the pen reported them, ride in `packedPoints`. A pen stroke's points are its raw samples.
  streamline?: number;
  // A stock colour by name (docs/specs/008-canvas/canvas-and-palette.md "Colours"):
  // drawn in the version tuned for the viewer's canvas (penColourHex) when `strokeColor` is unset.
  penColour?: PenColourName;
  // Polygon-tool paths (docs/specs/008-canvas/polygon-tool.md): the canvas renderer draws straight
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
  // at render time so saved designs round-trip independent of the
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
  // Looping CSS animation (docs/specs/008-canvas/canvas-and-palette.md "Animated elements"). Undefined = static.
  animation?: ElementAnimation;
  // Speed of `animation` (multiplier on its base duration). Default 'slow'
  // (DEFAULT_ANIMATION_SPEED).
  animationSpeed?: AnimationSpeed;
  // Whether `animation` loops. Undefined / true = loop forever (the
  // default); false = play once and hold.
  animationRepeat?: boolean;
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
};

// --- Paths -----------------------------------------------------------------

// A path's node (docs/specs/023-draw-mode/path-tool.md "The path element"): corner (no handles, or
// independent ones), mirrored (collinear, equal length) or aligned (collinear, own lengths).
export type PathHandleMode = 'corner' | 'mirrored' | 'aligned';

// A position normalised to the element's box, like a freehand point. May lie outside 0 to 1: a
// handle can reach beyond the drawn curve the box wraps.
export type PathPoint = { nx: number; ny: number };

// An anchor point and its optional handles, stored as absolute normalised positions so a resize
// scales the whole path, handles included.
export type PathNode = PathPoint & {
  mode: PathHandleMode;
  handleIn?: PathPoint;
  handleOut?: PathPoint;
};

// The Path tool's element (docs/specs/023-draw-mode/path-tool.md): an ordered list of nodes joined
// by cubic Béziers, open or closed, editable point by point. The box wraps the drawn curve. Styled
// like a shape: stroke, fill (drawn only when closed), border width and style. A path takes no
// typed label; the label fields stay declared for the union code paths, as on a freehand.
export type PathElement<L = ItemLink> = {
  id: ElementId;
  type: 'path';
  // Layer membership (docs/specs/006-design/layers.md) — see ShapeElement.layerId.
  layerId?: string;
  // An element of an open component edit session (docs/specs/009-elements/components.md "Editing the main").
  componentMember?: ComponentMember;
  x: number;
  y: number;
  width: number;
  height: number;
  nodes: PathNode[];
  closed: boolean;
  // Further contours after `nodes`, closed or open as the path is (docs/specs/007-editor/
  // logo-pages.md "Combine", "Mirror"): a combined shape's islands and holes, filled even-odd, or a
  // mirrored line's two halves. Such a path moves and restyles as a whole and its points are not
  // edited one by one.
  subpaths?: PathNode[][];
  fillColor?: string;
  strokeColor?: string;
  // A stock colour by name (docs/specs/023-draw-mode/path-tool.md "Style"): drawn in the version
  // tuned for the viewer's canvas when `strokeColor` is unset.
  penColour?: PenColourName;
  // Quick-swatch bindings (docs/specs/008-canvas/quick-style-panel.md), as a shape carries them.
  strokeSwatch?: QuickSwatchSlot;
  fillSwatch?: QuickSwatchSlot;
  strokeWidth?: BorderStroke;
  strokeStyle?: BorderStyle;
  label?: string;
  textSize?: TextSize;
  textAlignX?: TextAlignX;
  textAlignY?: TextAlignY;
  textBold?: boolean;
  textItalic?: boolean;
  textUnderline?: boolean;
  textStrikethrough?: boolean;
  font?: string;
  textColor?: string;
  borderRadius?: BorderRadius;
  padding?: Padding;
  locked?: boolean;
  aspectLocked?: boolean;
  opacity?: number;
  // Clockwise rotation in degrees about the element's centre. Absent or 0 means unrotated.
  rotation?: number;
  // Looping CSS animation (docs/specs/008-canvas/canvas-and-palette.md "Animated elements").
  animation?: ElementAnimation;
  animationSpeed?: AnimationSpeed;
  animationRepeat?: boolean;
  link?: ElementLink<L>;
  commentThread?: CommentThread;
  // Assigned action (docs/specs/012-collaboration/assigned-actions.md).
  action?: ElementAction;
  note?: string;
  noteRich?: TextRun[];
};

// --- Annotations -----------------------------------------------------------

// Boxed-element type definitions (shape / text / table / sticky / image /
// freehand / article-note / link-card), split out of index.ts to keep it under
// the ~1000-line budget. Pure types; re-exported through index.ts. Each is generic over the assigned
// action an element carries, and holds the fields every document product stores: a product adds its own
// optional fields, so its elements and these are assignable to each other. ElementLink + the enums
// stay in index.ts and are imported here (type-only, so no runtime cycle).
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
import type { ImageCrop, ImageFaceArea, ImageMask } from '@liveworkspace/element-model/image-frame';
import type { ElementBuild } from './build-types';
import type { PenColourName } from '@liveworkspace/element-model/pen-colours';
import type { EmbedProvider } from '@liveworkspace/model-core/youtube';
import type { LinkedFile } from '@liveworkspace/element-model/linked-file';
import type { LiveItem, LiveTab } from '@liveworkspace/element-model/live-item';
import type { HeroCaption } from './web-components';
import type { ImageCredit } from '@liveworkspace/model-core/image-credit';
import type {
  AnimationSpeed,
  ElementAnimation,
  TextAnimation,
  ElementId,
  ElementLink,
  Padding,
  TextAlignX,
  TextAlignY,
  TextSize,
} from './index';

export type { ChartLegendPosition, ShapeElement } from './shape-element';
export type { TableCellStyle, TableElement, TextElement, TextSizing } from './text-elements';

export type StickyElement<Action = ElementAction> = {
  id: ElementId;
  type: 'sticky';
  // Layer membership (docs/specs/006-document/layers.md) — see ShapeElement.layerId.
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
  // Per-range label formatting (docs/specs/008-canvas/canvas-and-palette.md); see ShapeElement.richText.
  richText?: TextRun[];
};

// --- Images ---------------------------------------------------------------

// See docs/specs/009-elements/images.md. A boxed element that renders user-uploaded
// image bytes inside its bounding box. The bytes themselves live in
// R2 (server-side); the element carries only the opaque id the API
// resolves to a `GET /api/images/<id>` URL, so the document payload
// stays small + a future "delete from gallery" can break the
// reference without rewriting every document.
export type ImageElement<Action = ElementAction> = {
  id: ElementId;
  type: 'image';
  // Layer membership (docs/specs/006-document/layers.md) — see ShapeElement.layerId.
  layerId?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  // R2 object key for the uploaded bytes. Null when the user has
  // dropped a placeholder but not yet picked an image: the canvas
  // renders the dashed empty-state thumbnail in that case.
  imageId: string | null;
  // The Explorer's file it shows in place of a gallery picture, each reader with their own access
  // (liveworkspace/docs/specs/004-index/linked-files.md): its id, and what it was last seen as. `imageId` is then null.
  linkedFile?: LinkedFile;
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
  // Where the empty frame's face (No image yet and its Select Image button) sits, as fractions of the box: set by a
  // layout that lays words or a panel over part of the frame (docs/specs/009-elements/images.md "Placeholder
  // rendering"). Absent = the whole box.
  emptyFaceArea?: ImageFaceArea;
  // Hero caption card (docs/specs/009-elements/web-components-and-no-groups.md): a themed card inset near the bottom of the
  // image carrying a title + a supporting line, in `fillColor` with
  // `textColor` (white by default). Present = shown; the palette's Hero is an
  // image created with one, and any image can gain or lose it from the menu.
  heroCaption?: HeroCaption;
  // The part of the picture kept, the shape the box is cut to, and drawing it in grey
  // (docs/specs/009-elements/picture-crop-and-mask.md). Absent = the whole picture, the box, in colour.
  crop?: ImageCrop;
  mask?: ImageMask;
  greyscale?: true;
  // The picture this one was cut out of by Remove Background (liveworkspace/docs/specs/011-workbench/remove-background.md): a
  // gallery id, or a data: URI in an Offline document. Restore Original puts it back.
  originalImageId?: string;
  // Creator + licence credit of a picture picked from Image search
  // (docs/specs/009-elements/image-search.md). Absent for uploads.
  credit?: ImageCredit;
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
  // at render time so saved documents round-trip independent of the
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
  link?: ElementLink;
  commentThread?: CommentThread;
  // Assigned action (docs/specs/012-collaboration/assigned-actions.md): at most one per element, non-undoable like
  // the comment thread. See element-action.ts.
  action?: Action;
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
export type FreehandElement<Action = ElementAction> = {
  id: ElementId;
  type: 'freehand';
  // Layer membership (docs/specs/006-document/layers.md) — see ShapeElement.layerId.
  layerId?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  /**
   * The stroke's points, normalised into its box, and a pen's pressure at each when it reported
   * one, packed into one block: base64 of a version byte, a flags byte and a little-endian record
   * per point (x u16, y u16, optional pressure u8). See docs/specs/006-document/stroke-points.md.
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
  // at render time so saved documents round-trip independent of the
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
  // When it comes onto a presented slide (docs/specs/012-collaboration/presentation-mode.md "Builds").
  build?: ElementBuild;
  link?: ElementLink;
  commentThread?: CommentThread;
  // Assigned action (docs/specs/012-collaboration/assigned-actions.md): at most one per element, non-undoable like
  // the comment thread. See element-action.ts.
  action?: Action;
  note?: string;
  // Per-range note formatting (docs/specs/009-elements/rich-text-notes.md): runs carrying bold / italic /
  // underline / heading / link deltas. `note` stays the plain-text mirror,
  // always === runsPlainText(noteRich). Absent = an unformatted note, which
  // renders exactly as it always did.
  noteRich?: TextRun[];
};

// --- Article margin notes --------------------------------------------------

// A margin note of an article (docs/specs/007-editor/article-pages.md "Comments and actions"): the
// marker in a page's margin beside the text its comment thread or action is on, kept beside that
// text as the writing moves (./article-notes). It is a boxed element so selection, layering, lock,
// comments and assigned actions treat it like any other; it does NOT resize or turn, and has no
// inline label. The shared boxed fields are declared (mostly always-undefined here) so the union
// code paths compile without per-type guards, mirroring ImageElement.
export type ArticleNoteElement<Action = ElementAction> = {
  id: ElementId;
  type: 'article-note';
  // Layer membership (docs/specs/006-document/layers.md) — see ShapeElement.layerId.
  layerId?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  // The element note (docs/specs/009-elements/rich-text-notes.md), as on every boxed element.
  note?: string;
  // Per-range note formatting (docs/specs/009-elements/rich-text-notes.md): runs carrying bold / italic /
  // underline / heading / link deltas. `note` stays the plain-text mirror,
  // always === runsPlainText(noteRich). Absent = an unformatted note, which
  // renders exactly as it always did.
  noteRich?: TextRun[];
  // What the note holds, and so its glyph: a comment thread (a speech bubble) or an action (a tick).
  articleNote: 'comment' | 'action';
  // Unused by the marker's fixed chip, but declared for the generic colour code paths.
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
  // A margin note has no editable label; declared always-undefined so the
  // generic "boxed element has a label" paths compile (mirrors Table/Image).
  label?: string;
  locked?: boolean;
  opacity?: number; // 0..1, defaults to 1
  link?: ElementLink;
  commentThread?: CommentThread;
  // Assigned action (docs/specs/012-collaboration/assigned-actions.md): at most one per element, non-undoable like
  // the comment thread. See element-action.ts.
  action?: Action;
  // Shared boxed-element fields that the generic union code paths (format
  // painter, geometry, search) read uniformly. A margin note doesn't expose
  // UI for these — it's a fixed, non-rotating marker with no inline text —
  // so they stay undefined in practice; declared for parity the same way
  // ImageElement / TableElement declare their always-undefined text fields.
  rotation?: number;
  // Looping CSS animation (docs/specs/008-canvas/canvas-and-palette.md "Animated elements"). Undefined = static.
  animation?: ElementAnimation;
  // Speed of `animation` (multiplier on its base duration). Default 'slow'
  // (DEFAULT_ANIMATION_SPEED).
  animationSpeed?: AnimationSpeed;
  // Whether `animation` loops. Undefined / true = loop forever (the
  // default); false = play once and hold.
  animationRepeat?: boolean;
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
// and the editor fetches a preview (title / site / favicon / image) through
// the api worker's `/api/unfurl` endpoint and caches it in `meta`. The
// metadata rides the normal tab sync, so peers + reloads get it for free.
// Resizable like a shape; carries the shared boxed fields (mostly
// always-undefined, mirroring ArticleNoteElement) for the generic code paths.
// Only the fields the card actually renders (title / image / favicon).
// The unfurl endpoint also returns siteName + description, but nothing
// draws them, so they aren't cached onto the element or persisted.
export type LinkCardMeta = {
  // The URL this metadata was fetched for — guards against showing stale
  // preview after the link changes.
  url: string;
  title?: string;
  image?: string; // og:image URL (referenced directly, not stored)
  favicon?: string; // resolved favicon URL
};

export type LinkCardElement<Action = ElementAction> = {
  id: ElementId;
  type: 'link-card';
  // Layer membership (docs/specs/006-document/layers.md) — see ShapeElement.layerId.
  layerId?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  // Cached unfurl preview for `link` (a url-kind ElementLink). Absent until
  // a URL is set + fetched; the card shows the bare URL meanwhile.
  meta?: LinkCardMeta;
  // fillColor = card background; strokeColor = card border; textColor = the
  // title/site text.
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
  // The URL source + everyday boxed fields.
  link?: ElementLink;
  label?: string;
  locked?: boolean;
  opacity?: number;
  // Drop shadow (docs/specs/008-canvas/element-shadows.md). Absent = no shadow; see shadow.ts.
  shadow?: ElementShadow;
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
  aspectLocked?: boolean;
  commentThread?: CommentThread;
  // Assigned action (docs/specs/012-collaboration/assigned-actions.md): at most one per element, non-undoable like
  // the comment thread. See element-action.ts.
  action?: Action;
  note?: string;
  // Per-range note formatting (docs/specs/009-elements/rich-text-notes.md): runs carrying bold / italic /
  // underline / heading / link deltas. `note` stays the plain-text mirror,
  // always === runsPlainText(noteRich). Absent = an unformatted note, which
  // renders exactly as it always did.
  noteRich?: TextRun[];
  // Declared for the generic union code paths (format painter, geometry,
  // search), unused by the card UI — mirrors ArticleNoteElement.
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
export type VideoElement<Action = ElementAction> = {
  id: ElementId;
  type: 'video';
  // Layer membership (docs/specs/006-document/layers.md) — see ShapeElement.layerId.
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
  // A live embed (`embedProvider: 'live'`, liveworkspace/docs/specs/004-index/live-embeds.md): the item it shows, by
  // its app and index id (never a share code), and the snapshot drawn when it is not live: the item's name and a
  // small raster picture, both as last seen. @liveworkspace/element-model/live-item checks them.
  liveItem?: LiveItem;
  liveName?: string;
  livePoster?: string;
  // The target's tab the frame opens on, and whether readers stay on it (live-embeds.md "Choosing a tab").
  liveTab?: LiveTab;
  liveTabFixed?: true;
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
  // body: a table's header row (docs/specs/008-canvas/canvas-and-palette.md). Unset falls back to
  // a tint of the grid stroke, so an unset heading looks exactly as it always did.
  //
  // Separate from `fillColor` because they are separate surfaces: wanting a
  // coloured heading over a plain body is the normal case, not an exotic one.
  headerFill?: string;
  // The URL source + everyday boxed fields.
  link?: ElementLink;
  label?: string;
  locked?: boolean;
  opacity?: number;
  // Drop shadow (docs/specs/008-canvas/element-shadows.md). Absent = no shadow; see shadow.ts.
  shadow?: ElementShadow;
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
  aspectLocked?: boolean;
  commentThread?: CommentThread;
  // Assigned action (docs/specs/012-collaboration/assigned-actions.md): at most one per element, non-undoable like
  // the comment thread. See element-action.ts.
  action?: Action;
  note?: string;
  // Per-range note formatting (docs/specs/009-elements/rich-text-notes.md): runs carrying bold / italic /
  // underline / heading / link deltas. `note` stays the plain-text mirror,
  // always === runsPlainText(noteRich). Absent = an unformatted note, which
  // renders exactly as it always did.
  noteRich?: TextRun[];
  // Declared for the generic union code paths (format painter, geometry,
  // search), unused by the card UI — mirrors ArticleNoteElement.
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
// configures instead of writes: a sticker is artwork, so opening a text caret
// on it would offer to edit something that isn't its to edit.
const UNTYPED_SHAPES = new Set<string>([
  'sticker',
  // A tab window shows another tab (docs/specs/009-elements/tab-window.md); there is nothing to write on it.
  'tab-window',
]);

export function takesTypedLabel(el: { type: string; shape?: string }): boolean {
  if (el.type === 'arrow') return false;
  if (el.type !== 'shape') return true;
  return !UNTYPED_SHAPES.has(el.shape ?? '');
}

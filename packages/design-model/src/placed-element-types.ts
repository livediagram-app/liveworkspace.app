// The elements placed on a page whole: images, annotations, link cards and videos.
// Re-exported by ./element-types.
import type { TextRun } from '@liveworkspace/model-core/rich-text';
import type { CommentThread } from './comments';
import type { ElementAction } from '@liveworkspace/element-model/element-action';
import type {
  BorderStroke,
  BorderStyle,
  BorderRadius,
} from '@liveworkspace/model-core/border-style';
import type { ElementShadow } from '@liveworkspace/element-model/shadow';
import type { ImageCrop, ImageFaceArea, ImageMask } from '@liveworkspace/element-model/image-frame';
import type { EmbedProvider } from '@liveworkspace/model-core/youtube';
import type { LinkedFile } from '@liveworkspace/element-model/linked-file';
import type { LiveItem, LiveTab } from '@liveworkspace/element-model/live-item';
import type { HeroCaption } from '@liveworkspace/element-model/web-components';
import type { ComponentMember } from './components';
import type { ImageCredit } from './image-credit';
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

// See docs/specs/009-elements/images.md. A boxed element that renders user-uploaded
// image bytes inside its bounding box. The bytes themselves live in
// R2 (server-side); the element carries only the opaque id the API
// resolves to a `GET /api/images/<id>` URL, so the design payload
// stays small + a future "delete from gallery" can break the
// reference without rewriting every design.
export type ImageElement<L = ItemLink> = {
  id: ElementId;
  type: 'image';
  // Layer membership (docs/specs/006-design/layers.md) — see ShapeElement.layerId.
  layerId?: string;
  // An element of an open component edit session (docs/specs/009-elements/components.md "Editing the main").
  componentMember?: ComponentMember;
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
  // The part of the picture shown, the shape it is cut to, and drawn without colour
  // (docs/specs/009-elements/picture-crop-and-mask.md). Absent = the whole picture, the box, in colour.
  crop?: ImageCrop;
  mask?: ImageMask;
  greyscale?: true;
  // Hero caption card (docs/specs/009-elements/web-components-and-no-groups.md): a themed card inset near the bottom of the
  // image carrying a title + a supporting line, in `fillColor` with
  // `textColor` (white by default). Present = shown; the palette's Hero is an
  // image created with one, and any image can gain or lose it from the menu.
  heroCaption?: HeroCaption;
  // The picture this one was cut out of by Remove Background
  // (liveworkspace/docs/specs/011-workbench/remove-background.md): a gallery id, or a data: URI in an Offline
  // design. Restore Original puts it back.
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
  // at render time so saved designs round-trip independent of the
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

// See docs/specs/009-elements/annotations.md. A fixed-size themed circle holding a note
// glyph: hover it to read its `note` floating above the canvas, click it to
// edit the note. It is a boxed element so it flows through every generic
// path (selection, drag, layering, lock, group, link, colours, comments,
// the note feature), but it does NOT resize (no handles) — it stays a tidy
// marker. There is no inline label; the content lives entirely in `note`.
// The shared boxed fields are declared (mostly always-undefined here) so the
// union code paths compile without per-type guards, mirroring ImageElement.
export type AnnotationElement<L = ItemLink> = {
  id: ElementId;
  type: 'annotation';
  // Layer membership (docs/specs/006-design/layers.md) — see ShapeElement.layerId.
  layerId?: string;
  // An element of an open component edit session (docs/specs/009-elements/components.md "Editing the main").
  componentMember?: ComponentMember;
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
  // body: a table's header row (docs/specs/008-canvas/canvas-and-palette.md). Unset falls back to
  // a tint of the grid stroke, so an unset heading looks exactly as it always did.
  //
  // Separate from `fillColor` because they are separate surfaces: wanting a
  // coloured heading over a plain body is the normal case, not an exotic one.
  headerFill?: string;
  // An annotation has no editable label; declared always-undefined so the
  // generic "boxed element has a label" paths compile (mirrors Table/Image).
  label?: string;
  locked?: boolean;
  opacity?: number; // 0..1, defaults to 1
  link?: ElementLink<L>;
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
// always-undefined, mirroring AnnotationElement) for the generic code paths.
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

export type LinkCardElement<L = ItemLink> = {
  id: ElementId;
  type: 'link-card';
  // Layer membership (docs/specs/006-design/layers.md) — see ShapeElement.layerId.
  layerId?: string;
  // An element of an open component edit session (docs/specs/009-elements/components.md "Editing the main").
  componentMember?: ComponentMember;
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
  link?: ElementLink<L>;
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
export type VideoElement<L = ItemLink> = {
  id: ElementId;
  type: 'video';
  // Layer membership (docs/specs/006-design/layers.md) — see ShapeElement.layerId.
  layerId?: string;
  // An element of an open component edit session (docs/specs/009-elements/components.md "Editing the main").
  componentMember?: ComponentMember;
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
  link?: ElementLink<L>;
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

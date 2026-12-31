import { layerSnapTargets } from '@liveknowledge/document';
import {
  chartDropInBox,
  isFixedSizeShape,
  layOutPages,
  pageAt,
  pageContentBox,
  pagesOf,
  type ShapeKind,
} from '@liveknowledge/document';
import { inheritedSizeFor } from '@liveworkspace/document-editor/lib/canvas';
import {
  drawnArrowEnds,
  pageJoins,
  type DrawnArrowEndOptions,
} from '@liveworkspace/workbench/lib/drawn-arrow-ends';
import {
  createImage,
  applyShapeVariant,
  createShape,
  createSticky,
  createTable,
  createPresetText,
  createVideo,
  DEFAULT_TEXT_PRESET,
  textSizeFields,
  defaultIconAnimation,
  type ArrowElement,
  type ArrowEnds,
  type BoxedElement,
  type Element,
  type LaidOutPage,
  type Tab,
  type TextElement,
  type TextPresetId,
} from '@liveknowledge/document';
import { deriveNewBoxedColours } from '@/lib/themes';
import type { Layer, ThemeDefinition } from '@liveknowledge/document';
import { isTechIconId } from '@liveworkspace/workbench/lib/tech-icons';
import { getSticker, stickerDropSize } from '@liveworkspace/workbench/lib/stickers';
import type { PendingDraw } from '@/lib/draw-mode';

// The pure element construction behind commitDraw (docs/specs/008-canvas/canvas-and-palette.md draw-to-add),
// lifted out of useShapeDrawing: each builder interprets the gesture's
// raw start + end canvas points for its intent kind (box vs line vs
// composite) and returns the minted element(s). The hook stays the
// owner of everything stateful — the functional commit, selection,
// telemetry, and the image-picker follow-up.

// Stroke for a new arrow when the active theme has no explicit
// `elementStroke` (the Brand theme). brand-500 — matches the shape
// default stroke (`defaultStrokeColor`) so an added arrow reads as the
// accent like every other new element, instead of ArrowView's slate-700
// fallback (which looked like an un-themed black line + arrowhead).
export const NEW_ARROW_THEME_STROKE_FALLBACK = '#0ea5e9';

// A press with under 16 canvas-px of travel in either axis is a tap /
// stray click rather than a real drag; every intent branch shares the
// same threshold so the two gestures can't disagree.
const TAP_TRAVEL_PX = 16;

export const isDrawTap = (startX: number, startY: number, endX: number, endY: number): boolean =>
  Math.abs(endX - startX) < TAP_TRAVEL_PX && Math.abs(endY - startY) < TAP_TRAVEL_PX;

// Largest box of the given aspect (width / height) that fits inside w x h.
// Used by the embed draw (docs/specs/009-elements/youtube-video.md): its 16:9 lock means the drag chooses the
// scale, not the ratio, so the frame is fitted into the drawn box rather than
// stretched to fill it.
function fitToAspect(w: number, h: number, aspect: number): { width: number; height: number } {
  return w / h > aspect ? { width: h * aspect, height: h } : { width: w, height: w / aspect };
}

// The embed's locked ratio (docs/specs/009-elements/youtube-video.md), read off the factory rather than
// written twice — createVideo's 480x270 IS the definition of 16:9 here.
const EMBED_ASPECT = 16 / 9;

// The box a DRAG lands, in canvas coords: the drawn rectangle as-is for every
// intent except an aspect-locked embed, which is fitted inside it and centred
// on it (docs/specs/009-elements/youtube-video.md). Exported so CanvasDrawPreview outlines exactly the box
// that will commit — previewing the raw drag while the commit fitted it would
// show the user one rectangle and hand them another.
export function drawnDragBox(
  intent: PendingDraw,
  startX: number,
  startY: number,
  endX: number,
  endY: number,
): { x: number; y: number; width: number; height: number } {
  const drawnWidth = Math.max(TAP_TRAVEL_PX, Math.abs(endX - startX));
  const drawnHeight = Math.max(TAP_TRAVEL_PX, Math.abs(endY - startY));
  const left = Math.min(startX, endX);
  const top = Math.min(startY, endY);
  if (intent.type !== 'video') {
    return { x: left, y: top, width: drawnWidth, height: drawnHeight };
  }
  const fitted = fitToAspect(drawnWidth, drawnHeight, EMBED_ASPECT);
  return {
    // Centre the slack, so the frame sits where the user aimed rather than
    // hugging one corner of the box they drew.
    x: left + (drawnWidth - fitted.width) / 2,
    y: top + (drawnHeight - fitted.height) / 2,
    ...fitted,
  };
}

// Arrow branch. A stray click lays the default 160px horizontal arrow
// across the click point (so the user isn't left wondering why nothing
// appeared); a real drag uses the dragged endpoints as-is. Y is always
// anchored at startY for a click (a click wants a flat line). Each
// drawn endpoint snaps onto a nearby arrow's line at draw time
// (docs/specs/008-canvas/arrow-to-arrow.md) so drawing a message onto another arrow connects
// immediately; a stray click lays the placeholder free (no snapping).
export function buildDrawnArrow(
  startX: number,
  startY: number,
  endX: number,
  endY: number,
  elements: Element[],
  theme: ThemeDefinition,
  // The Line / Arrow tiles' heads, and the page rule a drawn end keeps (pageJoins).
  opts: { ends?: ArrowEnds; joins?: DrawnArrowEndOptions['joins'] } = {},
): ArrowElement {
  const isClick = isDrawTap(startX, startY, endX, endY);
  const arrowStartX = isClick ? startX - 80 : startX;
  const arrowEndX = isClick ? startX + 80 : endX;
  const arrowEndY = isClick ? startY : endY;
  // The ends land where they were drawn (drawn-arrow-ends, shared with every editor): a stray click's
  // placeholder free, a drag's ends pinned to the shapes, arrows or anchors they were drawn onto, so a press
  // on one shape dragged to another connects both (Work Tracker 1983).
  const { from, to } = isClick
    ? {
        from: { kind: 'free' as const, x: arrowStartX, y: startY },
        to: { kind: 'free' as const, x: arrowEndX, y: arrowEndY },
      }
    : drawnArrowEnds({ x: arrowStartX, y: startY }, { x: arrowEndX, y: arrowEndY }, elements, {
        pinToShapes: true,
        ...(opts.joins ? { joins: opts.joins } : {}),
      });
  return {
    id: crypto.randomUUID(),
    type: 'arrow',
    from,
    to,
    arrowEnds: opts.ends ?? 'none',
    strokeColor: theme.elementStroke ?? NEW_ARROW_THEME_STROKE_FALLBACK,
  };
}

// The arrow a draw gesture lands, dressed as it lands: in its tool's remembered style. The live
// preview and the commit both build it here, so what the drag shows is what the release lands,
// down to the stroke width and the arrowhead.
export function buildDressedDrawnArrow(
  intent: Extract<PendingDraw, { type: 'arrow' }>,
  startX: number,
  startY: number,
  endX: number,
  endY: number,
  board: {
    elements: Element[];
    layers?: Layer[];
    theme: ThemeDefinition;
    // Pages mode's laid-out pages: a drawn end never joins another page (pageJoins). Absent outside Pages.
    pages?: readonly LaidOutPage[] | null;
  },
  styleNewElement: <T extends Element>(el: T) => T,
): ArrowElement {
  // Its ends pin only to what can be seen: never onto a hidden layer, a locked one included.
  const targets = layerSnapTargets(board.elements, board.layers);
  return styleNewElement(
    buildDrawnArrow(startX, startY, endX, endY, targets, board.theme, {
      ends: intent.ends,
      joins: pageJoins(board.pages, targets),
    }),
  );
}

// A text style on a slide spans this share of the slide's width, centred (canvas-and-palette.md "On a slide, a style
// spans the slide").
export const SLIDE_TEXT_SPAN = 0.8;

/** The slide a canvas point lies on, if the tab has pages and the point is on a slide. */
export function slideAt(
  tab: Pick<Tab, 'pages' | 'pageOrientation'> | undefined,
  x: number,
  y: number,
): { x: number; width: number } | undefined {
  if (!tab?.pages) return undefined;
  const page = pageAt(layOutPages(pagesOf(tab)), { x, y });
  return page?.kind === 'slide' ? page.rect : undefined;
}

/** Where a chart kind dropped at a canvas point stands when the point is on a slide or an infographic page: sized for
 *  the page (@liveworkspace/element-model/chart-drop-size); null anywhere else, or for a kind that is not a chart. */
export function chartDropOn(
  tab: Pick<Tab, 'pages' | 'pageOrientation'> | undefined,
  kind: ShapeKind,
  x: number,
  y: number,
): ReturnType<typeof chartDropInBox> {
  if (!tab?.pages) return null;
  const page = pageAt(layOutPages(pagesOf(tab)), { x, y });
  return page ? chartDropInBox(kind, page.kind, pageContentBox(page), x, y) : null;
}

/** A new text in a style (docs/specs/008-canvas/canvas-and-palette.md "Text styles"), centred on a canvas point,
 *  left aligned; on a slide (`slide`, its rect), 80% of its width and centred across it, wrapping there. */
export function presetTextAt(
  x: number,
  y: number,
  preset: TextPresetId = DEFAULT_TEXT_PRESET,
  slide?: { x: number; width: number },
): TextElement {
  const made = createPresetText(x, y, preset);
  if (slide) {
    const width = Math.round(slide.width * SLIDE_TEXT_SPAN);
    return {
      ...made,
      x: slide.x + (slide.width - width) / 2,
      y: y - made.height / 2,
      width,
      sizing: 'wrap',
    };
  }
  return { ...made, x: x - made.width / 2, y: y - made.height / 2 };
}

// A drawn text style: a tap drops the style's own box centred on the tap (never the selected element's size); a drag
// sets its width, so it wraps there, its height the text's.
function buildDrawnText(
  preset: TextPresetId | undefined,
  startX: number,
  startY: number,
  endX: number,
  endY: number,
  slide?: { x: number; width: number },
): TextElement {
  const tapped = presetTextAt(startX, startY, preset, slide);
  if (isDrawTap(startX, startY, endX, endY)) return tapped;
  const box = drawnDragBox({ type: 'text' }, startX, startY, endX, endY);
  return { ...tapped, x: box.x, y: box.y, width: box.width, sizing: 'wrap' };
}

// Boxed branch (shape / text / sticky / image / table / embed).
// A tap drops the element centred on the tap at its inherited size (the
// armed-time selection's size, else the factory default; circle/diamond stay
// square); a real drag sizes it to the dragged box (16px floor). Mirrors the
// arrow branch's stray-click handling.
export function buildDrawnBoxed(
  intent: Extract<PendingDraw, { type: 'shape' | 'text' | 'sticky' | 'image' | 'table' | 'video' }>,
  startX: number,
  startY: number,
  endX: number,
  endY: number,
  inheritFrom: Element | null,
  activeTab: Tab,
): BoxedElement {
  // A text style is its own size and alignment, whatever is selected and whatever the tab's text size.
  if (intent.type === 'text') {
    const text = buildDrawnText(
      intent.preset,
      startX,
      startY,
      endX,
      endY,
      slideAt(activeTab, startX, startY),
    );
    return {
      ...text,
      ...deriveNewBoxedColours(text, {
        backgroundColor: activeTab.backgroundColor,
        patternColor: activeTab.patternColor,
        theme: activeTab.theme,
      }),
    };
  }
  const isTap = isDrawTap(startX, startY, endX, endY);
  const base =
    intent.type === 'shape'
      ? applyShapeVariant(createShape(intent.kind, startX, startY), intent.variant)
      : intent.type === 'sticky'
        ? createSticky(startX, startY)
        : intent.type === 'table'
          ? createTable(startX, startY)
          : intent.type === 'video'
            ? // The Media tab has a tile per service (docs/specs/009-elements/embed-providers.md), so the
              // choice arrives on the intent and lands on the element
              // here rather than leaving a bare embed to re-point.
              createVideo(startX, startY, intent.provider)
            : createImage(startX, startY);
  const tapSize = inheritedSizeFor(base, inheritFrom);
  // A fixed-size kind (docs/specs/009-elements/badge.md) ignores the drag entirely: dragging one out
  // still places it, at the one size it is meant to be.
  const fixedSize = base.type === 'shape' && isFixedSizeShape(base.shape);
  // Shared with the live preview so the outline the user sizes against is the
  // box that lands — including the embed's 16:9 fit (docs/specs/009-elements/youtube-video.md).
  const dragBox = drawnDragBox(intent, startX, startY, endX, endY);
  const drawnWidth = fixedSize || isTap ? tapSize.width : dragBox.width;
  const height = fixedSize || isTap ? tapSize.height : dragBox.height;
  // A tapped sticker (docs/specs/010-palette/stickers.md) takes its flavour's aspect rather than the
  // per-kind default: emoji stickers are square, badge pills are wide, and
  // both are the one `sticker` kind, so the default-size table can't say it.
  // A DRAGGED one keeps the box the user dragged, like anything else.
  const width =
    isTap && intent.type === 'shape' && intent.kind === 'sticker' && intent.stickerId
      ? stickerDropSize(getSticker(intent.stickerId), { width: drawnWidth, height }).width
      : drawnWidth;
  // A chart tapped onto a slide or infographic page is sized for the page (pie-chart.md "Behaviour").
  const onPage =
    isTap && intent.type === 'shape' ? chartDropOn(activeTab, intent.kind, startX, startY) : null;
  const x = onPage ? onPage.x : isTap ? startX - width / 2 : dragBox.x;
  const y = onPage ? onPage.y : isTap ? startY - height / 2 : dragBox.y;
  const colours = deriveNewBoxedColours(base, {
    backgroundColor: activeTab.backgroundColor,
    patternColor: activeTab.patternColor,
    theme: activeTab.theme,
  });
  // Seed the tab's default text size onto the new element (docs/specs/004-interface-design/fonts.md); past 48 px a
  // shape takes the rest as its scale.
  const textSize = activeTab.defaultTextSize
    ? textSizeFields(base.type, activeTab.defaultTextSize)
    : {};
  return {
    ...base,
    ...colours,
    x,
    y,
    width: onPage ? onPage.width : width,
    height: onPage ? onPage.height : height,
    ...textSize,
    // Icon draw intent: carry the chosen glyph id + seed label onto the
    // freshly-drawn 'icon' shape (so palette icons / tech icons draw to
    // size like any shape, see draw-mode.ts).
    ...(intent.type === 'shape' && intent.iconId
      ? {
          iconId: intent.iconId,
          ...(intent.label ? { label: intent.label } : {}),
          // The four animated glyphs arrive already moving (docs/specs/008-canvas/canvas-and-palette.md).
          ...(defaultIconAnimation(intent.iconId)
            ? { iconAnimation: defaultIconAnimation(intent.iconId) }
            : {}),
        }
      : {}),
    // Technology marks render at a fixed size (docs/specs/010-palette/technology-icons.md), so warping the
    // box can't warp the mark — the aspect lock createShape('icon') bakes
    // in would only fight resizing the caption room, so drop it.
    ...(intent.type === 'shape' && intent.iconId && isTechIconId(intent.iconId)
      ? { aspectLocked: false }
      : {}),
    // Sticker draw intent (docs/specs/010-palette/stickers.md): carry the chosen art. Lands SQUARE to
    // the canvas — an automatic tilt was tried and dropped, see the spec.
    // Rotation is still available by hand, from the element's Rotation menu.
    ...(intent.type === 'shape' && intent.kind === 'sticker' && intent.stickerId
      ? { stickerId: intent.stickerId }
      : {}),
  };
}

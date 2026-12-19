import {
  ICON_SHAPE_DROP_PX,
  layerSnapTargets,
  NOTATION_VARIANTS,
  rederiveColorPresetForTheme,
  withIconMode,
} from '@livediagram/document';
import {
  defaultSessionConfig,
  eventStormingNote,
  eventStormingNoteSize,
  eventStormingTilt,
  eventStormingBoardLayerId,
  isEventStormingTab,
  isFixedSizeShape,
  isLayerLocked,
  isLayerVisible,
  REACTION_PAD_LABEL,
  type EventStormingNoteKind,
  type StickyElement,
} from '@livediagram/document';
import { ARROW_SNAP_THRESHOLD_PX, inheritedSizeFor, SNAP_THRESHOLD } from '@/lib/canvas';
import {
  createComponent,
  createImage,
  createLinkCard,
  applyShapeVariant,
  createShape,
  createSticky,
  createTable,
  createText,
  createVideo,
  CONNECTOR_LOOKS,
  defaultIconAnimation,
  bodyDropAnchor,
  endpointPosition,
  snapToAnchor,
  snapToArrowPoint,
  type ArrowElement,
  type ArrowEnds,
  type ComponentKind,
  type Element,
  type Endpoint,
  type Tab,
} from '@livediagram/document';
import { deriveNewBoxedColours, getTheme } from '@/lib/themes';
import type { Layer, ThemeDefinition } from '@livediagram/document';
import { isTechIconId } from '@liveworkspace/workbench/lib/tech-icons';
import { getSticker, stickerDropSize } from '@liveworkspace/workbench/lib/stickers';
import type { PendingDraw } from '@/lib/draw-mode';
import { stampSizeFor } from '@/lib/stamp-placement';
import { placedTextBox } from '@/lib/text-hug';
import { boardShape } from '@/lib/whiteboard-tool';

// The pure element construction behind commitDraw (docs/specs/008-canvas/canvas-and-palette.md draw-to-add),
// lifted out of useShapeDrawing: each builder interprets the gesture's
// raw start + end canvas points for its intent kind (box vs line vs
// composite) and returns the minted element(s). The hook stays the
// owner of everything stateful — the functional commit, selection,
// telemetry, and the image-picker follow-up.

// The board-wide sticky treatment on an event-storming board (docs/specs/021-event-storming/event-storming.md):
// one size for life (the plain square silhouette — tap-inheritance and
// drag-sizing both stand down), plus a random hand-placed tilt (±1.1°,
// one decimal) so a wall of notes reads as a workshop rather than a grid.
function eventStormingBoardStickyExtras(): Partial<StickyElement> {
  return {
    width: 200,
    height: 200,
    fixedSize: true,
    // Auto-fit, centred both ways (docs/specs/021-event-storming/event-storming.md): a workshop note is one short
    // phrase that should FILL its paper and sit in the middle of it, like a
    // marker-written sticky — never a small line clinging to the top-left.
    // The note can't be resized, so the text adapting is what makes a long
    // phrase legible.
    textSize: 'scale',
    textAlignX: 'center',
    textAlignY: 'middle',
    rotation: eventStormingTilt(),
  };
}

// The layer stamp for an event-storming note, or nothing when the board /
// target layer can't take it (see the call site above). One board, one
// layer, so the note's kind doesn't enter into it.
function esBoardLayerStamp(activeTab: Tab): { layerId?: string } {
  if (!isEventStormingTab(activeTab)) return {};
  const layerId = eventStormingBoardLayerId();
  const layer = activeTab.layers?.find((l) => l.id === layerId);
  if (!layer || !isLayerVisible(layer) || isLayerLocked(layer)) return {};
  return { layerId };
}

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

const isDrawTap = (startX: number, startY: number, endX: number, endY: number): boolean =>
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
// immediately; a stray click lays the placeholder free (no snapping). With `pinToShapes` (a
// Diagram tab's connector, docs/specs/008-canvas/canvas-and-palette.md "Adding elements"), an end
// near a shape's anchor or released over its body pins to it, as an endpoint drag does
// (arrow-endpoint-resolve): a connector drawn from one shape to another is connected at once and
// follows them, where before both ends were left free under the shapes.
export function buildDrawnArrow(
  startX: number,
  startY: number,
  endX: number,
  endY: number,
  elements: Element[],
  theme: ThemeDefinition,
  // The whiteboard's Line / Arrow shapes (docs/specs/023-draw-mode/draw-mode.md): their heads, and
  // no colour so the board's ink shows.
  opts: { ends?: ArrowEnds; unpainted?: boolean; pinToShapes?: boolean } = {},
): ArrowElement {
  const isClick = isDrawTap(startX, startY, endX, endY);
  const arrowStartX = isClick ? startX - 80 : startX;
  const arrowEndX = isClick ? startX + 80 : endX;
  const arrowEndY = isClick ? startY : endY;
  // `towards`: where the other end is, for the anchor a body drop faces; `skipId`: the shape the
  // other end is pinned to, so a short arrow leaving a shape never pins back onto it.
  const snapDrawn = (
    x: number,
    y: number,
    towards: { x: number; y: number },
    skipId: string | null,
  ): Endpoint => {
    if (isClick) return { kind: 'free', x, y };
    const point = { x, y };
    if (opts.pinToShapes) {
      const near = snapToAnchor(
        point,
        skipId ? elements.filter((e) => e.id !== skipId) : elements,
        SNAP_THRESHOLD,
      );
      if (near) return { kind: 'pinned', elementId: near.elementId, anchor: near.anchor };
    }
    const hit = snapToArrowPoint(point, elements, ARROW_SNAP_THRESHOLD_PX, '');
    if (hit) return { kind: 'on-arrow', arrowId: hit.arrowId, t: hit.t };
    const body = opts.pinToShapes ? bodyDropAnchor(point, elements, towards, skipId) : null;
    if (body) return { kind: 'pinned', elementId: body.elementId, anchor: body.anchor };
    return { kind: 'free', x, y };
  };
  const from = snapDrawn(arrowStartX, startY, { x: arrowEndX, y: arrowEndY }, null);
  const to = snapDrawn(
    arrowEndX,
    arrowEndY,
    from.kind === 'free' ? { x: from.x, y: from.y } : endpointPosition(from, elements),
    from.kind === 'pinned' ? from.elementId : null,
  );
  return {
    id: crypto.randomUUID(),
    type: 'arrow',
    from,
    to,
    arrowEnds: opts.ends ?? 'none',
    ...(opts.unpainted
      ? {}
      : { strokeColor: theme.elementStroke ?? NEW_ARROW_THEME_STROKE_FALLBACK }),
  };
}

// The arrow a draw gesture lands, dressed as it lands (docs/specs/023-draw-mode/draw-mode.md
// "Shapes"): unpainted on a whiteboard so the board's ink shows, then in its tool's remembered
// style. The live preview and the commit both build it here, so what the drag shows is what the
// release lands, down to the stroke width and the arrowhead.
export function buildDressedDrawnArrow(
  intent: Extract<PendingDraw, { type: 'arrow' }>,
  startX: number,
  startY: number,
  endX: number,
  endY: number,
  board: { elements: Element[]; layers?: Layer[]; theme: ThemeDefinition; whiteboard: boolean },
  styleNewElement: <T extends Element>(el: T) => T,
): ArrowElement {
  // A Diagram tab's connector pins to the shapes it is drawn between; a whiteboard's line stays ink.
  // Its ends pin only to what can be seen: never onto a hidden layer, a locked one included.
  const targets = layerSnapTargets(board.elements, board.layers);
  const drawn = buildDrawnArrow(startX, startY, endX, endY, targets, board.theme, {
    ends: intent.ends,
    unpainted: board.whiteboard,
    pinToShapes: !board.whiteboard,
  });
  const styled = styleNewElement(board.whiteboard ? boardShape(drawn) : drawn);
  // A BPMN line look wins over the tool's remembered style: the tile promised it (docs/specs/009-elements/bpmn.md).
  return intent.flow ? { ...styled, ...CONNECTOR_LOOKS[intent.flow] } : styled;
}

// Component branch (docs/specs/008-canvas/canvas-and-palette.md, docs/specs/009-elements/web-components-and-no-groups.md): build the component at the theme's
// colours, then a tap drops it at its natural size centred on the tap, while
// a drag sizes it to the dragged box like any shape. A component is one
// element that lays itself out, so it re-flows into the box rather than
// zooming; an aspect-locked one (the Avatar) keeps its square, fitted into
// the box.
export function buildDrawnComponent(
  kind: ComponentKind,
  startX: number,
  startY: number,
  endX: number,
  endY: number,
  theme: ThemeDefinition,
): Element {
  const colors = {
    accent: theme.elementStroke ?? '#0284c7',
    surface: theme.elementFill ?? '#ffffff',
    ink: theme.elementText ?? '#0f172a',
    pageInk: theme.elementText,
  };
  if (isDrawTap(startX, startY, endX, endY)) return createComponent(kind, startX, startY, colors);
  const made = createComponent(kind, (startX + endX) / 2, (startY + endY) / 2, colors);
  if (made.type === 'arrow') return made;
  const box = drawnDragBox({ type: 'component', kind }, startX, startY, endX, endY);
  const side = Math.min(box.width, box.height);
  const size = made.aspectLocked ? { width: side, height: side } : box;
  return {
    ...made,
    ...size,
    x: box.x + (box.width - size.width) / 2,
    y: box.y + (box.height - size.height) / 2,
  };
}

// Boxed branch (shape / text / sticky / image / table / link card / embed).
// A tap drops the element centred on the tap at its inherited size (the
// armed-time selection's size, else the factory default; circle/diamond stay
// square); a real drag sizes it to the dragged box (16px floor). Mirrors the
// arrow branch's stray-click handling.
// A glyph dropped with Drop as Shape on (docs/specs/004-interface-design/iconography.md "Acts as a shape"): acting as
// a shape, its label in the middle, at the Shape drop size (aspect-locked, as createShape('icon') makes it). A glyph
// that does not take the mode (a Technology mark) drops as an icon whatever the switch says.
export function iconDropAsShape<E extends Element>(
  el: E,
  intent: { kind: string; iconId?: string; iconMode?: 'shape' },
): E {
  if (intent.kind !== 'icon' || intent.iconMode !== 'shape' || el.type !== 'shape') return el;
  const shaped = withIconMode({ ...el, iconId: intent.iconId }, 'shape');
  if (shaped.iconMode !== 'shape') return el;
  return { ...shaped, width: ICON_SHAPE_DROP_PX, height: ICON_SHAPE_DROP_PX } as E;
}

export function buildDrawnBoxed(
  intent: Extract<
    PendingDraw,
    { type: 'shape' | 'text' | 'sticky' | 'image' | 'table' | 'link-card' | 'video' }
  >,
  startX: number,
  startY: number,
  endX: number,
  endY: number,
  inheritFrom: Element | null,
  activeTab: Tab,
  // Drawn in Draw mode (docs/specs/007-editor/editor-modes.md): a text box hugs its text.
  drawMode = false,
) {
  const isTap = isDrawTap(startX, startY, endX, endY);
  // Event-storming stationery (docs/specs/021-event-storming/event-storming.md): on an ES board every sticky has a
  // FIXED silhouette (the drag gesture sizes nothing) and a hand-placed
  // tilt; a kinded note additionally carries its own footprint everywhere.
  const esBoardSticky = intent.type === 'sticky' && isEventStormingTab(activeTab);
  const base =
    intent.type === 'shape'
      ? iconDropAsShape(
          applyShapeVariant(createShape(intent.kind, startX, startY), intent.variant),
          intent,
        )
      : intent.type === 'text'
        ? createText(startX, startY)
        : intent.type === 'sticky'
          ? createSticky(startX, startY)
          : intent.type === 'table'
            ? createTable(startX, startY)
            : intent.type === 'link-card'
              ? createLinkCard(startX, startY)
              : intent.type === 'video'
                ? // The Media tab has a tile per service (docs/specs/009-elements/embed-providers.md), so the
                  // choice arrives on the intent and lands on the element
                  // here rather than leaving a bare embed to re-point.
                  createVideo(startX, startY, intent.provider)
                : createImage(startX, startY);
  // A UML or ER tile's variant (notation-variants.ts, Work Tracker 1965) is drawn at the size the notation draws it (a
  // 28px dot, a 160 x 72 use case), never the selection's, and an ellipse stays one.
  const notationSized =
    intent.type === 'shape' && !!intent.variant && Object.hasOwn(NOTATION_VARIANTS, intent.variant);
  const tapSize = notationSized
    ? { width: base.width, height: base.height }
    : inheritedSizeFor(base, inheritFrom);
  // A fixed-size kind (docs/specs/009-elements/mode-button.md) ignores the drag entirely: dragging one out
  // still places it, at the one size it is meant to be.
  const fixedSize = (base.type === 'shape' && isFixedSizeShape(base.shape)) || esBoardSticky;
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
  // A fixed-size workshop note is STAMPED (docs/specs/021-event-storming/event-storming.md Phase 4): centred on the
  // release point at its own final size, whatever the gesture did.
  const stamp = stampSizeFor(intent, activeTab);
  const x = stamp ? endX - stamp.width / 2 : isTap ? startX - width / 2 : dragBox.x;
  const y = stamp ? endY - stamp.height / 2 : isTap ? startY - height / 2 : dragBox.y;
  const colours = deriveNewBoxedColours(base, {
    backgroundColor: activeTab.backgroundColor,
    patternColor: activeTab.patternColor,
    theme: activeTab.theme,
  });
  // Seed the tab's default text size onto the new element (docs/specs/004-interface-design/fonts.md).
  const textSize = activeTab.defaultTextSize ? { textSize: activeTab.defaultTextSize } : {};
  // A text box placed in Draw mode hugs its text (docs/specs/023-draw-mode/draw-mode.md "Text
  // boxes"): it lands empty, one line tall, caret-sized at a click or at the dragged width.
  const hugged =
    base.type === 'text' && drawMode
      ? placedTextBox({ ...base, ...textSize }, isTap, { x: startX, y: startY }, dragBox)
      : {};
  const placed = {
    ...base,
    ...colours,
    x,
    y,
    width,
    height,
    ...textSize,
    ...hugged,
    // Icon draw intent: carry the chosen glyph id + seed label onto the
    // freshly-drawn 'icon' shape (so palette icons / tech icons draw to
    // size like any shape, see draw-mode.ts).
    ...(intent.type === 'shape' && intent.iconId
      ? {
          iconId: intent.iconId,
          ...(intent.label ? { label: intent.label } : {}),
          // The four animated glyphs arrive already moving (docs/specs/008-canvas/canvas-and-palette.md); dropped as
          // a Shape they do not (docs/specs/004-interface-design/iconography.md "Acts as a shape").
          ...(defaultIconAnimation(intent.iconId) &&
          !('iconMode' in intent && intent.iconMode === 'shape')
            ? { iconAnimation: defaultIconAnimation(intent.iconId) }
            : {}),
        }
      : {}),
    // Event-storming sticky (docs/specs/021-event-storming/event-storming.md): the tile's semantic colour lands as
    // the element fill. Stickies are exempt from theme recolouring, so the
    // notation survives every theme without themeLockFill.
    ...(intent.type === 'sticky' && intent.fill ? { fillColor: intent.fill } : {}),
    // Board-wide treatment first (fixed square + tilt), then a kinded
    // note's own silhouette on top: the kind IS the notation (wide policy,
    // small actor), on any board — while the fixed-size + tilt applies
    // only ON an ES board.
    ...(esBoardSticky ? eventStormingBoardStickyExtras() : {}),
    ...(intent.type === 'sticky' && intent.esKind
      ? {
          // The notation kind is DOMAIN DATA, not a colour coincidence
          // (docs/specs/021-event-storming/event-storming.md): it names the selection and is what any later
          // notation-aware feature reads.
          esKind: intent.esKind,
          ...eventStormingNoteSize(intent.esKind),
        }
      : {}),
    // Stage routing (docs/specs/021-event-storming/event-storming.md): on an event-storming board the note files
    // onto its workshop stage's layer — a Command dropped while browsing Big
    // picture still lands under Process. Only when the target layer exists,
    // is visible AND unlocked: stamping onto a hidden layer creates an
    // element the user can't see, a locked one an element they can't touch —
    // in both cases the note falls through to the ordinary active-layer
    // stamping at the commit choke point instead.
    ...(intent.type === 'sticky' && intent.esKind ? esBoardLayerStamp(activeTab) : {}),
    // Technology marks render at a fixed size (docs/specs/010-palette/technology-icons.md), so warping the
    // box can't warp the mark — the aspect lock createShape('icon') bakes
    // in would only fight resizing the caption room, so drop it.
    ...(intent.type === 'shape' && intent.iconId && isTechIconId(intent.iconId)
      ? { aspectLocked: false }
      : {}),
    // The palette offers a tile per session tool and per reaction (docs/specs/012-collaboration/session-button.md,
    // docs/specs/009-elements/reaction-pad.md), so the choice arrives with the intent and is applied here
    // rather than left on the factory default for the user to go and change.
    ...(intent.type === 'shape' && intent.kind === 'session-button' && intent.session
      ? {
          session: { ...defaultSessionConfig(intent.session) },
          // A TIMER renders as the pill from the top chrome (docs/specs/012-collaboration/session-button.md), which
          // is wide and short; the session button's square-ish default box
          // clipped the kicker off one end and the remove control off the
          // other. Only on a TAP — a deliberate drag is the user saying what
          // size they want.
          ...(intent.session === 'timer' && isTap ? { width: 224, height: 64 } : {}),
          // A POLL carries the question on its face, and the default box is
          // sized for "Start vote" — anything of a realistic length was
          // clipped before it finished. Wider and a little taller so a
          // sentence fits on two lines.
          ...(intent.session === 'poll' && isTap ? { width: 240, height: 116 } : {}),
        }
      : {}),
    ...(intent.type === 'shape' && intent.kind === 'estimate' && intent.estimateScale
      ? { estimateScale: intent.estimateScale }
      : {}),
    ...(intent.type === 'shape' && intent.kind === 'mode-button' && intent.mode
      ? { mode: intent.mode }
      : {}),
    ...(intent.type === 'shape' && intent.kind === 'reaction-pad' && intent.reaction
      ? { reaction: intent.reaction, label: REACTION_PAD_LABEL[intent.reaction] }
      : {}),
    // Sticker draw intent (docs/specs/010-palette/stickers.md): carry the chosen art. Lands SQUARE to
    // the canvas — an automatic tilt was tried and dropped, see the spec.
    // Rotation is still available by hand, from the element's Rotation menu.
    ...(intent.type === 'shape' && intent.kind === 'sticker' && intent.stickerId
      ? { stickerId: intent.stickerId }
      : {}),
  } as typeof base;
  // A variant drawn in a preset look (the UML dot and bar in Solid, notation-variants.ts) takes the tab's colours for
  // it, as an imported state machine's do.
  return placed.type === 'shape' && placed.colorPreset
    ? rederiveColorPresetForTheme(placed, getTheme(activeTab.theme))
    : placed;
}

// The ONE way a workshop note is minted (docs/specs/021-event-storming/event-storming.md), for every entry point that
// is not a draw gesture: the anchor-add affordance, and a photo import. It
// goes through `buildDrawnBoxed` rather than beside it, so fill, silhouette,
// tilt, fixed size, auto-fit, caps and layer routing can never drift between
// how a note arrives — which is the rule the palette tap and the palette drag
// already share, and the one this board has paid for before.
//
// Takes the note's CENTRE, because that is what the tap path takes.
export function buildEventStormingNote(
  kind: EventStormingNoteKind,
  centreX: number,
  centreY: number,
  activeTab: Tab,
): StickyElement {
  return buildDrawnBoxed(
    { type: 'sticky', fill: eventStormingNote(kind).fill, esKind: kind },
    centreX,
    centreY,
    centreX,
    centreY,
    null,
    activeTab,
  ) as StickyElement;
}

// The CSS border the canvas draws on a boxed element, and which shapes take that path at all
// (docs/specs/020-import-export/export-fidelity.md "A label wraps in the room the canvas gives it").
// One definition both sides read: the canvas wrapper (element-variant.ts) draws a border this wide,
// and an export takes it out of the label's room, since a CSS border sits inside the box and the
// label's padding sits inside the border.
import { BORDER_STROKE_PX, type BorderStyle } from '@liveworkspace/model-core/border-style';
import { SELF_PAINTING_SHAPES } from '@liveworkspace/element-model/self-painting';
import {
  finishBorderStroke,
  finishDrawsBodyByHand,
  type Finish,
} from '@liveworkspace/element-model/finish';
import { isWebComponentShape } from '@liveworkspace/element-model/web-components';
import type { BoxedElement, ShapeKind } from './index';
import { SHAPE_KINDS } from './validate';
import { isCollabPanelShape } from './collab-shapes';
import { isRetiredElement, isRetiredShapeKind } from './retired-elements';

// The kinds drawn as a CSS box (a border and a background on the wrapper); every other known kind draws
// itself through an inner SVG overlay.
const CSS_BOX_SHAPES: ReadonlySet<string> = new Set([
  'square',
  'circle',
  'stadium',
  'browser',
  'page',
  'mode-button',
  'focus-button',
  'session-button',
  'reveal',
  'picker',
  'reaction-pad',
  'comment-pin',
  'action-card',
  'mind-node',
  'lane',
  'boundary',
  'pointer-note',
  'diagram-key',
  'stack',
  'sequence',
  'entity',
]);

// Shapes that draw themselves via an inner SVG overlay rather than the wrapper's border / background.
// Allow-by-default: a new CSS-drawn kind left off CSS_BOX_SHAPES renders as a transparent nothing. An
// unknown kind (a stray "rectangle" from an external source) takes the plain box path, so it shows as a
// square box rather than an invisible node.
export function isSvgRenderedShape(kind: ShapeKind): boolean {
  if (!SHAPE_KINDS.has(kind)) return false;
  return (
    !CSS_BOX_SHAPES.has(kind) &&
    // The collaboration cards are filled rounded cards with their face drawn on top.
    !isCollabPanelShape(kind) &&
    // A web component is a bordered card (a callout) or paints its own surface.
    !isWebComponentShape(kind) &&
    // A retired piece is its own placeholder card.
    !isRetiredShapeKind(kind)
  );
}

// The three styles a CSS `border-style` draws exactly; the composite patterns are stroked by an SVG
// overlay instead, so the wrapper draws no border for them (workbench border-css.ts, the canvas side).
const CSS_NATIVE_STYLES: ReadonlySet<BorderStyle> = new Set(['solid', 'dashed', 'dotted']);

// The width of the CSS border the canvas draws inside this element's box, in canvas pixels, ignoring a
// peer's selection highlight: a CSS-drawn shape's stroke preset when its line is solid, dashed or dotted;
// 1px on a sticky given a border colour; nothing where an SVG or the hand-drawn overlay draws the outline.
export function canvasBorderPx(el: BoxedElement, finish: Finish): number {
  if (finishDrawsBodyByHand(finish, el.type)) return 0;
  if (el.type === 'sticky') return el.strokeColor ? 1 : 0;
  if (el.type !== 'shape') return 0;
  if (isSvgRenderedShape(el.shape)) return 0;
  if (SELF_PAINTING_SHAPES.has(el.shape) || isRetiredElement(el)) return 0;
  if (!CSS_NATIVE_STYLES.has(el.strokeStyle ?? 'solid')) return 0;
  return BORDER_STROKE_PX[finishBorderStroke(el.strokeWidth, finish)];
}

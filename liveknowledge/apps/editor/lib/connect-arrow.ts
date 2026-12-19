import {
  bestAnchorTowards,
  isBoxed,
  layerSnapTargets,
  type ArrowElement,
  type ArrowEnds,
  type BoxedElement,
  type Element,
  type LaidOutPage,
  type Layer,
  type ThemeDefinition,
} from '@liveknowledge/document';
import { drawnArrowEnd, pageJoins } from '@liveworkspace/workbench/lib/drawn-arrow-ends';
import type { PendingDraw } from '@/lib/draw-mode';
import { isDrawTap } from '@/lib/draw-commit';

// Click-to-connect (docs/specs/008-canvas/canvas-and-palette.md "Adding an arrow"): with a shape selected, the
// Arrow tool's next tap on another shape joins the two. The pure parts, shared by the tap the draw gesture
// commits (useShapeDrawing) and the element press it falls back to (useArrowConnect.connectArrowTo).

const centreOf = (el: BoxedElement) => ({ x: el.x + el.width / 2, y: el.y + el.height / 2 });

// The shape a connect tap lands on: first what a drawn end released at the tap would pin to (its anchors, then
// its body), so a tap and a drag agree on what "on a shape" means; else, as a click always could, the topmost
// element whose box holds the tap (a frame, a picture). Never the source, nor (with pages) a shape on another
// page than the source (docs/specs/007-editor/pages-mode.md "Arrows stay on one page"). Null for a tap on
// empty canvas.
export function connectTapTarget(
  point: { x: number; y: number },
  source: BoxedElement,
  elements: Element[],
  pages?: readonly LaidOutPage[] | null,
): BoxedElement | null {
  const sourceEnd = { kind: 'pinned' as const, elementId: source.id, anchor: 'n' as const };
  const pageJoin = pageJoins(pages, elements);
  const joins = (id: string) => !pageJoin || pageJoin(sourceEnd, id);
  const end = drawnArrowEnd(point, elements, centreOf(source), source.id, true, joins);
  if (end.kind === 'pinned') {
    const pinned = elements.find((e) => e.id === end.elementId);
    if (pinned && isBoxed(pinned)) return pinned;
  }
  for (let i = elements.length - 1; i >= 0; i--) {
    const el = elements[i]!;
    if (!isBoxed(el) || el.id === source.id || !joins(el.id)) continue;
    const inside =
      point.x >= el.x &&
      point.x <= el.x + el.width &&
      point.y >= el.y &&
      point.y <= el.y + el.height;
    if (inside) return el;
  }
  return null;
}

// The pinned connector between two shapes, anchored on the sides facing each other
// (bestAnchorTowards; docs/specs/008-canvas/arrow-anchors.md), in the source's stroke, else the theme's.
export function buildConnectArrow(
  from: BoxedElement,
  to: BoxedElement,
  theme: ThemeDefinition,
  look: { ends: ArrowEnds },
): ArrowElement {
  const stroke = from.strokeColor ?? theme.elementStroke ?? undefined;
  return {
    id: crypto.randomUUID(),
    type: 'arrow',
    from: { kind: 'pinned', elementId: from.id, anchor: bestAnchorTowards(from, centreOf(to)) },
    to: { kind: 'pinned', elementId: to.id, anchor: bestAnchorTowards(to, centreOf(from)) },
    ...(stroke ? { strokeColor: stroke } : {}),
    ...(look.ends === 'to' ? {} : { arrowEnds: look.ends }),
  };
}

// What an armed click-to-connect's gesture lands when it was a tap: the connector to the shape tapped, or null
// when the tap joins nothing (empty canvas, the source itself), which puts the tool down as clicking away
// always has. Undefined when the gesture travelled, or no source is armed (or it is gone): it is a drawn arrow
// then, connected to what its ends are drawn onto.
export function connectTapArrow(
  intent: Extract<PendingDraw, { type: 'arrow' }>,
  start: { x: number; y: number },
  end: { x: number; y: number },
  board: {
    elements: Element[];
    layers?: Layer[];
    theme: ThemeDefinition;
    pages?: readonly LaidOutPage[] | null;
  },
): ArrowElement | null | undefined {
  if (!intent.connectFrom || !isDrawTap(start.x, start.y, end.x, end.y)) return undefined;
  const source = board.elements.find((e) => e.id === intent.connectFrom);
  if (!source || !isBoxed(source)) return undefined;
  // A tap joins only what can be seen: never a shape on a hidden layer.
  const targets = layerSnapTargets(board.elements, board.layers);
  const target = connectTapTarget(end, source, targets, board.pages);
  if (!target) return null;
  return buildConnectArrow(source, target, board.theme, { ends: intent.ends ?? 'to' });
}

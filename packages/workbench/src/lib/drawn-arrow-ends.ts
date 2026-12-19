// Where the two ends of an arrow drawn with the palette's Arrow or Line tool land (livediagram
// docs/specs/008-canvas/canvas-and-palette.md "Adding an arrow"), shared by every editor that has the
// tool. The draw's commit and its live preview both resolve the ends here, so what the drag shows is
// what the release keeps, and the drop zones (arrow-drop-zone) read the same answer.
//
// Each end, in order: a shape's anchor within snap distance pins it; else a nearby arrow's line takes
// it (arrow-to-arrow.md); else released over a shape's body it pins to the anchor facing the other end
// ("Dropped on a shape", bodyDropAnchor); else it stays free exactly where it was drawn. A whiteboard's
// line is ink and never pins to a shape (`pinToShapes: false`), only onto another arrow.

import { snapToAnchor } from '@liveworkspace/element-model/geometry-snapping';
import { snapToArrowPoint } from '@liveworkspace/element-model/arrow-snapping';
import { bodyDropAnchor } from '@liveworkspace/element-model/arrow-body-drop';
import { endpointPosition } from '@liveworkspace/element-model/geometry';
import { crossesPages, pageIdAt, pageIdOf } from '@liveworkspace/element-model/page-of';
import type { Element, Endpoint } from '@liveworkspace/element-model/element';
import { ARROW_SNAP_THRESHOLD_PX, SNAP_THRESHOLD } from './canvas-snap';

type Point = { x: number; y: number };

export type DrawnArrowEndOptions = {
  // Pin an end to the shape it is drawn onto (a diagram's connector); false for a whiteboard's ink line.
  pinToShapes: boolean;
  // Whether the drawn-to end may join this element or arrow, given where the drawn-from end landed. Pages
  // (livedesign, livedocuments, liveknowledge docs/specs/007-editor/pages-mode.md "Arrows stay on one
  // page") pass one that refuses another page; absent, every element joins.
  joins?: (from: Endpoint, id: string) => boolean;
};

// One drawn end. `towards` is where the other end is (the anchor a body drop faces); `skipId` the shape
// the other end is pinned to, so an arrow drawn out of a shape never pins back onto it while it leaves.
export function drawnArrowEnd(
  point: Point,
  elements: Element[],
  towards: Point,
  skipId: string | null,
  pinToShapes: boolean,
  joins: (id: string) => boolean = () => true,
): Endpoint {
  if (pinToShapes) {
    const near = snapToAnchor(
      point,
      skipId ? elements.filter((e) => e.id !== skipId) : elements,
      SNAP_THRESHOLD,
    );
    if (near && joins(near.elementId)) {
      return { kind: 'pinned', elementId: near.elementId, anchor: near.anchor };
    }
  }
  const hit = snapToArrowPoint(point, elements, ARROW_SNAP_THRESHOLD_PX, '');
  if (hit && joins(hit.arrowId)) return { kind: 'on-arrow', arrowId: hit.arrowId, t: hit.t };
  const body = pinToShapes ? bodyDropAnchor(point, elements, towards, skipId) : null;
  if (body && joins(body.elementId)) {
    return { kind: 'pinned', elementId: body.elementId, anchor: body.anchor };
  }
  return { kind: 'free', x: point.x, y: point.y };
}

// Both ends of a drawn arrow: the start first (facing the end), then the end (facing where the start
// landed, never back onto the start's shape). A press on a shape that drags to another connects both.
export function drawnArrowEnds(
  start: Point,
  end: Point,
  elements: Element[],
  opts: DrawnArrowEndOptions,
): { from: Endpoint; to: Endpoint } {
  const from = drawnArrowEnd(start, elements, end, null, opts.pinToShapes);
  const { joins } = opts;
  const to = drawnArrowEnd(
    end,
    elements,
    from.kind === 'free' ? start : endpointPosition(from, elements),
    from.kind === 'pinned' ? from.elementId : null,
    opts.pinToShapes,
    joins ? (id) => joins(from, id) : undefined,
  );
  return { from, to };
}

// Pages (docs/specs/007-editor/pages-mode.md "Arrows stay on one page" in livedesign, livedocuments and
// liveknowledge): the drawn-to end joins nothing on another page than the one the drawn-from end landed on.
// Undefined (everything joins) without two pages. A candidate's page is read only when one is hit.
export function pageJoins(
  pages:
    | readonly { id: string; rect: { x: number; y: number; width: number; height: number } }[]
    | null
    | undefined,
  elements: Element[],
): DrawnArrowEndOptions['joins'] {
  if (!pages || pages.length < 2) return undefined;
  return (from, id) => {
    const home = pageIdAt(endpointPosition(from, elements), pages);
    const el = elements.find((e) => e.id === id);
    return !el || !crossesPages(home, pageIdOf(el, elements, pages));
  };
}

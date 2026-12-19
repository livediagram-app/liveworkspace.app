// The drop zones shown while an arrow is drawn with the palette's Arrow or Line tool (livediagram
// docs/specs/008-canvas/canvas-and-palette.md "Drop zones while drawing"): the connection points of
// every shape near the moving end, the one it will attach to filled, and the shape it will attach to
// outlined. Read off the arrow the release would land (drawn-arrow-ends), so the zones never promise
// an attachment the release does not keep. Pure: the guide overlay draws it.

import { isBoxed, type Element, type Endpoint } from '@liveworkspace/element-model/element';
import { computeSnapTargets } from './drag-geometry';
import type { SnapTarget } from './canvas-snap';

// A shape outlined as the place an arrow end attaches, in canvas coordinates, turned as the shape is.
export type ArrowDropHighlight = {
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
};

export type ArrowDropZone = { targets: SnapTarget[]; highlight: ArrowDropHighlight | null };

const NO_ZONE: ArrowDropZone = { targets: [], highlight: null };

// The outline for one shape by id, or null when it is not a box on the board. Also marks click-to-connect's
// armed source, the shape an arrow drawn now leaves from.
export function shapeHighlight(
  id: string | null,
  elements: readonly Element[],
): ArrowDropHighlight | null {
  if (id === null) return null;
  const el = elements.find((e) => e.id === id);
  if (!el || !isBoxed(el)) return null;
  return { x: el.x, y: el.y, width: el.width, height: el.height, rotation: el.rotation ?? 0 };
}

// The outline for the shape an end is pinned to, or null when it is free or on an arrow.
export function attachHighlight(
  end: Endpoint | null,
  elements: readonly Element[],
): ArrowDropHighlight | null {
  return end?.kind === 'pinned' ? shapeHighlight(end.elementId, elements) : null;
}

// The zones for the end being drawn: `cursor` is where it is now, `to` where the release would put it,
// `fromId` the shape the arrow leaves (its points are not offered back while the end leaves it). One pass over the elements with a bounds pre-reject (computeSnapTargets), the same per-move cost as an
// endpoint drag's markers.
export function arrowDropZone(
  cursor: { x: number; y: number },
  to: Endpoint | null,
  elements: Element[],
  fromId: string | null = null,
): ArrowDropZone {
  if (!to) return NO_ZONE;
  const pinned = to.kind === 'pinned' ? to : null;
  const targets = computeSnapTargets(
    cursor,
    fromId ? elements.filter((e) => e.id !== fromId) : elements,
    pinned?.elementId ?? null,
    pinned?.anchor ?? null,
  );
  const highlight = attachHighlight(to, elements);
  return targets.length === 0 && !highlight ? NO_ZONE : { targets, highlight };
}

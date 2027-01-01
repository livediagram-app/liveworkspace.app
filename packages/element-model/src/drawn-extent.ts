// The box around some elements as they are drawn: a turned element by its drawn corners, an arrow by the line it
// draws (its far ends and its bows), a pointer note by its tip too. What a drawing of the writing is made big enough
// for, so nothing in it is cut off at the edge.
import { isBoxed, type Element } from './element';
import { arrowRoutePoints } from './arrow-label-route';
import { isPointerNote, pointerTipOf } from './pointer-note';
import { drawnBounds } from './rotation';
import {
  boundsOfPoints,
  type Point,
  type Rect,
} from '@liveworkspace/model-core/geometry-primitives';

/** The box around `els` as drawn, their arrows' ends found among `all`; null for none. */
export function drawnExtent(els: readonly Element[], all: readonly Element[]): Rect | null {
  const points: Point[] = [];
  const every = all as Element[];
  for (const el of els) {
    if (!isBoxed(el)) {
      points.push(...arrowRoutePoints(el, every));
      continue;
    }
    const box = drawnBounds(el);
    points.push({ x: box.x, y: box.y }, { x: box.x + box.width, y: box.y + box.height });
    if (isPointerNote(el)) {
      const tip = pointerTipOf(el);
      points.push({ x: el.x + tip.x, y: el.y + tip.y });
    }
  }
  return boundsOfPoints(points);
}

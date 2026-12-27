// The blocks an infographic page's Tidy Up moves (docs/specs/007-editor/pages-mode.md "Tidy";
// lib/page-tidy.ts): the page's elements as a forest, each element carrying what it wholly holds,
// and the rect arithmetic the steps share.
import { drawnBounds, rotationOf } from '@liveworkspace/element-model/rotation';
import { type BoxedElement, type ElementId } from '@livedocuments/document';
import { rectIndex } from './page-tidy-index';

// Below this, two values are the same (float noise from the layouts' own arithmetic).
export const SAME = 0.05;
// An overlap or a containment is counted past half a pixel, so touching is neither.
export const EPS = 0.5;

export type Rect = { x: number; y: number; width: number; height: number };
export type Axis = 'x' | 'y';

export type Block = {
  id: ElementId;
  rect: Rect;
  // A turned block's box as drawn, round its turned corners: what others keep clear of. Its lines stay its
  // own box's, and what holds it either way round is its card, so a turned sticker or label is never left behind.
  drawn?: Rect;
  // Where it started at this level (the guard's way back).
  start: Rect;
  // May move at this level: unlocked, unrotated, nothing locked inside it, not sent back.
  movable: boolean;
  children: Block[];
};

const right = (r: Rect) => r.x + r.width;
const bottom = (r: Rect) => r.y + r.height;
const area = (r: Rect) => r.width * r.height;
export const rectOf = (el: BoxedElement): Rect => ({
  x: el.x,
  y: el.y,
  width: el.width,
  height: el.height,
});
export const contains = (outer: Rect, inner: Rect) =>
  inner.x >= outer.x - EPS &&
  inner.y >= outer.y - EPS &&
  right(inner) <= right(outer) + EPS &&
  bottom(inner) <= bottom(outer) + EPS;
export const overlaps = (a: Rect, b: Rect) =>
  a.x < right(b) - EPS && b.x < right(a) - EPS && a.y < bottom(b) - EPS && b.y < bottom(a) - EPS;
export const sameRect = (a: Rect, b: Rect) =>
  Math.abs(a.x - b.x) < SAME &&
  Math.abs(a.y - b.y) < SAME &&
  Math.abs(a.width - b.width) < SAME &&
  Math.abs(a.height - b.height) < SAME;

// The rect's start, size and the three lines along an axis.
export const lo = (r: Rect, a: Axis) => (a === 'x' ? r.x : r.y);
export const size = (r: Rect, a: Axis) => (a === 'x' ? r.width : r.height);
export const other = (a: Axis): Axis => (a === 'x' ? 'y' : 'x');
export const FEATURES = ['start', 'centre', 'end'] as const;
type Feature = (typeof FEATURES)[number];
export const featureOf = (r: Rect, a: Axis, f: Feature) =>
  lo(r, a) + (f === 'start' ? 0 : f === 'centre' ? size(r, a) / 2 : size(r, a));

// Moves a block and everything inside it.
export function shift(b: Block, dx: number, dy: number) {
  if (dx === 0 && dy === 0) return;
  b.rect = { ...b.rect, x: b.rect.x + dx, y: b.rect.y + dy };
  if (b.drawn) b.drawn = { ...b.drawn, x: b.drawn.x + dx, y: b.drawn.y + dy };
  for (const c of b.children) shift(c, dx, dy);
}
export const shiftAlong = (b: Block, a: Axis, d: number) =>
  a === 'x' ? shift(b, d, 0) : shift(b, 0, d);

const isPinned = (el: BoxedElement, lockedIds: ReadonlySet<ElementId>) =>
  lockedIds.has(el.id) || ((el as { rotation?: number }).rotation ?? 0) % 360 !== 0;

// A shape or sticky whose size may round without distorting it: not a square shape, not
// aspect-locked. Text (it would rewrap), images and the rest keep theirs.
// The forest of blocks: each element's parent is the smallest other (non-text) element wholly
// holding it (a turned one by its own box or as drawn) and strictly larger.
// A holder overlaps what it holds (grown by EPS), so each element looks only at the non-text elements a rect index answers
// near it (lib/page-tidy-index.ts), in index order: the same parent as a scan of them all.
export function blocksOf(els: BoxedElement[], lockedIds: ReadonlySet<ElementId>): Block[] {
  const rects = els.map(rectOf);
  const near = rectIndex(els.map((el, i) => (el.type === 'text' ? null : rects[i]!)));
  // A turned element's box as drawn.
  const drawn = els.map((el) => (rotationOf(el) % 360 === 0 ? undefined : drawnBounds(el)));
  const holds = (j: number, i: number) =>
    contains(rects[j]!, rects[i]!) || (!!drawn[i] && contains(rects[j]!, drawn[i]));
  const parent = els.map((_, i) => {
    let best = -1;
    for (const j of near.query(rects[i]!, EPS)) {
      if (j === i) continue;
      if (area(rects[j]!) <= area(rects[i]!) + SAME || !holds(j, i)) continue;
      if (best < 0 || area(rects[j]!) < area(rects[best]!)) best = j;
    }
    return best;
  });
  const blocks: Block[] = els.map((el, i) => ({
    id: el.id,
    rect: rects[i]!,
    ...(drawn[i] ? { drawn: drawn[i] } : {}),
    start: rects[i]!,
    movable: !isPinned(el, lockedIds),
    children: [],
  }));
  const roots: Block[] = [];
  blocks.forEach((b, i) =>
    parent[i]! >= 0 ? blocks[parent[i]!]!.children.push(b) : roots.push(b),
  );
  // A block carrying anything pinned cannot move as one (its pinned part would go with it).
  const settle = (b: Block): boolean => {
    let pinnedInside = false;
    for (const c of b.children) pinnedInside = settle(c) || pinnedInside;
    if (pinnedInside) b.movable = false;
    return !b.movable || pinnedInside;
  };
  roots.forEach(settle);
  return roots;
}

// Derived containment and the content origin (docs/specs/024-agents/document-views.md "The outline"):
// the one rule views, edit-operation membership reports, the lint and the editor's frame drag read.
import type { Element, ElementId, ShapeElement } from './element';
import type { Point } from '@liveworkspace/model-core/geometry-primitives';
import { iconActsAsShape } from './icon-mode';

export type Box = { x: number; y: number; width: number; height: number };

export function boxCentre(box: Box): Point {
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

// Edges inclusive.
export function boxHoldsPoint(box: Box, point: Point): boolean {
  return (
    point.x >= box.x &&
    point.x <= box.x + box.width &&
    point.y >= box.y &&
    point.y <= box.y + box.height
  );
}

const areaOf = (box: Box) => box.width * box.height;

// The smallest box holding the point; the earlier in `holders` on an equal area.
export function smallestHolder<T extends Box>(point: Point, holders: readonly T[]): T | null {
  let best: T | null = null;
  for (const holder of holders) {
    if (boxHoldsPoint(holder, point) && (best === null || areaOf(holder) < areaOf(best)))
      best = holder;
  }
  return best;
}

type Boxed = Element & Box;

const GEOMETRY_KEYS = ['x', 'y', 'width', 'height'] as const;

/** Whether an element has a finite box (an arrow, or a stored element missing one, has none). */
export function hasGeometry(el: Element): el is Boxed {
  return GEOMETRY_KEYS.every((key) => {
    const value: unknown = Reflect.get(el, key);
    return typeof value === 'number' && Number.isFinite(value);
  });
}

// The containers (docs/specs/009-elements/boundary.md "A container"): a box that holds the elements whose centre is
// inside it and carries them when it moves. One list, read wherever a frame, a lane or a boundary is special.
const CONTAINER_KINDS: ReadonlySet<string> = new Set(['frame', 'lane', 'boundary', 'stack']);

export function isContainerKind(kind: string): boolean {
  return CONTAINER_KINDS.has(kind);
}

// The closed shapes that take Acts As > Container (livediagram/docs/specs/009-elements/container-shapes.md "Which
// shapes"): the basic geometry and the device frames. An Icons glyph in Shape mode takes it too (takesContainerSwitch).
export const CONTAINER_CAPABLE_KINDS: ReadonlySet<string> = new Set([
  'square',
  'circle',
  'stadium',
  'diamond',
  'parallelogram',
  'hexagon',
  'document',
  'cylinder',
  'cloud',
  'triangle',
  'trapezoid',
  'star',
  'speech-bubble',
  'browser',
  'monitor',
  'laptop',
  'phone',
  'tablet',
  'foldable',
  'smartwatch',
]);

type Switchable = {
  type: string;
  shape?: string;
  iconId?: string;
  iconMode?: ShapeElement['iconMode'];
};

/** Whether an element takes the Container switch: a closed shape, or an Icons glyph acting as a shape. A frame, lane,
 *  boundary or stack is a container always and takes no switch. */
export function takesContainerSwitch(el: Switchable): boolean {
  if (el.type !== 'shape' || el.shape === undefined) return false;
  return CONTAINER_CAPABLE_KINDS.has(el.shape) || iconActsAsShape(el);
}

/** Whether a shape holds what sits inside it by its switch (`container: true` on a shape that takes it). */
export function holdsAsContainer(el: Switchable & { container?: boolean }): boolean {
  return el.container === true && takesContainerSwitch(el);
}

/** The element with its Container switch set, or itself when it does not take the switch or is already so. Off
 *  drops the field, so a shape switched on and off again saves as it did before. */
export function withContainer<E extends Switchable & { container?: boolean }>(
  el: E,
  on: boolean,
): E {
  if (!takesContainerSwitch(el) || (el.container === true) === on) return el;
  if (on) return { ...el, container: true };
  const { container: _off, ...rest } = el;
  return rest as E;
}

const isContainerShape = (el: Boxed) => isContainer(el);

// A stack holding an element of its own area: anything but another stack (VW23).
const isHuggingStack = (c: Boxed, el: Boxed): boolean =>
  c.id !== el.id &&
  c.type === 'shape' &&
  c.shape === 'stack' &&
  !(el.type === 'shape' && el.shape === 'stack');

// A mind node (livediagram, liveplanner's mind maps): a shape that names its parent.
function isMindNode(el: Element): el is ShapeElement {
  return el.type === 'shape' && el.shape === 'mind-node';
}

// Each mind node's parent link, with links to anything but a mind node in `elements` dropped and every
// loop broken at its node with the lowest array index.
function mindParents(elements: readonly Element[]): Map<ElementId, ElementId> {
  const index = new Map<ElementId, number>();
  elements.forEach((el, i) => {
    if (isMindNode(el) && !index.has(el.id)) index.set(el.id, i);
  });
  const links = new Map<ElementId, ElementId>();
  for (const el of elements) {
    if (isMindNode(el) && el.mindParentId && index.has(el.mindParentId)) {
      links.set(el.id, el.mindParentId);
    }
  }
  const settled = new Set<ElementId>();
  for (const start of index.keys()) {
    const chain: ElementId[] = [];
    const onChain = new Set<ElementId>();
    let node: ElementId | undefined = start;
    while (node !== undefined && !settled.has(node) && !onChain.has(node)) {
      chain.push(node);
      onChain.add(node);
      node = links.get(node);
    }
    if (node !== undefined && onChain.has(node)) {
      const loop = chain.slice(chain.indexOf(node));
      const lowest = loop.reduce((a, b) => (index.get(a)! <= index.get(b)! ? a : b));
      links.delete(lowest);
    }
    for (const id of chain) settled.add(id);
  }
  return links;
}

// The container of every non-arrow element: its mind map parent, else the smallest frame or lane of
// strictly greater area holding its centre, else null for the root. On a tie of area, the latest such container
// before the element in the elements, else the earliest (`tieHolder`).
export function deriveContainers(elements: readonly Element[]): Map<ElementId, ElementId | null> {
  const parents = mindParents(elements);
  const byArea = containersByArea(elements);
  const result = new Map<ElementId, ElementId | null>();
  const index = new Map<ElementId, number>();
  elements.forEach((el, i) => {
    if (!index.has(el.id)) index.set(el.id, i);
  });
  for (const el of elements) {
    if (el.type === 'arrow') continue;
    const id = el.id;
    const parent = parents.get(id);
    if (parent !== undefined) {
      result.set(id, parent);
      continue;
    }
    if (!hasGeometry(el)) {
      result.set(id, null);
      continue;
    }
    result.set(id, holderAmong(byArea, el, index.get(id)!, index)?.id ?? null);
  }
  return result;
}

/**
 * The container that holds `el` by the containment rule, among `byArea` (the containers, ascending area, as
 * `containersByArea` sorts them): the smallest of strictly greater area holding its centre (a stack also of equal
 * area), a tie settled by `tieHolder`. `at` is `el`'s place in the elements and `index` every container's, so an
 * element that is not on the board yet (a palette drop lands last) or sits somewhere else for now (a drag) asks
 * exactly what `deriveContainers` will answer once it lands. Mind-map parents are the caller's to check first.
 */
export function holderAmong<T extends Boxed>(
  byArea: readonly T[],
  el: Boxed,
  at: number,
  index: ReadonlyMap<ElementId, number>,
): T | null {
  const area = areaOf(el);
  const centre = boxCentre(el);
  // Ascending area: the first holder found is the smallest (a tie is settled by tieHolder). A stack also holds
  // what is exactly its size: with padding 0 it hugs a lone child to that child's own box, and the strict rule
  // released the child (no longer carried, the next child laid out over it). Never another stack, so stacks
  // of one size cannot hold each other.
  const holds = (c: Boxed) =>
    (areaOf(c) > area || (areaOf(c) === area && isHuggingStack(c, el))) && boxHoldsPoint(c, centre);
  const first = byArea.findIndex(holds);
  return first < 0 ? null : tieHolder(byArea, first, holds, index, at);
}

/** The containers among `elements` (a frame, lane, boundary, stack or container shape), smallest first: the list
 *  `holderAmong` reads. */
export function containersByArea<E extends Element>(elements: readonly E[]): (E & Box)[] {
  const list = elements.filter((el) => hasGeometry(el) && isContainer(el)) as (E & Box)[];
  return list.sort((a, b) => areaOf(a) - areaOf(b));
}

// Among the holders of the smallest area (`byArea[first]` and any of the same area after it that also hold), the one
// that owns the element: the latest that comes before it in the elements, else the earliest. Contents are drawn above
// their container and a copy lands after its original, so a duplicate or paste sitting over its original (same size,
// the centres in both) holds its own copies, and the original keeps its own (owner rework, 2026-12-18).
function tieHolder<T extends Boxed>(
  byArea: readonly T[],
  first: number,
  holds: (c: Boxed) => boolean,
  index: ReadonlyMap<ElementId, number>,
  at: number,
): T {
  const smallest = areaOf(byArea[first]!);
  let earliest = byArea[first]!;
  let before: T | null = index.get(earliest.id)! < at ? earliest : null;
  for (let i = first + 1; i < byArea.length && areaOf(byArea[i]!) === smallest; i++) {
    const c = byArea[i]!;
    if (!holds(c)) continue;
    const ci = index.get(c.id)!;
    if (ci < index.get(earliest.id)!) earliest = c;
    if (ci < at && (before === null || ci > index.get(before.id)!)) before = c;
  }
  return before ?? earliest;
}

// The rounded top-left of the boxed content; 0,0 when there is none.
export function contentOrigin(elements: readonly Element[]): Point {
  const boxed = elements.filter((el): el is Boxed => el.type !== 'arrow' && hasGeometry(el));
  if (boxed.length === 0) return { x: 0, y: 0 };
  const minOf = (key: 'x' | 'y') => boxed.reduce((min, el) => Math.min(min, el[key]), Infinity);
  return { x: Math.round(minOf('x')), y: Math.round(minOf('y')) };
}

// A frame, lane, boundary or stack, or a closed shape with its Container switch on: a shape whose box holds members.
export function isContainer(el: Element): boolean {
  return el.type === 'shape' && (isContainerKind(el.shape) || holdsAsContainer(el));
}

// What travels with moved containers (docs/specs/024-agents/blueprints/edit-operations.md "Carry"): `ids`
// itself, every element whose chain of holders reaches a container in `ids` (a nested frame or lane with
// all it holds), and every arrow whose free ends all lie, as points, in such a container. Pinned ends
// follow their elements. `ids` unchanged when none of them is a container.
export function containerContents(
  elements: readonly Element[],
  ids: ReadonlySet<ElementId>,
  // `deriveContainers(elements)`, when the caller already has it.
  known?: ReadonlyMap<ElementId, ElementId | null>,
): ReadonlySet<ElementId> {
  const moved = new Set(
    elements.filter((el) => ids.has(el.id) && isContainer(el)).map((el) => el.id),
  );
  if (moved.size === 0) return ids;
  const holders = known ?? deriveContainers(elements);
  const carried = new Map<ElementId, boolean>();
  // Whether the chain of holders from `id` reaches a moved container. Chains end: each holder is
  // strictly larger, and mind-map loops are broken (deriveContainers).
  const reachesMoved = (id: ElementId): boolean => {
    if (moved.has(id)) return true;
    const known = carried.get(id);
    if (known !== undefined) return known;
    const holder = holders.get(id);
    const reaches = holder ? reachesMoved(holder) : false;
    carried.set(id, reaches);
    return reaches;
  };
  const containers = elements.filter(hasGeometry).filter(isContainerShape);
  const out = new Set(ids);
  for (const el of elements) {
    if (out.has(el.id)) continue;
    if (el.type === 'arrow') {
      const free = [el.from, el.to].flatMap((end) =>
        end.kind === 'free' ? [{ x: end.x, y: end.y }] : [],
      );
      if (
        free.length > 0 &&
        free.every((p) => {
          const holder = smallestHolder(p, containers);
          return holder !== null && reachesMoved(holder.id);
        })
      ) {
        out.add(el.id);
      }
      continue;
    }
    if (reachesMoved(el.id)) out.add(el.id);
  }
  return out;
}

// What copying, cutting, duplicating or deleting `ids` takes (livediagram/docs/specs/009-elements/container-shapes.md
// "What a container shape does"): `ids` itself and, for every container among them (a frame, lane, boundary, stack or
// container shape alike), what it holds by `containerContents`, nested containers with theirs, each element once.
// `ids` unchanged when none of them is a container. `stays` names what a delete leaves (a locked element, or one on
// a locked layer): a container that stays keeps what it holds.
export function withHeldContents<E extends Element>(
  elements: readonly E[],
  ids: ReadonlySet<ElementId>,
  stays?: (el: E) => boolean,
): ReadonlySet<ElementId> {
  const roots = new Set<ElementId>();
  for (const el of elements)
    if (ids.has(el.id) && isContainer(el) && !stays?.(el)) roots.add(el.id);
  if (roots.size === 0) return ids;
  return new Set([...ids, ...containerContents(elements, roots)]);
}

/** A batch of new elements (a duplicate's or a paste's copies) with its containers first, the rest in their order. A
 *  copy lands after its original, so with its container before its contents each copied element is held by its own
 *  copied container, never by the original it sits over (`tieHolder`). The same array when it holds no container. */
export function containersFirst<E extends Element>(batch: E[]): E[] {
  if (!batch.some(isContainer)) return batch;
  return [...batch.filter(isContainer), ...batch.filter((el) => !isContainer(el))];
}

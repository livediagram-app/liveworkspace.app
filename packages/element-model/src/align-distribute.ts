// Align and Distribute (livedesign docs/specs/008-canvas/align-and-distribute.md): the moves that line a selection up on
// one edge or centre line of a box, or spread it so the gaps between the members' edges are equal. Pure: the editor
// commits the result as one step, so undo, history and sync see a single change.
//
// A member is a UNIT: what moves as one. A frame or lane carries what it holds and a host its badges, step numbers
// and pointer notes, exactly as a drag or a nudge carries them; a member that rides on another selected member is
// not a unit of its own. A held unit (locked, on a locked layer or page, laid out by a stack, or a chip riding a host
// that is not selected) never moves.

import type { Rect } from '@liveworkspace/model-core/geometry-primitives';
import { containerContents, deriveContainers } from './containment';
import { isBoxed, type Element, type ElementId } from './element';
import { elementBounds } from './geometry';
import { drawnBounds } from './rotation';
import { isChip } from './chip';
import { isPointerNote } from './pointer-note';

export type AlignEdge = 'left' | 'centre' | 'right' | 'top' | 'middle' | 'bottom';
export type DistributeAxis = 'horizontal' | 'vertical';

export const ALIGN_EDGES: readonly AlignEdge[] = [
  'left',
  'centre',
  'right',
  'top',
  'middle',
  'bottom',
];
export const DISTRIBUTE_AXES: readonly DistributeAxis[] = ['horizontal', 'vertical'];

export type AlignUnit = { id: ElementId; box: Rect; held: boolean };
export type AlignMove = { dx: number; dy: number };

// The host a chip or pointer note rides on, when it names one.
function hostOf(el: Element): ElementId | null {
  const host = (el as { attachedTo?: unknown }).attachedTo;
  return typeof host === 'string' ? host : null;
}

/**
 * The selection's units in board order: each selected element that moves on its own, with its drawn box (a turned
 * element's box is the one round its turned corners, as the canvas draws it) and whether it is held. Left out: a
 * member a selected container holds (it moves with it), a chip riding a selected host, and an arrow with a pinned
 * or attached end (it follows what it is pinned to). Linear in the board.
 */
export function alignUnits(
  elements: readonly Element[],
  selectedIds: ReadonlySet<ElementId>,
  held: ReadonlySet<ElementId>,
): AlignUnit[] {
  const picked = elements.filter((el) => selectedIds.has(el.id));
  if (picked.length === 0) return [];
  const holders = deriveContainers(elements);
  // Whether a selected element holds `id`, at any depth. Chains end: each holder is strictly larger.
  const insideSelected = (id: ElementId): boolean => {
    let at = holders.get(id) ?? null;
    for (let guard = 0; at && guard < 64; guard++) {
      if (selectedIds.has(at)) return true;
      at = holders.get(at) ?? null;
    }
    return false;
  };
  const list = elements as Element[];
  const ids = new Set(elements.map((el) => el.id));
  const out: AlignUnit[] = [];
  for (const el of picked) {
    const host = hostOf(el);
    if (host !== null && selectedIds.has(host)) continue;
    if (insideSelected(el.id)) continue;
    if (el.type === 'arrow') {
      if (el.from.kind !== 'free' || el.to.kind !== 'free') continue;
      out.push({ id: el.id, box: elementBounds(el, list), held: held.has(el.id) });
      continue;
    }
    if (!isBoxed(el)) continue;
    // A chip or pointer note on a host left out of the selection keeps to its host.
    const riding = host !== null && ids.has(host);
    out.push({ id: el.id, box: drawnBounds(el), held: held.has(el.id) || riding });
  }
  return out;
}

/** The box round every unit, held ones included. Null with none. */
export function unitsBox(units: readonly AlignUnit[]): Rect | null {
  if (units.length === 0) return null;
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const { box } of units) {
    x0 = Math.min(x0, box.x);
    y0 = Math.min(y0, box.y);
    x1 = Math.max(x1, box.x + box.width);
    y1 = Math.max(y1, box.y + box.height);
  }
  return { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
}

function edgeMove(box: Rect, target: Rect, edge: AlignEdge): AlignMove {
  switch (edge) {
    case 'left':
      return { dx: target.x - box.x, dy: 0 };
    case 'centre':
      return { dx: target.x + target.width / 2 - (box.x + box.width / 2), dy: 0 };
    case 'right':
      return { dx: target.x + target.width - (box.x + box.width), dy: 0 };
    case 'top':
      return { dx: 0, dy: target.y - box.y };
    case 'middle':
      return { dx: 0, dy: target.y + target.height / 2 - (box.y + box.height / 2) };
    case 'bottom':
      return { dx: 0, dy: target.y + target.height - (box.y + box.height) };
  }
}

// Moves under a hundredth of a pixel are float noise, not a move.
const still = (m: AlignMove) => Math.abs(m.dx) < 0.01 && Math.abs(m.dy) < 0.01;

/**
 * Align: each unit that may move, moved so its `edge` lies on the target's. The target is `target` when given (one
 * element aligning to its page), else the box round every unit, held ones included, so a locked member stays put and
 * the rest line up on the selection as drawn. Needs two units without a target. Units already in place are left out.
 */
export function alignMoves(
  units: readonly AlignUnit[],
  edge: AlignEdge,
  target?: Rect | null,
): Map<ElementId, AlignMove> {
  const out = new Map<ElementId, AlignMove>();
  const box = target ?? (units.length >= 2 ? unitsBox(units) : null);
  if (!box) return out;
  for (const unit of units) {
    if (unit.held) continue;
    const move = edgeMove(unit.box, box, edge);
    if (!still(move)) out.set(unit.id, move);
  }
  return out;
}

/**
 * Distribute: the units that may move, ordered by their centres along the axis, spread so every gap between one's
 * far edge and the next one's near edge is the same. The first and last stay where they are. A held unit takes no
 * part (it is neither moved nor spaced round). Needs three units that may move. Overlapping units get an even,
 * negative gap, as in other design tools.
 */
export function distributeMoves(
  units: readonly AlignUnit[],
  axis: DistributeAxis,
): Map<ElementId, AlignMove> {
  const out = new Map<ElementId, AlignMove>();
  const free = units.filter((u) => !u.held);
  if (free.length < 3) return out;
  const horizontal = axis === 'horizontal';
  const start = (b: Rect) => (horizontal ? b.x : b.y);
  const size = (b: Rect) => (horizontal ? b.width : b.height);
  const sorted = [...free].sort(
    (a, b) => start(a.box) + size(a.box) / 2 - (start(b.box) + size(b.box) / 2),
  );
  const first = sorted[0]!;
  const last = sorted[sorted.length - 1]!;
  const span = start(last.box) + size(last.box) - start(first.box);
  const filled = sorted.reduce((sum, u) => sum + size(u.box), 0);
  const gap = (span - filled) / (sorted.length - 1);
  let at = start(first.box) + size(first.box) + gap;
  for (const unit of sorted.slice(1, -1)) {
    const d = at - start(unit.box);
    const move = horizontal ? { dx: d, dy: 0 } : { dx: 0, dy: d };
    if (!still(move)) out.set(unit.id, move);
    at += size(unit.box) + gap;
  }
  return out;
}

// What one moved unit carries: itself, what it holds when it is a container (at any depth), and the chips and pointer
// notes riding on any of those, as a drag carries them. Built once a call, so each unit costs what it carries.
function carrier(elements: readonly Element[]): (id: ElementId) => Set<ElementId> {
  const known = deriveContainers(elements);
  const riders = new Map<ElementId, ElementId[]>();
  for (const el of elements) {
    const host = hostOf(el);
    if (host === null || !(isChip(el) || isPointerNote(el))) continue;
    const list = riders.get(host);
    if (list) list.push(el.id);
    else riders.set(host, [el.id]);
  }
  return (id) => {
    const out = new Set(containerContents(elements, new Set([id]), known));
    for (const c of [...out]) for (const r of riders.get(c) ?? []) out.add(r);
    return out;
  };
}

/** Each element `applyAlignMoves` shifts, with its move: the moved units and all they carry, held ones left out. */
export function alignCarriedMoves(
  elements: readonly Element[],
  moves: ReadonlyMap<ElementId, AlignMove>,
  held: ReadonlySet<ElementId>,
): Map<ElementId, AlignMove> {
  const by = new Map<ElementId, AlignMove>();
  if (moves.size === 0) return by;
  const carry = carrier(elements);
  for (const [id, move] of moves) {
    for (const c of carry(id)) if (!held.has(c) && !by.has(c)) by.set(c, move);
  }
  return by;
}

/**
 * The board with each moved unit shifted, carrying what it carries (`alignCarriedMoves`); a held element is never
 * carried. A boxed element moves its box, an arrow its free ends. Returns `elements` itself when nothing moves.
 */
export function applyAlignMoves<E extends Element>(
  elements: E[],
  moves: ReadonlyMap<ElementId, AlignMove>,
  held: ReadonlySet<ElementId>,
): E[] {
  const by = alignCarriedMoves(elements, moves, held);
  if (by.size === 0) return elements;
  return elements.map((el) => {
    const move = by.get(el.id);
    if (!move) return el;
    const { dx, dy } = move;
    if (el.type === 'arrow') {
      const from =
        el.from.kind === 'free' ? { ...el.from, x: el.from.x + dx, y: el.from.y + dy } : el.from;
      const to = el.to.kind === 'free' ? { ...el.to, x: el.to.x + dx, y: el.to.y + dy } : el.to;
      return { ...el, from, to };
    }
    if (isBoxed(el)) return { ...el, x: el.x + dx, y: el.y + dy };
    return el;
  });
}

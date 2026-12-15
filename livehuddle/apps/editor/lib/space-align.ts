// Align and Distribute on a Space (docs/specs/008-canvas/canvas-and-palette.md "Align and Distribute"; the actions
// every editor shares are liveworkspace/docs/specs/011-workbench/align-and-distribute.md): the board after an action.
// The box and the align and distribute moves are the shared ones, over plain units. What is livehuddle's: which pieces
// are members, what a moved Room carries (its Doors, Windows and contents, as a drag carries them) and the clamp that
// keeps a member inside the Room floor it stands on. Pure: useAlignSelection commits the result as one step.
import {
  alignMoves,
  distributeMoves,
  type AlignAction,
  type AlignMove,
  type AlignUnit,
} from '@liveworkspace/workbench/lib/align-actions';
import {
  contentsOfEach,
  drawnBounds,
  isBoxed,
  isWallPiece,
  onFloorOf,
  type BoxedElement,
  type Element,
  type ElementId,
  type ShapeElement,
} from '@livehuddle/document';
import { boxRooms, innerFaces, modelExtent, settleReleased } from './space-3d/room-clamp';
import { snapsToWalls } from './space-3d/wall-snap';

type Extent = { x0: number; y0: number; x1: number; y1: number };

// Moves under a hundredth of a pixel are float noise, not a move (as the shared geometry reads them).
const STILL = 0.01;

/**
 * The selection's members, in board order: each selected boxed piece that moves on its own, with its drawn box and
 * whether it is held. Left out: a Door or a Window (it belongs to its wall), and what a selected carrier that may move
 * carries (it rides with it). Of two selected carriers each over the other's middle, the larger carries the smaller.
 */
export function spaceAlignUnits(
  elements: readonly Element[],
  selectedIds: ReadonlySet<ElementId>,
  held: ReadonlySet<ElementId>,
  contents: ReadonlyMap<ElementId, ReadonlySet<ElementId>>,
): AlignUnit[] {
  const area = (el: BoxedElement) => el.width * el.height;
  const carriers = elements
    .filter((el): el is BoxedElement => isBoxed(el) && contents.has(el.id) && !held.has(el.id))
    .sort((a, b) => area(b) - area(a));
  const riding = new Set<ElementId>();
  for (const carrier of carriers) {
    if (riding.has(carrier.id)) continue;
    for (const id of contents.get(carrier.id)!) riding.add(id);
  }
  const out: AlignUnit[] = [];
  for (const el of elements) {
    if (!selectedIds.has(el.id) || !isBoxed(el) || isWallPiece(el) || riding.has(el.id)) continue;
    out.push({ id: el.id, box: drawnBounds(el), held: held.has(el.id) });
  }
  return out;
}

/**
 * How many members the selection has: what the offers and the shared gate count, so a selected Door, or a piece that
 * rides with its selected Room, never offers Distribute with fewer than three that move.
 */
export function spaceAlignMemberCount(
  elements: readonly Element[],
  selectedIds: ReadonlySet<ElementId>,
): number {
  if (selectedIds.size < 2) return selectedIds.size;
  return spaceAlignUnits(elements, selectedIds, new Set(), contentsOfEach(elements, selectedIds))
    .length;
}

// Where a member stands, by edge: a piece of furniture by its model (as "Furniture stays inside its room" measures),
// anything else by its box as drawn.
function extentOf(el: BoxedElement): Extent {
  if (snapsToWalls(el)) return modelExtent(el as ShapeElement);
  const b = drawnBounds(el);
  return { x0: b.x, y0: b.y, x1: b.x + b.width, y1: b.y + b.height };
}

// The move `d` along one axis kept so [a0, a1] stays inside [f0, f1]; unclamped when it is wider than the floor.
function clampAxis(a0: number, a1: number, d: number, f0: number, f1: number): number {
  if (a1 - a0 > f1 - f0) return d;
  return Math.min(f1 - a1, Math.max(f0 - a0, d));
}

/**
 * Each move kept inside the Room floor its member stands on: the innermost plain, unturned Room whose floor holds the
 * member's middle and that is not moving with it. A member on no such floor (the Space's own floor has no edge) keeps
 * its move. A move clamped to nothing is dropped.
 */
export function clampToFloors(
  elements: readonly Element[],
  moves: ReadonlyMap<ElementId, AlignMove>,
  moving: ReadonlySet<ElementId>,
): Map<ElementId, AlignMove> {
  const out = new Map<ElementId, AlignMove>();
  if (moves.size === 0) return out;
  const rooms = boxRooms(elements).filter((r) => !moving.has(r.id));
  for (const el of elements) {
    const move = moves.get(el.id);
    if (!move || !isBoxed(el)) continue;
    const centre = { x: el.x + el.width / 2, y: el.y + el.height / 2 };
    const room = rooms.find((r) => r.id !== el.id && onFloorOf(r, centre));
    if (!room) {
      out.set(el.id, move);
      continue;
    }
    const f = innerFaces(room);
    const e = extentOf(el);
    const dx = move.dx === 0 ? 0 : clampAxis(e.x0, e.x1, move.dx, f.x0, f.x1);
    const dy = move.dy === 0 ? 0 : clampAxis(e.y0, e.y1, move.dy, f.y0, f.y1);
    if (Math.abs(dx) >= STILL || Math.abs(dy) >= STILL) out.set(el.id, { dx, dy });
  }
  return out;
}

/**
 * The Space after an action on the selection, and the ids it moved: the members lined up or spread by the shared
 * moves, each kept inside its Room floor, each moved Room, Corridor, Office Pod or Wall carrying what a drag of it
 * carries, then settled as a drag's release settles them. A held piece never moves, as a member or as carried. The
 * board itself, and no ids, when nothing moves.
 */
export function alignedSpace(
  elements: Element[],
  selectedIds: ReadonlySet<ElementId>,
  action: AlignAction,
  held: ReadonlySet<ElementId>,
): { elements: Element[]; movedIds: Set<ElementId> } {
  const none = { elements, movedIds: new Set<ElementId>() };
  const contents = contentsOfEach(elements, selectedIds);
  const units = spaceAlignUnits(elements, selectedIds, held, contents);
  const raw =
    action.kind === 'align' ? alignMoves(units, action.edge) : distributeMoves(units, action.axis);
  if (raw.size === 0) return none;
  // What moves with the members: the floors they stand on are the ones that stay.
  const moving = new Set<ElementId>();
  for (const id of raw.keys()) {
    moving.add(id);
    for (const c of contents.get(id) ?? []) moving.add(c);
  }
  const moves = clampToFloors(elements, raw, moving);
  if (moves.size === 0) return none;
  const by = new Map<ElementId, AlignMove>();
  for (const [id, move] of moves) {
    by.set(id, move);
    for (const c of contents.get(id) ?? []) if (!held.has(c) && !by.has(c)) by.set(c, move);
  }
  const shifted = elements.map((el) => {
    const move = by.get(el.id);
    return move && isBoxed(el) ? { ...el, x: el.x + move.dx, y: el.y + move.dy } : el;
  });
  const settled = settleReleased(shifted, new Set(moves.keys()));
  const movedIds = new Set<ElementId>();
  settled.forEach((el, i) => {
    if (el !== elements[i]) movedIds.add(el.id);
  });
  return movedIds.size ? { elements: settled, movedIds } : none;
}

// Where the Receptionist stands at a piece (docs/specs/008-canvas/receptionist.md "His day"): in front of it at the way it
// faces, or behind a Reception Desk's counter. Pure: no React, no DOM.

import { pieceFacing } from '@livehuddle/document';
import { segmentsIntersect } from '@livehuddle/avatar/collision';
import type { SeatFacing } from '@livehuddle/avatar/facing';
import { officeFootprint } from '@livehuddle/avatar/office-geometry';
import type { NavGrid } from '@livehuddle/avatar/pathing';
import type { AvatarFacing } from '@livehuddle/avatar/walk';

type Point = { x: number; y: number };
export type DeskBox = { x: number; y: number; width: number; height: number };

/** How far in front of a piece he stands. */
const BEFORE_PIECE = 18;
/** How far behind a reception desk's top edge he stands to answer its bell: clear of its Welcome bubble. */
export const BEHIND_DESK = 40;

/** The spot in front of a piece, across its middle, and the way he faces there: toward it. */
export function frontOfPiece(el: DeskBox & { shape: string; chairFacing?: SeatFacing }): {
  at: Point;
  face: AvatarFacing;
} {
  const x = el.x + el.width / 2;
  const y = el.y + el.height / 2;
  switch (pieceFacing(el)) {
    case 'e':
      return { at: { x: el.x - BEFORE_PIECE, y }, face: 'right' };
    case 's':
      return { at: { x, y: el.y - BEFORE_PIECE }, face: 'down' };
    case 'w':
      return { at: { x: el.x + el.width + BEFORE_PIECE, y }, face: 'left' };
    default:
      return { at: { x, y: el.y + el.height + BEFORE_PIECE }, face: 'up' };
  }
}

/** How far in from the back edge's end each spot behind a desk is tried, as a share of that edge: a quarter in from
 * its left first, clear of the Welcome bubble over its middle, then the other quarter, then its middle. */
const BEHIND_ALONG = [0.25, 0.75, 0.5];
/** How far behind the desk's back edge he stands, tried in turn: his bell spot, then nearer for a wall close behind. */
const BEHIND_DEPTHS = [BEHIND_DESK, BEHIND_DESK / 2 + 4];

/**
 * The spots behind a desk he may stand at, best first, facing its front: its back is the side away from the way its
 * counter faces (docs/specs/009-elements/furniture-facing.md; a desk facing `n`, the default, has its back at the top).
 * Past its back edge first, then, for a desk whose back is against a wall or a piece, the floor inside its box between
 * that edge and the counter's footprint (officeFootprint, the 3D model's while that view draws), halfway across it.
 */
function behindDeskSpots(desk: DeskBox & { chairFacing?: SeatFacing }): {
  at: Point;
  face: AvatarFacing;
  // The counter's back, level with the spot: no wall may stand between them.
  back: Point;
}[] {
  const facing = desk.chairFacing ?? 'n';
  const c = officeFootprint({ ...desk, shape: 'reception-desk', chairFacing: facing });
  // How far in from the back edge the counter starts.
  const gap = !c
    ? 0
    : facing === 'n'
      ? c.y - desk.y
      : facing === 's'
        ? desk.y + desk.height - (c.y + c.height)
        : facing === 'e'
          ? desk.x + desk.width - (c.x + c.width)
          : c.x - desk.x;
  const depths = gap > 0 ? [...BEHIND_DEPTHS, -gap / 2] : BEHIND_DEPTHS;
  const out: { at: Point; face: AvatarFacing; back: Point }[] = [];
  for (const depth of depths)
    for (const t of BEHIND_ALONG) {
      const x = desk.x + desk.width * t;
      const y = desk.y + desk.height * t;
      if (facing === 'n')
        out.push({ at: { x, y: desk.y - depth }, face: 'down', back: { x, y: desk.y + gap } });
      else if (facing === 's')
        out.push({
          at: { x, y: desk.y + desk.height + depth },
          face: 'up',
          back: { x, y: desk.y + desk.height - gap },
        });
      else if (facing === 'e')
        out.push({
          at: { x: desk.x + desk.width + depth, y },
          face: 'left',
          back: { x: desk.x + desk.width - gap, y },
        });
      else out.push({ at: { x: desk.x - depth, y }, face: 'right', back: { x: desk.x + gap, y } });
    }
  return out;
}

/**
 * The spots behind a desk on its own side of the walls, best first. A wall between a spot and the counter's back has
 * that spot outside the room: passed over even when a route round through a door gets there.
 */
export function openBehindDesk(
  desk: DeskBox & { chairFacing?: SeatFacing },
  grid: NavGrid | null,
): { at: Point; face: AvatarFacing }[] {
  const walls = (grid?.fences ?? []).filter((f) => !f.solid);
  return behindDeskSpots(desk).filter(
    ({ at, back }) => !walls.some((w) => segmentsIntersect({ a: at, b: back }, w)),
  );
}

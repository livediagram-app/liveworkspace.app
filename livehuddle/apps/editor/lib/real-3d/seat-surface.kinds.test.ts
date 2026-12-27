import { describe, expect, it } from 'vitest';
import { createShape, turnPiece, turnsWithFacing, type Element } from '@livehuddle/document';
import { isStandingSeatShape } from '@livehuddle/avatar/office-geometry';
import { DEFAULT_SEATING_FACING, seatPoints } from '@livehuddle/avatar/seats';
import { canvasToFrame, pieceFrame } from './piece-frame';
import { piecesMesh } from './scene-pieces';
import { seatSurface } from './seat-surface';

// 3d-engine.md "Sitting fits the figure": every seat's real model seats a Regular sitter (drawn at 1.9) on its
// cushion, never on its back or an arm (a sofa's, a bench's), and finds even a small stool (a Phone Booth's).
const YAW: Record<string, number> = {
  down: 0,
  up: Math.PI,
  left: Math.PI / 2,
  right: -Math.PI / 2,
};
const KINDS = [
  'chair',
  'desk',
  'meeting-table',
  'sofa',
  'lounge-sofa',
  'bench',
  'bar-stool',
  'phone-booth',
  'picnic-table',
];

describe('seatSurface on the real seats', () => {
  it.each(KINDS)('seats a Regular sitter on a %s at cushion height', (kind) => {
    const el = { ...createShape(kind as never, 200, 200), id: 'p' } as Element;
    const mesh = piecesMesh([el]);
    const seat = seatPoints(el as never)[0]!;
    const found = seatSurface(mesh, mesh.bounds, () => kind, seat, YAW[seat.facing] ?? 0, 1.9, 70);
    expect(found?.height).toBeGreaterThan(15);
    expect(found?.height).toBeLessThan(26);
  });
  // A turned Nap Pod sat its sitter on its roof, a turned Phone Booth outside it, a Weight Bench facing up in mid-air.
  const turning = Object.keys(DEFAULT_SEATING_FACING).filter(
    // The Ping-Pong Table's seats are places to stand at its ends.
    (k) => turnsWithFacing(k) && !isStandingSeatShape(k) && k !== 'ping-pong-table',
  );
  it.each(turning)(
    'seats every sitter on a %s at cushion height, whichever way it faces',
    (kind) => {
      for (const facing of ['n', 'e', 's', 'w'] as const) {
        const el = turnPiece({ ...createShape(kind as never, 200, 200), id: 'p' } as never, facing);
        const mesh = piecesMesh([el]);
        for (const seat of seatPoints(el as never)) {
          const yaw = YAW[seat.facing] ?? 0;
          const found = seatSurface(mesh, mesh.bounds, () => kind, seat, yaw, 1.9, 70);
          expect(found?.height, facing).toBeGreaterThan(15);
          expect(found?.height, facing).toBeLessThan(26);
        }
      }
    },
  );

  it('keeps a Podium between its speaker and the room, whichever way it faces', () => {
    for (const facing of ['n', 'e', 's', 'w'] as const) {
      const el = turnPiece({ ...createShape('podium', 200, 200), id: 'p' } as never, facing);
      const at = canvasToFrame(pieceFrame(el as never), seatPoints(el as never)[0]!);
      expect(Math.abs(at.x), facing).toBeLessThan(5);
      expect(at.y, facing).toBeLessThan(0);
      expect(at.y, facing).toBeGreaterThan(-30);
    }
  });
  it('keeps a Phone Booth round its sitter, whichever way it faces', () => {
    for (const facing of ['n', 'e', 's', 'w'] as const) {
      const el = turnPiece({ ...createShape('phone-booth', 200, 200), id: 'p' } as never, facing);
      const frame = pieceFrame(el as never);
      const at = canvasToFrame(frame, seatPoints(el as never)[0]!);
      expect(Math.abs(at.x), facing).toBeLessThan(5);
      // In the front half of its floor, which is the front of its frame.
      expect(at.y, facing).toBeGreaterThan(25);
      expect(at.y, facing).toBeLessThan(frame.D / 2);
    }
  });
});

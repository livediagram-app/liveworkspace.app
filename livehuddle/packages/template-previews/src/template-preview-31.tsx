import type { ReactElement } from 'react';
import type { TemplateKind } from '@livehuddle/templates';
import { Plant } from './template-preview-23';
import { Arrival, RUG, WOOD } from './template-preview-24';
import { Blocks, Seats, site } from './template-preview-25';
import { Floor } from './template-preview-26';

// Group 31: the Document Room (Work Tracker 1427 and 1608, docs/specs/012-collaboration/virtual-office-template.md
// "Document Room"), drawn as group 29 draws its rooms, in the template's own canvas px scaled onto the 80 x 50 tile:
// one medium room, the wall screen lit with a page on it, and a long table running up the room from just under it on a
// rug, its head open, its chairs close down both sides and one at its foot. Its hover story: a character walks in at
// the door.

const CARPET = 'rgb(226 230 238)';
const BEZEL = 'rgb(31 41 55)';
const GLASS = 'rgb(241 245 249)';
const INK = 'rgb(148 163 184)';
const ACCENT = 'rgb(16 185 129)';
const ART = 'rgb(129 140 248)';

// The builder's room and pieces (template-builders-document-room.ts), in its canvas px.
const ROOM_W = 780;
const ROOM_H = 820;
const TABLE = { x: 342, y: 346, w: 96, h: 304 } as const;
const SIDE_YS = [382, 441, 500, 559, 618];

function documentRoom(): ReactElement {
  const s = site(ROOM_W, ROOM_H);
  // The screen's panel, and three lines of a page on it.
  const [px, py, pw, ph] = [236, 44, 308, 170];
  return (
    <svg width="80" height="50" viewBox="0 0 80 50" aria-hidden>
      <Floor s={s} fill={CARPET} door={ROOM_W / 2} />
      <rect x={s.X(216)} y={s.Y(296)} width={s.L(348)} height={s.L(470)} rx="0.5" fill={RUG} />
      <Blocks s={s} at={[[166, 4, 448, 280]]} fill={BEZEL} />
      <rect x={s.X(180)} y={s.Y(18)} width={s.L(420)} height={s.L(252)} rx="0.4" fill={GLASS} />
      <rect x={s.X(px)} y={s.Y(py)} width={s.L(pw)} height={s.L(30)} rx="0.3" fill={ACCENT} />
      {[0, 1, 2].map((i) => (
        <rect
          key={i}
          x={s.X(px)}
          y={s.Y(py + 64 + i * 40)}
          width={s.L(i === 2 ? pw * 0.6 : pw)}
          height={s.L(18)}
          rx="0.3"
          fill={INK}
        />
      ))}
      <rect
        x={s.X(px)}
        y={s.Y(py + ph)}
        width={s.L(pw * 0.4)}
        height={s.L(18)}
        rx="0.3"
        fill={INK}
      />
      <Blocks s={s} at={[[TABLE.x, TABLE.y, TABLE.w, TABLE.h]]} fill={WOOD} />
      <Seats s={s} xs={[TABLE.x - 52, TABLE.x + TABLE.w + 8]} ys={SIDE_YS} />
      <Seats s={s} xs={[TABLE.x + TABLE.w / 2 - 22]} ys={[TABLE.y + TABLE.h + 8]} />
      {/* The Notice Board, the sideboard and a Poster on the left wall; a Poster, coffee and water on the right. */}
      <Blocks s={s} at={[[14, 336, 40, 128]]} fill="rgb(217 160 92)" />
      <Blocks s={s} at={[[14, 470, 40, 120]]} />
      <Blocks s={s} at={[[14, 600, 40, 124]]} fill={ART} />
      <Blocks s={s} at={[[726, 315, 40, 130]]} fill={ART} />
      <Blocks s={s} at={[[726, 494, 40, 72]]} />
      <Blocks s={s} at={[[726, 612, 40, 56]]} />
      <Plant x={s.X(124)} y={s.Y(50)} />
      <Plant x={s.X(ROOM_W - 124)} y={s.Y(50)} />
      <Plant x={s.X(80)} y={s.Y(ROOM_H - 80)} />
      <Plant x={s.X(ROOM_W - 80)} y={s.Y(ROOM_H - 80)} />
      <Arrival x={s.X(ROOM_W / 2 + 150)} y={s.Y(690)} />
    </svg>
  );
}

export function templatePreviewGroup31(kind: TemplateKind): ReactElement | null {
  return kind === 'document-room' ? documentRoom() : null;
}

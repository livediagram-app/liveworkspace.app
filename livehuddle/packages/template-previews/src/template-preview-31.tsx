import type { ReactElement } from 'react';
import type { TemplateKind } from '@livehuddle/templates';
import { Plant } from './template-preview-23';
import { Arrival, RUG, WOOD } from './template-preview-24';
import { Blocks, Seats, site } from './template-preview-25';
import { Floor } from './template-preview-26';

// Group 31: the Document Room (Work Tracker 1427 and 1608, docs/specs/012-collaboration/virtual-office-template.md
// "Document Room"), drawn as group 29 draws its rooms, in the template's own canvas px scaled onto the 80 x 50 tile:
// one medium room, the wall screen lit with a page on it, and a long table running up the room towards it on a rug,
// its chairs close down both sides and one at each end. Its hover story: a character walks in at the door.

const CARPET = 'rgb(226 230 238)';
const BEZEL = 'rgb(31 41 55)';
const GLASS = 'rgb(241 245 249)';
const INK = 'rgb(148 163 184)';
const ACCENT = 'rgb(16 185 129)';
const ART = 'rgb(129 140 248)';

// The builder's room and pieces (template-builders-document-room.ts), in its canvas px.
const ROOM_W = 1000;
const ROOM_H = 1080;
const TABLE = { x: 452, y: 464, w: 96, h: 332 } as const;
const SIDE_YS = [506, 568, 630, 692, 754];

function documentRoom(): ReactElement {
  const s = site(ROOM_W, ROOM_H);
  // The screen's panel, and three lines of a page on it.
  const [px, py, pw, ph] = [292, 56, 416, 236];
  return (
    <svg width="80" height="50" viewBox="0 0 80 50" aria-hidden>
      <Floor s={s} fill={CARPET} door={ROOM_W / 2} />
      <rect x={s.X(364)} y={s.Y(380)} width={s.L(272)} height={s.L(516)} rx="0.5" fill={RUG} />
      <Blocks s={s} at={[[180, 4, 640, 400]]} fill={BEZEL} />
      <rect x={s.X(200)} y={s.Y(24)} width={s.L(600)} height={s.L(360)} rx="0.4" fill={GLASS} />
      <rect x={s.X(px)} y={s.Y(py)} width={s.L(pw)} height={s.L(40)} rx="0.3" fill={ACCENT} />
      {[0, 1, 2].map((i) => (
        <rect
          key={i}
          x={s.X(px)}
          y={s.Y(py + 90 + i * 56)}
          width={s.L(i === 2 ? pw * 0.6 : pw)}
          height={s.L(24)}
          rx="0.3"
          fill={INK}
        />
      ))}
      <rect
        x={s.X(px)}
        y={s.Y(py + ph)}
        width={s.L(pw * 0.4)}
        height={s.L(24)}
        rx="0.3"
        fill={INK}
      />
      <Blocks s={s} at={[[TABLE.x, TABLE.y, TABLE.w, TABLE.h]]} fill={WOOD} />
      <Seats s={s} xs={[TABLE.x - 52, TABLE.x + TABLE.w + 8]} ys={SIDE_YS} />
      <Seats s={s} xs={[TABLE.x + TABLE.w / 2 - 22]} ys={[TABLE.y - 52, TABLE.y + TABLE.h + 8]} />
      {/* The Notice Board and the sideboard on the left wall, two Posters on the right. */}
      <Blocks s={s} at={[[14, 456, 40, 128]]} fill="rgb(217 160 92)" />
      <Blocks s={s} at={[[14, 660, 40, 120]]} />
      <Blocks s={s} at={[[946, 196, 40, 130]]} fill={ART} />
      <Blocks s={s} at={[[946, 756, 40, 130]]} fill={ART} />
      <Plant x={s.X(60)} y={s.Y(60)} />
      <Plant x={s.X(ROOM_W - 60)} y={s.Y(60)} />
      <Plant x={s.X(330)} y={s.Y(ROOM_H - 90)} />
      <Plant x={s.X(ROOM_W - 330)} y={s.Y(ROOM_H - 90)} />
      <Arrival x={s.X(ROOM_W / 2)} y={s.Y(960)} />
    </svg>
  );
}

export function templatePreviewGroup31(kind: TemplateKind): ReactElement | null {
  return kind === 'document-room' ? documentRoom() : null;
}

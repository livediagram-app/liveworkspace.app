// The Document Room (docs/specs/012-collaboration/virtual-office-template.md "Document Room", Work Tracker 1427 and
// 1608): one medium meeting room built for meeting round one file, and the room a call about a file in another app
// opens in. A Screen on the back wall shows the file live to everyone in the room with their own access
// (docs/specs/009-elements/screen-and-room-sign.md "A file on the Screen"), and a Long Table runs up the room from just
// under it, its head left open (office.md "An open head") and its chairs close round it, so everyone at it hears
// everyone (proximity-audio.md "Hearing radius"). Built with spacePlan, as the Team Pod is, and drawn at its final size
// for the 3D view (template-roomy.ts DRAWN_TO_SIZE).
//
// Pure apart from the Notice Board's pin time (template-notes.ts): it takes a centre (cx, cy) and returns a fresh
// Element[], floors first.

import type { Element } from '@livehuddle/document';
import { against, standAt } from './template-3d-place';
import { arrival } from './template-arrival';
import type { TemplateNote } from './template-notes';
import {
  SPACE_BELOW,
  SPACE_HEAD,
  spacePlan,
  type OfficePiece,
  type OfficeRoom,
} from './template-office-parts';
import { postersOn } from './template-place-parts';

const ROOM_W = 780;
const ROOM_H = 820;
const ROOM = { w: ROOM_W, h: ROOM_H };

/** The wall screen, 16 by 10: 448 x 280, 57% of the back wall (the old one was 800 x 500, 62% of its wall). */
export const DOCUMENT_ROOM_SCREEN = { width: 448, height: 280 } as const;

// The Long Table on its side, its open head just under the screen and its foot towards the door: 420 long, so its five
// chairs a side stand 62 px apart and every seat is inside the 400 px hearing radius of every other (proximity-audio.md).
export const DOCUMENT_ROOM_TABLE = { long: 420, deep: 168 } as const;
const TABLE_X = (ROOM_W - DOCUMENT_ROOM_TABLE.deep) / 2;
const TABLE_Y = 296;

// The board by the table: how the room works.
const ROOM_NOTES: readonly TemplateNote[] = [
  {
    title: 'The file on the screen',
    text: 'It is live for everyone in the room who can open it. Press the screen to open it large, or in its own app.',
    color: 'yellow',
  },
  {
    title: 'Take a seat',
    text: 'Walk onto a chair at the table to sit in it. Everyone at the table hears everyone, so talk as you would round one.',
    color: 'blue',
  },
];

const ROOM_PIECES: OfficePiece[] = [
  // A Bordered Rug under the table, a border of floor round its chairs.
  {
    kind: 'rug',
    x: TABLE_X - 90,
    y: TABLE_Y - 10,
    w: DOCUMENT_ROOM_TABLE.deep + 180,
    h: DOCUMENT_ROOM_TABLE.long + 60,
    variant: 'bordered',
  },
  // The room's reason, on the middle of the back wall, a Floor Lamp in each back corner and a plant beside it.
  {
    ...against('screen', 'n', ROOM_W / 2, ROOM),
    x: (ROOM_W - DOCUMENT_ROOM_SCREEN.width) / 2,
    w: DOCUMENT_ROOM_SCREEN.width,
  },
  against('floor-lamp', 'n', 60, ROOM),
  against('floor-lamp', 'n', ROOM_W - 60, ROOM),
  against('plant', 'n', 124, ROOM),
  against('plant', 'n', ROOM_W - 124, ROOM),
  // The Long Table turned to run up the room, its head open under the screen: the chairs down each side face across it
  // with the screen at their shoulder, and the foot chair faces the screen.
  {
    kind: 'meeting-table',
    x: TABLE_X,
    y: TABLE_Y,
    w: DOCUMENT_ROOM_TABLE.long,
    h: DOCUMENT_ROOM_TABLE.deep,
    variant: 'long',
    facing: 'e',
    openHead: true,
  },
  // The left wall: the Notice Board beside the table, a Drinks Cabinet as the sideboard, and a Poster.
  against('notice-board', 'w', 400, ROOM, { notes: ROOM_NOTES }),
  against('drinks-cabinet', 'w', 530, ROOM),
  ...postersOn('w', [662], ROOM, 'large-portrait'),
  // The right wall: a Poster, then coffee and water.
  ...postersOn('e', [380], ROOM, 'large-portrait'),
  against('coffee-machine', 'e', 530, ROOM),
  against('water-cooler', 'e', 640, ROOM),
  // A plant in each front corner.
  standAt('plant', 80, ROOM_H - 50),
  standAt('plant', ROOM_W - 80, ROOM_H - 50),
];

export function buildDocumentRoom(cx: number, cy: number): Element[] {
  const width = ROOM_W;
  const height = SPACE_HEAD + ROOM_H + SPACE_BELOW;
  const x0 = cx - width / 2;
  const y0 = cy - height / 2;
  const rooms: OfficeRoom[] = [
    {
      name: 'Document Room',
      x: 0,
      y: 0,
      w: ROOM_W,
      h: ROOM_H,
      door: 's',
      windows: [
        { side: 'w', at: 170 },
        { side: 'e', at: 170 },
      ],
      pieces: ROOM_PIECES,
    },
  ];
  return spacePlan(
    x0,
    y0,
    rooms,
    // Beside the foot of the table, the screen at its head ahead.
    arrival({
      x: cx + 150,
      y: y0 + SPACE_HEAD + 690,
    }),
  );
}

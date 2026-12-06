// The Document Room (docs/specs/012-collaboration/virtual-office-template.md "Document Room", Work Tracker 1427 and
// 1608): one medium meeting room built for meeting round one file, and the room a call about a file in another app
// opens in. A Cinema Screen on the back wall shows the file live to everyone in the room with their own access
// (docs/specs/009-elements/screen-and-room-sign.md "A file on the Screen"), and a Long Table runs up the room towards
// it, its chairs close round it, so everyone at it hears everyone (proximity-audio.md "Hearing radius"). Built with
// spacePlan, as the Team Pod is, and drawn at its final size for the 3D view (template-roomy.ts DRAWN_TO_SIZE).
//
// Pure apart from the Notice Board's pin time (template-notes.ts): it takes a centre (cx, cy) and returns a fresh
// Element[], floors first.

import type { Element } from '@livehuddle/document';
import { against, standAt } from './template-3d-place';
import { arrival } from './template-arrival';
import { floorLamp } from './template-events-parts';
import type { TemplateNote } from './template-notes';
import {
  SPACE_BELOW,
  SPACE_HEAD,
  spacePlan,
  type OfficePiece,
  type OfficeRoom,
} from './template-office-parts';
import { hangSized, postersOn } from './template-place-parts';

const ROOM_W = 1000;
const ROOM_H = 1080;
const ROOM = { w: ROOM_W, h: ROOM_H };

/** The wall screen's type: the Cinema, 640 x 400, a fifth smaller than the 800 x 500 Screen the room had before. */
export const DOCUMENT_ROOM_SCREEN = 'cinema';

// The Long Table on its side, running from just below the screen towards the door: 420 long, so its five chairs a side
// stand 62 px apart and its two end chairs 378 px apart, inside the 400 px hearing radius (proximity-audio.md).
export const DOCUMENT_ROOM_TABLE = { long: 420, deep: 168 } as const;
const TABLE_X = (ROOM_W - DOCUMENT_ROOM_TABLE.deep) / 2;
const TABLE_Y = 420;

// The board by the screen: how the room works.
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
    x: TABLE_X - 136,
    y: TABLE_Y - 40,
    w: DOCUMENT_ROOM_TABLE.deep + 272,
    h: DOCUMENT_ROOM_TABLE.long + 96,
    variant: 'bordered',
  },
  // The room's reason, on the middle of the back wall, a plant in each back corner beside it.
  hangSized('screen', 'n', ROOM_W / 2, ROOM, DOCUMENT_ROOM_SCREEN),
  against('plant', 'n', 60, ROOM),
  against('plant', 'n', ROOM_W - 60, ROOM),
  // The Long Table turned to run up the room: the chairs down each side face across it with the screen at their
  // shoulder, the foot chair faces the screen, and the head chair under it is the host's.
  {
    kind: 'meeting-table',
    x: TABLE_X,
    y: TABLE_Y,
    w: DOCUMENT_ROOM_TABLE.long,
    h: DOCUMENT_ROOM_TABLE.deep,
    variant: 'long',
    facing: 'e',
  },
  // The left wall, below its window: the Notice Board beside the table, and a Drinks Cabinet as the sideboard.
  against('notice-board', 'w', 520, ROOM, { notes: ROOM_NOTES }),
  against('drinks-cabinet', 'w', 720, ROOM),
  // The right wall: a Poster either side of its window and the coffee and water between them.
  ...postersOn('e', [260, 820], ROOM, 'large-portrait'),
  against('coffee-machine', 'e', 550, ROOM),
  against('water-cooler', 'e', 690, ROOM),
  // A Floor Lamp in each front corner, so the room glows at night, and a plant either side of the door.
  floorLamp('s', 60, ROOM),
  floorLamp('s', ROOM_W - 60, ROOM),
  standAt('plant', 330, ROOM_H - 60),
  standAt('plant', ROOM_W - 330, ROOM_H - 60),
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
        { side: 'w', at: 240 },
        { side: 'e', at: 420 },
      ],
      pieces: ROOM_PIECES,
    },
  ];
  return spacePlan(
    x0,
    y0,
    rooms,
    // Inside the door, the foot of the table and the screen beyond it ahead.
    arrival({
      x: cx,
      y: y0 + SPACE_HEAD + 980,
    }),
  );
}

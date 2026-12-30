// The room behind a new Meeting (liveworkspace/docs/specs/004-index/item-calls.md "The room behind a new Meeting", Work
// Tracker 2073): the livehuddle Space Go to Space reaches from a call started with A New Meeting. One list for Settings ›
// Calls (which shows them), the editors (which send the starter's), the index (which asks livehuddle for it) and
// livehuddle's own Start a Meeting. Each is one floor, so the Space's one tab opens as the Meeting, and light enough to
// build behind it; livehuddle's call-rooms.test.ts holds every one to a real template and its title.

export type CallRoomChoice = {
  /** The livehuddle template's kind, and what the setting stores. */
  readonly kind: string;
  /** The template's title. */
  readonly name: string;
  readonly line: string;
  /** It has a Screen, so the item a call is about shows on it, for each person with their own access. */
  readonly screen: boolean;
};

/** The rooms offered, in the order Settings shows them: the default first, the empty one last. */
export const CALL_ROOMS = [
  {
    kind: 'team-pod',
    name: 'Team Pod',
    line: 'Four desks together and a table for a stand-up.',
    screen: false,
  },
  {
    kind: 'document-room',
    name: 'Document Room',
    line: 'One long table facing a big Screen.',
    screen: true,
  },
  {
    kind: 'virtual-office',
    name: 'Virtual Office',
    line: 'Desks, a meeting room, a kitchen and a lounge.',
    screen: true,
  },
  {
    kind: 'coworking-space',
    name: 'Coworking Space',
    line: 'An open floor with phone booths and a coffee bar.',
    screen: true,
  },
  {
    kind: 'all-hands-hall',
    name: 'All-Hands Hall',
    line: 'A stage with rows of seats facing it.',
    screen: true,
  },
  {
    kind: 'training-room',
    name: 'Training Room',
    line: 'A small stage and four tables to work round.',
    screen: true,
  },
  {
    kind: 'focus-library',
    name: 'Focus Library',
    line: 'Bookshelves, study desks and a reading nook.',
    screen: false,
  },
  {
    kind: 'rooftop-bar',
    name: 'Rooftop Bar',
    line: 'A long bar with stools and two lounges.',
    screen: true,
  },
  {
    kind: 'cafe',
    name: 'Cafe',
    line: 'A counter, tables to share and a sofa nook.',
    screen: false,
  },
  {
    kind: 'blank-session',
    name: 'Blank Space',
    line: 'An empty floor with a pad to arrive on.',
    screen: false,
  },
] as const satisfies readonly CallRoomChoice[];

export type CallRoom = (typeof CALL_ROOMS)[number]['kind'];

/** The `all` scope's key for the person's choice (@liveworkspace/settings ALL_SETTING_KEYS): a room's kind. */
export const CALL_ROOM_SETTING = 'callRoom';
/** What an unset choice means, and any value that is not a room on the list (a template that has gone). */
export const CALL_ROOM_DEFAULT: CallRoom = 'team-pod';
/** The room made when the chosen one can't be: the empty Space, which every Meeting had before Work Tracker 2073. */
export const CALL_ROOM_FALLBACK: CallRoom = 'blank-session';

/** A stored or sent value as the room it means: one on the list, else the default. */
export function callRoomOf(value: unknown): CallRoom {
  return CALL_ROOMS.find((room) => room.kind === value)?.kind ?? CALL_ROOM_DEFAULT;
}

/** The room behind the person's new Meetings, from their preferences. */
export const readCallRoom = (prefs: Readonly<Record<string, unknown>> | null): CallRoom =>
  callRoomOf(prefs?.[CALL_ROOM_SETTING]);

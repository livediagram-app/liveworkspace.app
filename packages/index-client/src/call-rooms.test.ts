import { describe, expect, it } from 'vitest';
import {
  CALL_ROOM_DEFAULT,
  CALL_ROOM_FALLBACK,
  CALL_ROOM_SETTING,
  CALL_ROOMS,
  callRoomOf,
  readCallRoom,
} from './call-rooms';

// liveworkspace/docs/specs/004-index/item-calls.md "The room behind a new Meeting".
describe('the room behind a new Meeting', () => {
  it('is Team Pod until another is chosen', () => {
    expect(CALL_ROOM_DEFAULT).toBe('team-pod');
    expect(readCallRoom(null)).toBe('team-pod');
    expect(readCallRoom({})).toBe('team-pod');
    expect(readCallRoom({ callSpace: '@meeting' })).toBe('team-pod');
  });

  it('is the one stored, while it is on the list', () => {
    for (const { kind } of CALL_ROOMS)
      expect(readCallRoom({ [CALL_ROOM_SETTING]: kind })).toBe(kind);
  });

  it('is the default for a room that has gone, or any other value', () => {
    for (const stray of ['war-room', '', null, 7, true, ['cafe'], { kind: 'cafe' }, 'constructor'])
      expect(callRoomOf(stray)).toBe('team-pod');
  });

  it('offers the default first and the empty Space last, each once with its own words', () => {
    expect(CALL_ROOMS[0].kind).toBe(CALL_ROOM_DEFAULT);
    expect(CALL_ROOMS.at(-1)?.kind).toBe(CALL_ROOM_FALLBACK);
    expect(new Set(CALL_ROOMS.map((r) => r.kind)).size).toBe(CALL_ROOMS.length);
    expect(new Set(CALL_ROOMS.map((r) => r.name)).size).toBe(CALL_ROOMS.length);
  });
});

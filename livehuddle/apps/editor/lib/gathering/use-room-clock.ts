'use client';

// The room's clock for a gathering piece's face (docs/specs/009-elements/gathering-pieces.md "Whose clock"): how far
// ahead of this device's it is, re-rendering the caller when the room says (on joining and on coming back).

import { useSyncExternalStore } from 'react';
import { useMinuteNow } from '../minute-clock';
import { isAheadOfRoom, onRoomClockChange, roomClockOffset, roomNow } from '@livehuddle/document';

export function useRoomClockOffset(): number {
  return useSyncExternalStore(onRoomClockChange, roomClockOffset, () => 0);
}

/**
 * When `ms` after a stored stamp comes, on this device's clock (what useWaitUntil reads); already past for a stamp
 * too far ahead of the room's time.
 */
export function deviceTimeAfter(stamp: number, ms: number, offset: number): number {
  return isAheadOfRoom(stamp, roomNow()) ? -Infinity : stamp + ms - offset;
}

// The room's time, read again whenever one of these changes.
const readFor = (_minute: number, _offset: number, _stamp: unknown) => roomNow();

/**
 * The room's time for something drawn from it: read again each minute, when the room's clock moves, and when `stamp`
 * (the last move, the last visit) changes, since a stamp inside this minute is ahead of the minute's start. A bare
 * `roomNow()` in a render is not enough: the React Compiler keeps its first answer while nothing it is given changes.
 */
export function useRoomNow(stamp: unknown): number {
  return readFor(useMinuteNow(), useRoomClockOffset(), stamp);
}

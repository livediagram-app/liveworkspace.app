'use client';

// The room's clock for a gathering piece's face (docs/specs/009-elements/gathering-pieces.md "Whose clock"): how far
// ahead of this device's it is, re-rendering the caller when the room says (on joining and on coming back).

import { useSyncExternalStore } from 'react';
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

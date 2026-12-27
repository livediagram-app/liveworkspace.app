// The room's time on a screen (docs/specs/009-elements/gathering-pieces.md "Whose clock"): the room tells each editor its time as
// it joins, and the gathering pieces are stamped and read by it, so a device whose clock is wrong neither blocks a
// piece for everyone nor sees a song out of step. Until a room has spoken, and in the room itself, it is the clock at
// hand. Module state: one page, one server. A LEAF module.

/** How far ahead of the room's time a stamp may be and still be believed. */
export const ROOM_CLOCK_SLACK_MS = 5000;

let offset = 0;
const listeners = new Set<() => void>();

/** Notes the room's time as heard now; anything but a time is ignored. */
export function noteRoomTime(roomTime: unknown): void {
  if (typeof roomTime !== 'number' || !Number.isFinite(roomTime) || roomTime <= 0) return;
  setRoomClockOffset(roomTime - Date.now());
}

/** How far the room's clock is ahead of this device's, in ms (negative: behind). */
export const roomClockOffset = (): number => offset;

export function setRoomClockOffset(ms: number): void {
  if (ms === offset) return;
  offset = ms;
  for (const listener of [...listeners]) listener();
}

/** Tells `listener` when the offset changes; returns the way to stop. */
export function onRoomClockChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The room's time now, epoch ms. */
export const roomNow = (): number => Date.now() + offset;

/** Whether a stamp is too far ahead of `now` to be believed: it is read as already past. */
export const isAheadOfRoom = (at: number, now: number): boolean => at > now + ROOM_CLOCK_SLACK_MS;

/** A stamp as an act may carry it: its own, or `now` when it is too far ahead. */
export const boundedStamp = (at: number, now: number): number =>
  isAheadOfRoom(at, now) ? now : at;

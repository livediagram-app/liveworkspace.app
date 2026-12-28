// A Participant's save, sent to the room (each product's docs/specs/013-workspace/share-roles.md "Integrity"). A
// Participant has no tab PUT: the room writes the stored tab itself, so an op the room never read is lost work.
//
// Two ways that used to lose it, both told as Saved:
//   - the socket down, the room object still there: the ops waited in the room client's outbox, in memory and bounded,
//     gone with a reload. Now the save fails, is told, and is retried as any failed save is.
//   - a large change (hundreds of stickies moved at once) sent as one burst: the room takes only so many waiting writes
//     from one socket (`PARTICIPANT_PENDING_MAX`, 512) and refuses the rest. So it goes in steps, each once the room
//     has answered for the one before. Only a closing page, which hears no answer, sends the lot at once.

/** The most ops one step holds: few enough that a closing page's burst still fits beside a step. Safe range: 1 to 64. */
export const PARTICIPANT_STEP_MAX = 32;
// How long a save waits for a room still connecting (a page just opened, a blip) before it fails. Safe range: 0 to
// 10 s; longer keeps "Saving" up over a connection that is gone.
export const PARTICIPANT_ROOM_WAIT_MS = 3_000;
const ROOM_WAIT_STEP_MS = 100;

type RelayRoom<Op> = {
  sequence: (op: Op) => Promise<boolean>;
  // Where the client stands in the room's stream: null while its socket is down (room-client.ts).
  cursor?: () => unknown;
};

const ROOM_CLOSED = 'participant save: the room is not open';

function isUp<R extends { cursor?: () => unknown }>(room: R | null): room is R {
  return room !== null && (!room.cursor || room.cursor() !== null);
}

/** The room when its socket is up, else a failed save. */
export function openRoom<R extends { cursor?: () => unknown }>(room: R | null): R {
  if (!isUp(room)) throw new Error(ROOM_CLOSED);
  return room;
}

async function openRoomSoon<R extends { cursor?: () => unknown }>(
  room: () => R | null,
): Promise<R> {
  for (let waited = 0; ; waited += ROOM_WAIT_STEP_MS) {
    try {
      return openRoom(room());
    } catch (closed) {
      // No room at all is a page without one, not one connecting.
      if (room() === null || waited >= PARTICIPANT_ROOM_WAIT_MS) throw closed;
    }
    await new Promise((resolve) => setTimeout(resolve, ROOM_WAIT_STEP_MS));
  }
}

/**
 * Sends `ops` in order, a step at a time, and settles once the room has answered for all of them. The room answers
 * every op it dealt with, one it refused and corrected too, so one left unanswered (a dropped socket, a write that
 * failed) was not stored, and fails the save.
 */
export async function relayInSteps<Op>(
  ops: readonly Op[],
  room: () => RelayRoom<Op> | null,
): Promise<void> {
  for (let at = 0; at < ops.length; at += PARTICIPANT_STEP_MAX) {
    // Sent in this very tick while the room is up, so a page closing right after a save has sent it.
    const now = room();
    const live = isUp(now) ? now : await openRoomSoon(room);
    const step = ops.slice(at, at + PARTICIPANT_STEP_MAX);
    const answers = await Promise.all(step.map((op) => live.sequence(op)));
    if (answers.includes(false)) throw new Error('participant save: the room did not answer');
  }
}

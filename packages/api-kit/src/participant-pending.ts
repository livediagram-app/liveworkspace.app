// What one Participant's socket may have in hand with the room (each product's docs/specs/013-workspace/share-roles.md
// "Integrity", blueprint SR12). A page that closes sends everything its last change made at once and hears no answer,
// so the room must take a whole change in one burst; a crafted flood is still refused rather than starving everyone.
import { ROOM_FRAME_MAX_CHARS } from './room-frame';

/**
 * How many of one socket's content writes may wait on the room's tab write queue: a change to 480 elements with the
 * step of a save before it still waiting. The writes waiting on one tab drain together, one read and one write, so a
 * full burst costs little more than one op. Safe range: 128 to 1,024.
 */
export const PARTICIPANT_PENDING_MAX = 512;

/** How much of one socket's content may wait, in UTF-16 code units: 64 of the largest frames, whatever the count. */
export const PARTICIPANT_PENDING_MAX_CHARS = 64 * ROOM_FRAME_MAX_CHARS;

/** How long a frame is, as `take` counts it. */
export const frameChars = (message: string | ArrayBuffer): number =>
  typeof message === 'string' ? message.length : message.byteLength;

/** The writes of each socket waiting on the queue: a flood is refused, not queued without end. */
export class PendingWrites {
  private readonly waiting = new WeakMap<WebSocket, { count: number; chars: number }>();

  /** Takes one write of `chars` for the socket and answers its release, or null when the socket has too much waiting. */
  take(ws: WebSocket, chars: number): (() => void) | null {
    const now = this.waiting.get(ws) ?? { count: 0, chars: 0 };
    if (now.count >= PARTICIPANT_PENDING_MAX || now.chars + chars > PARTICIPANT_PENDING_MAX_CHARS)
      return null;
    now.count++;
    now.chars += chars;
    this.waiting.set(ws, now);
    return () => {
      now.count--;
      now.chars -= chars;
    };
  }
}

/**
 * The frames one session may send in a second: `cap`, and for a Participant's content writes as many again as may
 * wait, so the last burst of a closing page is not cut by the flood cap before the queue is asked.
 */
export function frameCapFor(
  cap: number,
  role: string | null | undefined,
  frame: { kind?: unknown; op?: unknown },
): number {
  if (role !== 'participate' || frame.kind !== 'op') return cap;
  const kind = (frame.op as { kind?: unknown } | null | undefined)?.kind;
  return kind === 'el' || kind === 'article' ? cap + PARTICIPANT_PENDING_MAX : cap;
}

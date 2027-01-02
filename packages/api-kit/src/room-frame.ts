// One inbound room frame, read (each product's docs/specs/015-api/api.md "every inbound frame"): a text frame within
// the size cap, nested no deeper than the depth cap, that parses to a record. Anything else is dropped unread.
//
// The depth cap: JSON.parse reads a frame nested tens of thousands deep, but JSON.stringify and structuredClone
// recurse, and overflow the stack at a few thousand. The room writes every op back out (the relay to each peer, the
// catch-up log to each socket that reconnects or joins), so one such op from one socket used to throw on every later
// catch-up. No real op nests past a few dozen.

import { withCoarsePictures } from '@liveworkspace/model-core/coarse-picture';

/** The largest frame the room reads, in UTF-16 code units: far above any real cursor, select or op frame. */
export const ROOM_FRAME_MAX_CHARS = 256 * 1024;

/** The deepest nesting of objects and arrays the room reads. */
export const ROOM_FRAME_MAX_DEPTH = 256;

const QUOTE = 0x22;
const BACKSLASH = 0x5c;
const OPEN_OBJECT = 0x7b;
const CLOSE_OBJECT = 0x7d;
const OPEN_ARRAY = 0x5b;
const CLOSE_ARRAY = 0x5d;

/**
 * Whether JSON text nests objects and arrays no deeper than `max`. One pass, no allocation; a bracket inside a string
 * never counts. Text that is not JSON may pass: the parse that follows refuses it.
 */
export function frameDepthWithin(raw: string, max: number): boolean {
  let depth = 0;
  let inString = false;
  for (let i = 0; i < raw.length; i++) {
    const c = raw.charCodeAt(i);
    if (inString) {
      if (c === BACKSLASH) i++;
      else if (c === QUOTE) inString = false;
    } else if (c === QUOTE) inString = true;
    else if (c === OPEN_OBJECT || c === OPEN_ARRAY) {
      if (++depth > max) return false;
    } else if (c === CLOSE_OBJECT || c === CLOSE_ARRAY) depth--;
  }
  return true;
}

/**
 * The frame as a record, or null to drop it: a binary frame, one over `maxChars`, one nested past
 * ROOM_FRAME_MAX_DEPTH, one that is not JSON, or JSON that is not an object (`null` used to throw on its `kind`).
 */
export function parseRoomFrame(
  message: string | ArrayBuffer,
  maxChars = ROOM_FRAME_MAX_CHARS,
): Record<string, unknown> | null {
  if (typeof message !== 'string' || message.length > maxChars) return null;
  if (!frameDepthWithin(message, ROOM_FRAME_MAX_DEPTH)) return null;
  let parsed: unknown;
  try {
    // What the room takes in holds an embedded file's picture coarse at most (live-embeds.md "The snapshot picture").
    parsed = JSON.parse(withCoarsePictures(message));
  } catch {
    return null;
  }
  return typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)
    ? (parsed as Record<string, unknown>)
    : null;
}

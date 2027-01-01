// Central input limits for the API — the byte/length bounds that harden the
// worker against hostile or accidental oversized payloads (important ahead of
// opening the API to external token callers). One place so the caps stay
// consistent and tunable. Structural validity of tabs/elements lives in
// @livehuddle/document (isValidTab); these are the SIZE bounds a structurally
// valid payload must also respect.
//
// The caps and checks every product's api shares are @liveworkspace/api-core's (limits.ts); what follows is this one's.

import { tabRefusedLog } from '@liveworkspace/api-core/limits';
import { MAX_TAB_BYTES } from '@livehuddle/api-schema';

export {
  MAX_BODY_BYTES,
  TabTooLargeError,
  bodyExceedsCap,
  byteLength,
  declaredBodyBytes,
  storeTab,
} from '@liveworkspace/api-core/limits';

// A single uploaded image's raw bytes (docs/specs/009-elements/images.md). Larger than MAX_BODY_BYTES,
// so the pre-dispatch gate must use THIS cap on the image-upload route — an
// 8 MB outer bound would silently make the documented 10 MB image limit
// unreachable (and return the generic payload_too_large instead of the image
// route's file_too_large + limitBytes envelope).
//
// Defined in @livehuddle/api-schema, not here: the editor pre-validates a
// picked file against the same number, and two copies drift into a client
// that accepts what the server rejects.
export { MAX_IMAGE_BYTES } from '@livehuddle/api-schema';

// A single tab's data (the element + comment tree), held to D1's row cap less headroom
// (docs/specs/015-api/api.md "Tab size"). Defined in @livehuddle/api-schema, so the editor checks
// the same number before it sends. The body cap above bounds one request; this bounds one tab.
export { MAX_TAB_BYTES, tabDataBytes } from '@livehuddle/api-schema';

// A document's slide deck (livediagram/docs/specs/012-collaboration/presentation-mode.md). Slides hold element REFERENCES, never
// element copies, so a deck stays tiny however large the document is: a few
// hundred bytes per slide. 256KB is roughly a thousand slides and exists to
// bound a hostile payload, not to constrain any real deck.
export const MAX_DECK_LEN = 256 * 1024;

/** The one log line for a tab refused for size: `[tab-size] refused`, its write, bytes and cap. */
export const logTabRefused = tabRefusedLog(MAX_TAB_BYTES);

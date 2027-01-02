// Central input limits for the API — the byte/length bounds that harden the
// worker against hostile or accidental oversized payloads (important ahead of
// opening the API to external token callers). One place so the caps stay
// consistent and tunable. Structural validity of tabs/elements lives in
// @livedesign/design (isValidTab); these are the SIZE bounds a structurally
// valid payload must also respect.
//
// The caps and checks every product's api shares are @liveworkspace/api-core's (limits.ts); what follows is this one's.

import { tabRefusedLog } from '@liveworkspace/api-core/limits';
import { MAX_TAB_BYTES } from '@livedesign/api-schema';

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
// Defined in @livedesign/api-schema, not here: the editor pre-validates a
// picked file against the same number, and two copies drift into a client
// that accepts what the server rejects.
export { MAX_IMAGE_BYTES } from '@livedesign/api-schema';

// A single tab's data (the element + comment tree), held to the 2 MB a Durable Object SQLite row may hold, less headroom
// (docs/specs/015-api/api.md "Tab size"). Defined in @livedesign/api-schema, so the editor checks
// the same number before it sends. The body cap above bounds one request; this bounds one tab.
export { MAX_TAB_BYTES, tabDataBytes } from '@livedesign/api-schema';

// Parse a positive-integer cap from a wrangler.toml [vars] entry.
// Returns null when the string is missing, blank, non-numeric, or
// not strictly positive, so callers treat "unset" and "0" and
// "garbage" identically as "no cap" (the default when unset per
// docs/specs/009-elements/images.md, docs/specs/031-photo/photo-store.md "Limits").
export function parsePositiveCap(raw: string | undefined): number | null {
  if (!raw) return null;
  const n = Number.parseInt(raw, 10);
  if (!Number.isFinite(n) || n <= 0) return null;
  return n;
}

/** The one log line for a tab refused for size: `[tab-size] refused`, its write, bytes and cap. */
export const logTabRefused = tabRefusedLog(MAX_TAB_BYTES);

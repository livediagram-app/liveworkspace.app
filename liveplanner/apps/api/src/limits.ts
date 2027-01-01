// Central input limits for the API — the byte/length bounds that harden the
// worker against hostile or accidental oversized payloads (important ahead of
// opening the API to external token callers). One place so the caps stay
// consistent and tunable. Structural validity of tabs/elements lives in
// @liveplanner/project (isValidTab); these are the SIZE bounds a structurally
// valid payload must also respect.
//
// The caps and checks every product's api shares are @liveworkspace/api-core's (limits.ts); what follows is this one's.

import { MAX_BODY_BYTES, tabRefusedLog } from '@liveworkspace/api-core/limits';
import { MAX_TAB_BYTES } from '@liveplanner/api-schema';
import { RESPONSE_BODY_BYTES } from '@liveplanner/forms';
import { MAX_IMAGE_BYTES } from '@liveworkspace/media';
import { PROJECT_FILE_MAX_BYTES } from '@liveplanner/project';

export {
  MAX_BODY_BYTES,
  TabTooLargeError,
  bodyExceedsCap,
  byteLength,
  declaredBodyBytes,
  storeTab,
} from '@liveworkspace/api-core/limits';

// The outer cap for one write (index.ts): MAX_BODY_BYTES, but an Image field's upload carries raw bytes with the media
// service's own cap (docs/specs/026-plan/item-types.md "Image fields"), and a whole plan's file
// (`POST /api/projects/:id/file`) the plan file's (PROJECT_FILE_MAX_BYTES, 20 MB; Work Tracker 1019), so a full
// plan's export imports back. Each route checks its own cap again.
// A form's response carries answers alone, from anyone with its link, so its own small cap stands here too
// (docs/specs/030-forms/forms.md "Abuse and limits").
// `count` is how many path segments the request has, `area` the second (`images`, `projects`) and `sub` the fourth.
// `imageBytes` is the image routes' outer bound: the 10 MB cap, or with Pro on the most any tier takes
// (imageGateBytes in @liveworkspace/api-kit/image-upload; the upload's route then holds it to the caller's own limit).
export function writeBodyCap(
  method: string,
  count: number,
  area: string | undefined,
  sub: string | undefined,
  imageBytes: number = MAX_IMAGE_BYTES,
): number {
  if (area === 'images') return imageBytes;
  if (area === 'forms' && sub === 'responses') return RESPONSE_BODY_BYTES;
  if (method === 'POST' && count === 4 && area === 'projects' && sub === 'file')
    return PROJECT_FILE_MAX_BYTES;
  return MAX_BODY_BYTES;
}

// A single tab's data (the element + comment tree), held to a SQLite row's cap in a Durable Object, less headroom
// (docs/specs/015-api/api.md "Tab size"). Defined in @liveplanner/api-schema, so the editor checks
// the same number before it sends. The body cap above bounds one request; this bounds one tab.
export { MAX_TAB_BYTES, tabDataBytes } from '@liveplanner/api-schema';

/** The one log line for a tab refused for size: `[tab-size] refused`, its write, bytes and cap. */
export const logTabRefused = tabRefusedLog(MAX_TAB_BYTES);

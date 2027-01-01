// Largest File and a picture's own ceiling (subscription.md "Tiers and limits"), apart from the limits table in
// tiers.ts: a page that only stops a file too large to take (an upload's ceiling) imports this alone, so its first load
// carries none of the table. tiers.ts reads fileMaxBytes and imageMaxBytes from here, so each number is written once.

const MB = 1000 * 1000;

/** Largest File: the most one file uploaded to the Explorer may be, the same on every tier. Shown as "50 MB". */
export const FILE_MAX_BYTES = 50 * 1024 * 1024;

/** The largest single image, the same on every tier (owner, 2026-11-23: no point gating Pro on it). Under Largest File,
 *  since a picture put straight on a canvas goes through a Worker that holds it in memory. */
export const IMAGE_MAX_BYTES = 25 * MB;

/** The largest image any tier takes: every tier's. */
export const IMAGE_MAX_BYTES_ANY_TIER = IMAGE_MAX_BYTES;

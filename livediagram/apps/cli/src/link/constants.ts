// The repository link's constants (docs/specs/027-repositories/blueprints/repository-link.md "Constants and
// configuration"); the link file's own are @livediagram/repository-link's. `WAIT_SETTLE_MS` is `wait --for change`'s, reused by `sync --watch` (commands/wait.ts).

// As read-copy keys (CLI76), RL8.
export const LINK_ID_HEX = 16;
export const SYNC_LOCK_WAIT_MS = 30_000;
// RL18.
export const SYNC_LOCK_POLL_MS = 250;
export const SYNC_LOCAL_SETTLE_MS = 1_500;
// RL21.
export const SYNC_WATCH_COVERAGE_MS = 60_000;
// As EXPORT_CONCURRENCY (CLI29).
export const SYNC_CONCURRENCY = 2;
// As LIST_DEFAULT_LIMIT (CLI19), RL38.
export const PICKER_PAGE = 20;
export const SYNC_REPORTS_KEPT = 20;
// A document's saved images (spec "Images").
export const SYNC_IMAGE_MAX_BYTES = 1024 * 1024;
export const SYNC_IMAGES_MAX = 50;
export const SYNC_IMAGES_TOTAL_BYTES = 10 * 1024 * 1024;
// RL50.
export const IMAGE_FILE_HEX = 16;
// `link review` (docs/specs/027-repositories/blueprints/link-review.md "Constants and configuration").
export const REVIEW_MAX_TABS = 10;
export const REVIEW_COMMENT_MAX_CHARS = 60_000;
// RL46: sharp on a high-density screen, the pixel buffer bounded.
export const REVIEW_PNG_SCALE = 2;
export const REVIEW_PNG_MAX_SIDE = 2_400;
export const REVIEW_FILE_HEX = 16;
// RL47.
export const REVIEW_MARK_OFFSET = 6;
export const REVIEW_MARK_STROKE = 3;
// A picture decodes its images at full size: about 256 MB at most.
export const REVIEW_IMAGE_PIXELS = 64_000_000;
// RL52: the key's letter size, a share of the picture's width, and the least it is drawn at.
export const REVIEW_KEY_WIDTHS = 60;
export const REVIEW_KEY_MIN_SIZE = 8;
// What the pictures don't show, in words: lines a tab, and how much of each text (RL59).
export const REVIEW_DETAILS_MAX = 10;
export const REVIEW_DETAIL_CHARS = 80;
export const REVIEW_DETAIL_CONTEXT = 24;
export const REVIEW_NAME_CHARS = 60;
// RL60.
export const REVIEW_ORDER_MAX = 500;
export const REVIEW_MARKER = '<!-- livediagram-review -->';

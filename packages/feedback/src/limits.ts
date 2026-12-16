// Every number Send Feedback works to (liveworkspace/docs/specs/007-community/feedback.md; blueprint feedback.md
// "Constants"), named once for the window and the Community route alike.

// The explanation, after trim: room to explain, and the forwarded body stays well under the webhook's 16 KB.
export const FEEDBACK_TEXT_MAX = 2_000;
// RFC 5321's longest path.
export const FEEDBACK_EMAIL_MAX = 254;
export const FEEDBACK_PAGE_MAX = 2_000;
// The card's title: the explanation's first line, cut at a word.
export const FEEDBACK_TITLE_MAX = 100;
// The redacted screenshot, decoded: well under the media service's 10 MB.
export const FEEDBACK_SCREENSHOT_BYTES_MAX = 1_500_000;
// The whole JSON body the window sends: the screenshot as base64 (4 bytes for every 3) and the text beside it.
export const FEEDBACK_BODY_BYTES_MAX = 2_200_000;
// The screenshot's long side, in pixels.
export const FEEDBACK_SCREENSHOT_EDGE_MAX = 1_600;
// The pixelation block over pictures, videos and canvases: no glyph of 16 px survives it.
export const FEEDBACK_REDACT_BLOCK_PX = 16;
// The forwarded body's most bytes: under the Incoming Webhook's 16 KB.
export const FEEDBACK_WEBHOOK_BYTES_MAX = 15_000;
// How long the route waits for the webhook's answer.
export const FEEDBACK_FORWARD_TIMEOUT_MS = 10_000;
// The path under the Community service's base (`…/api/community`).
export const FEEDBACK_PATH = '/feedback';

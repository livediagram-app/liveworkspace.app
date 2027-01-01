// Feedback as it travels (liveworkspace/docs/specs/007-community/feedback.md "Sending"; blueprint feedback.md
// "Interfaces and contracts"): the feelings and apps, the shape the window sends, and the one check the route runs on
// it. Pure: the route and the window share it.
import {
  FEEDBACK_EMAIL_MAX,
  FEEDBACK_PAGE_MAX,
  FEEDBACK_SCREENSHOT_BYTES_MAX,
  FEEDBACK_TEXT_MAX,
} from './limits';

/** The five feelings, in the window's order, left to right (owner: "Frustrated on the left, love it on the right"). */
export const FEELINGS = ['Frustrated', 'Confused', 'Okay', 'Happy', 'Love It'] as const;
export type Feeling = (typeof FEELINGS)[number];

export const isFeeling = (v: unknown): v is Feeling =>
  typeof v === 'string' && (FEELINGS as readonly string[]).includes(v);

/** The apps feedback comes from, by the names the Feedback board's App field uses. */
export const FEEDBACK_APPS = [
  'liveworkspace',
  'livediagram',
  'liveplanner',
  'livedocuments',
  'livedesign',
  'livehuddle',
  'liveknowledge',
  'livesites',
  'livemanage',
] as const;
export type FeedbackApp = (typeof FEEDBACK_APPS)[number];

export const isFeedbackApp = (v: unknown): v is FeedbackApp =>
  typeof v === 'string' && (FEEDBACK_APPS as readonly string[]).includes(v);

/** The picture types a screenshot may be: what the capture encodes and the media service takes. */
export const FEEDBACK_SCREENSHOT_TYPES = ['image/png', 'image/webp'] as const;
export type FeedbackScreenshotType = (typeof FEEDBACK_SCREENSHOT_TYPES)[number];
export type FeedbackScreenshot = { type: FeedbackScreenshotType; data: string };

/** What the window sends. */
export type FeedbackInput = {
  app: FeedbackApp;
  feeling?: Feeling;
  text?: string;
  /** Only while the reply switch is on. */
  email?: string;
  /** The page's origin and path (pageAddress). */
  url: string;
  screenshot?: FeedbackScreenshot;
};

/** Feedback once checked: trimmed, absent parts empty. */
export type Feedback = {
  app: FeedbackApp;
  feeling: Feeling | null;
  text: string;
  email: string | null;
  url: string;
  screenshot: FeedbackScreenshot | null;
};

export type FeedbackField = 'body' | 'app' | 'feeling' | 'text' | 'email' | 'url' | 'screenshot';

export type FeedbackRead =
  | { ok: true; feedback: Feedback }
  // `tooLarge`: the screenshot is over FEEDBACK_SCREENSHOT_BYTES_MAX (the route answers 413, not 400).
  | { ok: false; field: FeedbackField; tooLarge?: true };

// The characters a mail header could misread, or that never belong in an address typed into a form.
const NOT_IN_ADDRESS = new Set([' ', '<', '>', ',', ';', '"', "'", '(', ')', '[', ']', '\\', ':']);

/**
 * Whether `value` is an address feedback may carry: one `@` with something before it, a domain with a dot that
 * neither starts nor ends it, nothing a mail header could misread, no control character, at most 254 characters. A
 * single left-to-right pass, so a long input costs its length and no more.
 */
export function isFeedbackEmail(value: string): boolean {
  if (value.length === 0 || value.length > FEEDBACK_EMAIL_MAX) return false;
  let at = -1;
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 0x20 || code === 0x7f || NOT_IN_ADDRESS.has(value[i]!)) return false;
    if (code === 64) {
      if (at !== -1) return false;
      at = i;
    }
  }
  if (at < 1 || at > 64) return false;
  const domain = value.slice(at + 1);
  const dot = domain.indexOf('.');
  return dot > 0 && !domain.endsWith('.') && !domain.includes('..');
}

/** The page's origin and path alone: its query and fragment dropped (a share link's code never leaves), cut to
 *  FEEDBACK_PAGE_MAX. Empty when `href` is not an address. */
export function pageAddress(href: string): string {
  try {
    const url = new URL(href);
    return `${url.origin}${url.pathname}`.slice(0, FEEDBACK_PAGE_MAX);
  } catch {
    return '';
  }
}

// An http(s) address with no query or fragment, at most FEEDBACK_PAGE_MAX characters.
function isPageAddress(value: string): boolean {
  if (value.length === 0 || value.length > FEEDBACK_PAGE_MAX) return false;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  return (url.protocol === 'https:' || url.protocol === 'http:') && !url.search && !url.hash;
}

// The longest base64 a screenshot of FEEDBACK_SCREENSHOT_BYTES_MAX bytes is.
const SCREENSHOT_BASE64_MAX = Math.ceil(FEEDBACK_SCREENSHOT_BYTES_MAX / 3) * 4;

// Base64's alphabet, its padding only at the end: checked a character at a time.
function isBase64(data: string): boolean {
  if (data.length === 0 || data.length % 4 !== 0) return false;
  for (let i = 0; i < data.length; i += 1) {
    const c = data.charCodeAt(i);
    const alnum = (c >= 48 && c <= 57) || (c >= 65 && c <= 90) || (c >= 97 && c <= 122);
    if (alnum || c === 43 || c === 47) continue;
    if (c === 61 && i >= data.length - 2 && (i === data.length - 1 || data[i + 1] === '='))
      continue;
    return false;
  }
  return true;
}

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

function readScreenshot(v: unknown): FeedbackScreenshot | null | false | 'too_large' {
  if (v === undefined || v === null) return null;
  if (!isObj(v)) return false;
  const { type, data } = v;
  if (!(FEEDBACK_SCREENSHOT_TYPES as readonly unknown[]).includes(type)) return false;
  if (typeof data !== 'string') return false;
  if (data.length > SCREENSHOT_BASE64_MAX) return 'too_large';
  if (!isBase64(data)) return false;
  return { type: type as FeedbackScreenshotType, data };
}

/** The route's one check (blueprint feedback.md "Interfaces and contracts"); a refusal names the part. */
export function readFeedback(raw: unknown): FeedbackRead {
  if (!isObj(raw)) return { ok: false, field: 'body' };
  if (!isFeedbackApp(raw.app)) return { ok: false, field: 'app' };
  let feeling: Feeling | null = null;
  if (raw.feeling !== undefined && raw.feeling !== null) {
    if (!isFeeling(raw.feeling)) return { ok: false, field: 'feeling' };
    feeling = raw.feeling;
  }
  let text = '';
  if (raw.text !== undefined && raw.text !== null) {
    if (typeof raw.text !== 'string') return { ok: false, field: 'text' };
    text = raw.text.trim();
    if (text.length > FEEDBACK_TEXT_MAX) return { ok: false, field: 'text' };
  }
  // A feeling or some words: an empty report says nothing.
  if (!feeling && !text) return { ok: false, field: 'text' };
  let email: string | null = null;
  if (raw.email !== undefined && raw.email !== null && raw.email !== '') {
    if (typeof raw.email !== 'string' || !isFeedbackEmail(raw.email.trim()))
      return { ok: false, field: 'email' };
    email = raw.email.trim().toLowerCase();
  }
  const url = typeof raw.url === 'string' ? raw.url.trim() : '';
  if (!isPageAddress(url)) return { ok: false, field: 'url' };
  const screenshot = readScreenshot(raw.screenshot);
  if (screenshot === 'too_large') return { ok: false, field: 'screenshot', tooLarge: true };
  if (screenshot === false) return { ok: false, field: 'screenshot' };
  return { ok: true, feedback: { app: raw.app, feeling, text, email, url, screenshot } };
}

/** The screenshot's bytes from its base64. */
export function screenshotBytes(shot: FeedbackScreenshot): Uint8Array {
  const raw = atob(shot.data);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) out[i] = raw.charCodeAt(i);
  return out;
}

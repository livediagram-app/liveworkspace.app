// Diagram Check's Write with AI on the wire (docs/specs/008-canvas/diagram-check.md "Alt text"): the request names a
// picture (sent as a small JPEG) or the tab, and the answer is one or two plain sentences, at most AI_ALT_TEXT_MAX.

import { cutText } from '@livediagram/document';

/** The longest description written: an image's alt text's bound. */
export const AI_ALT_TEXT_MAX = 250;
/** The longest edge of the picture the browser sends, in px. */
export const ALT_PICTURE_MAX_EDGE = 768;
/** The most bytes of picture read, decoded. */
export const ALT_PICTURE_MAX_BYTES = 512 * 1024;
/** The most the model may write. */
export const AI_ALT_TEXT_MAX_TOKENS = 300;

/** What the editor asks: the tab's description, or a picture's, its bytes as a `data:image/jpeg;base64,` URL.
 *  `teamId`, the team the page says it is in, never picks a key: the api reads the space from the canvas's own record. */
export type AiAltTextRequest =
  | { target: 'tab'; teamId?: string | null; ai?: 'built-in' }
  | { target: 'image'; picture: string; teamId?: string | null; ai?: 'built-in' };

export type AiAltTextResponse = { text: string; provider: string };

export const AI_ALT_TEXT_ERRORS = [
  'alt_text_needs_account',
  'alt_text_invalid',
  'alt_text_forbidden',
  'alt_text_empty',
  'alt_text_unavailable',
  'alt_text_built_in_limit',
  'alt_text_failed',
  'ai_key_failed',
  // The person has No AI on (liveworkspace ai-keys.md "No AI"): 403, and nothing ran.
  'ai_off',
  'ai_credits_used',
  'ask_by_others_limit',
] as const;
export type AiAltTextError = (typeof AI_ALT_TEXT_ERRORS)[number];

/** Every refusal's fixed words. */
export const AI_ALT_TEXT_WORDS = {
  needsAccount: 'Sign in to write a description with AI.',
  forbidden: 'Only an Editor can write descriptions on this canvas.',
  invalid: 'That picture couldn’t be read. Try again.',
  empty: 'There is nothing on this tab to describe yet.',
  notSetUp: 'AI isn’t set up here.',
  failed: 'The AI couldn’t answer just now. Try again in a moment.',
  offline: 'That didn’t work. Check your connection and try again.',
} as const;

/** The model's answer as a description: one line, no wrapping quotes, cut between words at AI_ALT_TEXT_MAX. */
export function altTextOf(answer: string): string {
  let line = answer.replace(/\s+/g, ' ').trim();
  const quotes = ['"', '“', '”', "'"];
  while (line.length > 1 && quotes.includes(line[0]!) && quotes.includes(line[line.length - 1]!))
    line = line.slice(1, -1).trim();
  if (line.length <= AI_ALT_TEXT_MAX) return line;
  const cut = cutText(line, AI_ALT_TEXT_MAX);
  const space = cut.lastIndexOf(' ');
  let kept = space > AI_ALT_TEXT_MAX / 2 ? cut.slice(0, space) : cut;
  // Trailing spaces and joining marks off, by a scan rather than an end-anchored pattern.
  while (kept.length > 0 && ' ,;:'.includes(kept[kept.length - 1]!)) kept = kept.slice(0, -1);
  return `${kept}…`;
}

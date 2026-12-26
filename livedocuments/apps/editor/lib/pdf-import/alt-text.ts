// A page's extracted text as its picture's alt text and its slide's speaker notes (docs/specs/020-import-export/
// pdf-import.md "Its words become its description"): the alt one line of at most IMAGE_ALT_MAX characters, the notes
// the page's lines up to the room they are given, each cut at a whole word with an ellipsis.

import { cutText, cleanImageAlt, IMAGE_ALT_MAX } from '@livedocuments/document';

const ELLIPSIS = '…';

// `text` cut to at most `max` characters at its last whole word, trailing punctuation dropped, an ellipsis added.
function cutAtWord(text: string, max: number): string {
  if (text.length <= max) return text;
  const room = cutText(text, max - ELLIPSIS.length);
  const space = room.search(/\s\S*$/);
  const cut = (space > 0 ? room.slice(0, space) : room).replace(/[\s.,;:]+$/, '');
  return `${cut}${ELLIPSIS}`;
}

/** The alt text for a page's text; '' for a page with none. */
export function pageAltText(text: string): string {
  return cleanImageAlt(cutAtWord(text.replace(/\s+/g, ' ').trim(), IMAGE_ALT_MAX));
}

/** A page's text as speaker notes: its lines kept, spaces within a line collapsed, blank lines dropped, at most `max`
 *  characters; '' for a page with none. */
export function pageNotesText(text: string, max: number): string {
  const lines = text
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  return cutAtWord(lines.join('\n'), max);
}

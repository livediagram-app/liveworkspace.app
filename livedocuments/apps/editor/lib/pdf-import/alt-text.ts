// A page's extracted text as its picture's alt text (docs/specs/020-import-export/pdf-import.md "Its words become
// its description"): one line, at most IMAGE_ALT_MAX characters, a longer page cut at a whole word with an ellipsis.

import { cleanImageAlt, IMAGE_ALT_MAX } from '@livedocuments/document';

const ELLIPSIS = '…';

/** The alt text for a page's text; '' for a page with none. */
export function pageAltText(text: string): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  if (flat.length <= IMAGE_ALT_MAX) return cleanImageAlt(flat);
  const room = flat.slice(0, IMAGE_ALT_MAX - ELLIPSIS.length);
  const space = room.lastIndexOf(' ');
  const cut = (space > 0 ? room.slice(0, space) : room).replace(/[\s.,;:]+$/, '');
  return cleanImageAlt(`${cut}${ELLIPSIS}`);
}

// Element ranges in rendered HTML: which tags sit inside which element, for the landmarks and the pictures. Built on
// the tag scanner (html.ts); the renderer's output is well formed, so an unmatched close is ignored.

import { scanTags, type Tag } from './html';

export type Range = {
  tag: Tag;
  /** Index after the element's closing tag (its own end for a void element). */ close: number;
};

/** Every opening tag with its element's end, in document order. */
export function elementRanges(html: string): Range[] {
  const tags = scanTags(html);
  const ranges: Range[] = [];
  const stack: Range[] = [];
  for (const tag of tags) {
    if (tag.closing) {
      // Pop to the nearest open element of the same name; anything left open inside it closes with it.
      for (let i = stack.length - 1; i >= 0; i--) {
        if (stack[i]!.tag.name === tag.name) {
          for (let j = stack.length - 1; j >= i; j--) stack[j]!.close = tag.end;
          stack.length = i;
          break;
        }
      }
      continue;
    }
    const range: Range = { tag, close: tag.end };
    ranges.push(range);
    if (!tag.selfClosing) stack.push(range);
  }
  for (const open of stack) open.close = html.length;
  return ranges;
}

/** The ranges of the elements that carry `data-section`, by section id: the outermost one for each id. */
export function sectionRanges(ranges: readonly Range[]): Map<string, Range> {
  const out = new Map<string, Range>();
  for (const r of ranges) {
    const id = r.tag.attrs.get('data-section');
    if (id && !out.has(id)) out.set(id, r);
  }
  return out;
}

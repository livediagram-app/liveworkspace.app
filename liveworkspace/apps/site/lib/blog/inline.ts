// A guide's inline text (lib/blog/types.ts): plain words with links written `[words](href)` and code written between
// backticks. Read left to right with indexOf, never a regex with repeats, so a long line costs one pass
// (inline.test.ts holds the CPU time).

export type InlinePart = { text: string; href?: string; code?: true };

/** The words, links and code of a line, in order. A `[` or a backtick that starts no whole mark is kept as text. */
export function inlineParts(source: string): InlinePart[] {
  const parts: InlinePart[] = [];
  let text = '';
  let at = 0;
  const flush = () => {
    if (text) parts.push({ text });
    text = '';
  };
  // Each search is kept while the scan is still before what it found, so a line of many `[` or backticks reads each
  // character a bounded number of times: the next `[`, the next backtick, and the next `](` with the `)` after it.
  let link = -1;
  let tick = -1;
  let close = -1;
  let end = -1;
  const LINKLESS = source.length;
  while (at < source.length) {
    if (link < at) link = source.indexOf('[', at);
    if (link < 0) link = LINKLESS;
    if (tick < at) tick = source.indexOf('`', at);
    if (tick < 0) tick = LINKLESS;
    if (link === LINKLESS && tick === LINKLESS) break;
    if (tick < link) {
      const shut = source.indexOf('`', tick + 1);
      // No closing backtick: no later backtick closes either.
      if (shut < 0) {
        tick = LINKLESS;
        continue;
      }
      if (shut === tick + 1) {
        text += source.slice(at, shut + 1);
        at = shut + 1;
        continue;
      }
      text += source.slice(at, tick);
      flush();
      parts.push({ text: source.slice(tick + 1, shut), code: true });
      at = shut + 1;
      continue;
    }
    if (close <= link) {
      close = source.indexOf('](', link + 1);
      end = close < 0 ? -1 : source.indexOf(')', close + 2);
    }
    // No `](` with a `)` after it is left: no later `[` starts a link.
    if (close < 0 || end < 0) {
      link = LINKLESS;
      continue;
    }
    // A `[` nearer the `](` is the one that opens it: this one is text.
    const inner = source.lastIndexOf('[', close - 1);
    if (inner > link) {
      text += source.slice(at, inner);
      at = inner;
      continue;
    }
    const href = source.slice(close + 2, end);
    if (close === link + 1 || !href || href.includes(' ')) {
      text += source.slice(at, link + 1);
      at = link + 1;
      continue;
    }
    text += source.slice(at, link);
    flush();
    parts.push({ text: source.slice(link + 1, close), href });
    at = end + 1;
  }
  text += source.slice(at);
  flush();
  return parts;
}

/** A line's words alone, its links' words and code in place: for counting, the feed and the structured data. */
export const plainText = (source: string): string =>
  inlineParts(source)
    .map((part) => part.text)
    .join('');

/** Every link of a line. */
export const inlineLinks = (source: string): string[] =>
  inlineParts(source).flatMap((part) => (part.href ? [part.href] : []));

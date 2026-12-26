// A page link's words as an export draws them (docs/specs/030-knowledgebase/links-and-embeds.md "Page links"). On
// screen the link reads as its page's current title, written by a rule (lib/knowledge/page-link-titles.ts), so no
// text node holds what shows and the browser gives no place for each word. It does give the link's box on each line:
// the title is broken over those boxes as the browser broke it, each word placed along its line.

/** A word (or, right to left, a whole line) and its top left corner on the screen. */
export type PlacedWord = { text: string; left: number; top: number };

const RTL = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]/;
// Text that breaks between any two characters: Chinese, Japanese and Korean.
const WIDE = /[\u1100-\u11ff\u2e80-\u9fff\uac00-\ud7af\uf900-\ufaff\uff00-\uffef]|[\ud840-\ud888]/;

/** The words a computed `content` writes: a CSS string read back, '' for anything else. */
export function cssContentText(content: string): string {
  const quoted = /^"((?:[^"\\]|\\[\s\S])*)"/.exec(content.trim());
  return (quoted?.[1] ?? '').replace(
    /\\(?:([0-9a-f]{1,6})\s?|([\s\S]))/gi,
    (_all, hex: string | undefined, char: string | undefined) =>
      hex ? String.fromCodePoint(parseInt(hex, 16)) : (char ?? ''),
  );
}

const canBreakAt = (chars: readonly string[], i: number): boolean => {
  const before = chars[i - 1] ?? '';
  const after = chars[i] ?? '';
  return before === ' ' || after === ' ' || before === '-' || WIDE.test(before) || WIDE.test(after);
};

/** The title broken into one line for each width: each the most that fits, ending where a line may break, and the
 *  last taking what is left. */
export function titleLines(
  title: string,
  widths: readonly number[],
  widthOf: (words: string) => number,
): string[] {
  let rest = title.replace(/\s+/g, ' ').trim();
  return widths.map((width, line) => {
    const chars = [...rest];
    let end = chars.length;
    if (line < widths.length - 1) {
      let fits = 0;
      while (fits < chars.length && widthOf(chars.slice(0, fits + 1).join('')) <= width + 0.5)
        fits++;
      end = fits;
      while (end > 0 && end < chars.length && !canBreakAt(chars, end)) end--;
      // One long word cut across the lines: as much of it as fits.
      if (end === 0) end = fits;
    }
    rest = chars.slice(end).join('').trimStart();
    return chars.slice(0, end).join('').trimEnd();
  });
}

/** The link's title, word by word, where the browser drew it. `widthOf` measures words on the screen. */
export function pageLinkWords(link: HTMLElement, widthOf: (words: string) => number): PlacedWord[] {
  const title = cssContentText(getComputedStyle(link, '::before').content);
  const boxes = Array.from(link.getClientRects()).filter((r) => r.width > 0.5);
  if (!title || boxes.length === 0) return [];
  const lines = titleLines(
    title,
    boxes.map((r) => r.width),
    widthOf,
  );
  return lines.flatMap((line, i): PlacedWord[] => {
    const box = boxes[i]!;
    // Right to left, the words run the other way: the line whole, which the painter sets.
    if (RTL.test(line)) return [{ text: line, left: box.left, top: box.top }];
    const words = line.split(' ');
    // A justified line's spaces are wider than the font's.
    const slack = words.length > 1 ? (box.width - widthOf(line)) / (words.length - 1) : 0;
    let before = '';
    return words.map((text, n) => {
      const left = box.left + widthOf(before) + slack * n;
      before += `${text} `;
      return { text, left, top: box.top };
    });
  });
}

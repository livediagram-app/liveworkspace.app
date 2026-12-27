// An article's lines broken without its editor (livedocuments/docs/specs/007-editor/flashcards.md "Long stacks stay
// quick", livedocuments/docs/specs/015-api/mcp-server.md §5): a block's text with each character's formatting, the
// lines it breaks into, and a line cut where its formatting changes. Where there is a browser to measure with, each word
// is measured in its own face, size and weight and the lines break as app/article-pages.css breaks them (white-space:
// pre-wrap, overflow-wrap: break-word): at spaces, after a hyphen or a dash inside a word, between the characters of
// Chinese, Japanese and Korean, and a word wider than the line alone at the last character that fits. Without a measure
// each character takes an average advance. Pure: the measuring is the caller's. One copy for livedocuments and
// liveknowledge.
import { textAdvanceEm } from '@liveworkspace/model-core/text-advance';
import { pageOfRun, type ArticleRun } from './article-flow';

// An average glyph's advance as a share of the font size (a bold one a little wider), as the headless renders
// estimate a label (svg-render-primitives' LABEL_ESTIMATE_CHAR_EM).
export const CHAR_EM = 0.52;
export const BOLD_EM = 1.06;
export const MONO = 'Roboto Mono, ui-monospace, monospace';

/** How a character is drawn: bold and italic, and the formatting a run gives it (absent when it has none). */
export type Style = {
  b: boolean;
  i: boolean;
  // Underlined (a link is), struck through.
  u?: true;
  s?: true;
  // Its own colour, and its highlight's. `link` takes the article's accent unless the run has a colour.
  color?: string;
  link?: true;
  hl?: string;
  code?: true;
  // Raised or lowered, a footnote's number raised (`ref`).
  rise?: 'sup' | 'sub' | 'ref';
};
export type Segment = Style & { text: string };

/** A text's advance in px drawn in `font` (a CSS font shorthand), as a canvas's measureText reads it. `wordByWord`
 *  says how the browser fits a line: WebKit adds its words' widths up, word by word; Blink and Gecko measure the line
 *  whole, the kerning between its words counted. The two differ by a fraction of a px, enough to move a word on a
 *  line that only just fits. */
export type ArticleTextMeasure = ((text: string, font: string) => number) & {
  wordByWord?: boolean;
};

/** How a block's characters are drawn: the CSS font for a character's style, and the block's letter spacing in em. */
export type MeasuredSet = { fontOf: (s: Style) => string; px: number; tracking: number };

/** A block's text and the style of each of its UTF-16 units (what the lines index it by). A footnote's reference reads
 *  as its number, `refs` telling the next (given its note and where it stands); `bold` and `italic` are the block's own. */
export function styledText(
  runs: readonly ArticleRun[],
  bold: boolean,
  italic: boolean,
  refs?: (note: string, at: number) => number,
): { text: string; styles: Style[] } {
  let text = '';
  const styles: Style[] = [];
  const add = (part: string, style: Style) => {
    text += part;
    for (let k = 0; k < part.length; k++) styles.push(style);
  };
  for (const r of runs) {
    if (r.fn !== undefined) {
      if (!refs) continue;
      for (let k = 0; k < r.text.length; k++)
        add(String(refs(r.fn, text.length)), { b: false, i: italic, link: true, rise: 'ref' });
      continue;
    }
    const link = r.href !== undefined || pageOfRun(r) !== undefined;
    add(r.text, {
      b: bold || !!r.b,
      i: italic || !!r.i,
      ...(r.u || link ? { u: true as const } : {}),
      ...(r.s ? { s: true as const } : {}),
      ...(r.color ? { color: r.color } : {}),
      ...(link ? { link: true as const } : {}),
      ...(r.hl ? { hl: r.hl } : {}),
      ...(r.code ? { code: true as const } : {}),
      ...(r.sup ? { rise: 'sup' as const } : r.sub ? { rise: 'sub' as const } : {}),
    });
  }
  return { text, styles };
}

const sameStyle = (a: Style, b: Style) =>
  a === b ||
  (a.b === b.b &&
    a.i === b.i &&
    a.u === b.u &&
    a.s === b.s &&
    a.color === b.color &&
    a.link === b.link &&
    a.hl === b.hl &&
    a.code === b.code &&
    a.rise === b.rise);

const PLAIN: Style = { b: false, i: false };

/** A line cut where its style changes: `line` found in the block's text from `from`, and where it ends. */
export function segmentsOf(
  text: string,
  styles: readonly Style[],
  line: string,
  from: number,
): { segments: Segment[]; start: number; end: number } {
  const at = line ? text.indexOf(line, from) : from;
  const start = at < 0 ? from : at;
  const segments: Segment[] = [];
  let last: Style | null = null;
  for (let k = 0; k < line.length; k++) {
    const s = styles[start + k] ?? PLAIN;
    if (last && sameStyle(last, s)) segments[segments.length - 1]!.text += line[k];
    else segments.push({ ...s, text: line[k]! });
    last = s;
  }
  return { segments, start, end: start + line.length };
}

// The first letter of a text that reads one way or the other, as `dir="auto"` finds a block's direction.
const FIRST_LETTER = /\p{L}/u;
const RTL_LETTER =
  /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufeff\u{10800}-\u{10fff}\u{1e800}-\u{1efff}]/u;

/** Whether a block's text runs right to left: its first strong letter says so (`dir="auto"`). */
export function readsRightToLeft(text: string): boolean {
  const first = FIRST_LETTER.exec(text)?.[0];
  return first !== undefined && RTL_LETTER.test(first);
}

// Scripts written with no spaces between words, and emoji: a line breaks between any two of their characters. Each
// fills about an em.
const FULL =
  /[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe6f\uff00-\uff60\uffe0-\uffe6\u{1f300}-\u{1faff}\u{20000}-\u{3fffd}]/u;
// Marks drawn on the character before them, taking no room: combining marks (an emoji's variation selector
// among them), joiners, an emoji's skin tone.
const JOINED = /\p{M}|[\u200b-\u200f\u2060]|\p{Emoji_Modifier}/u;
// What a line never starts with, and never ends with, beside those characters.
const NO_START =
  /[\s、。，．・：；？！ー々ゝゞヽヾ」』】〕〉》〗〙”’…‥ぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮヵヶ）］｝｡｣､,.!?:;)\]}%\u00a0]/u;
const NO_END = /[「『【〔〈《〖〘“‘（［｛｢([{$£¥€￥＄\u00a0]/u;

const charAt = (text: string, at: number): string =>
  at < text.length ? String.fromCodePoint(text.codePointAt(at)!) : '';
const charBefore = (text: string, at: number): string => {
  if (at <= 0) return '';
  const low = text.charCodeAt(at - 1);
  const pair = low >= 0xdc00 && low <= 0xdfff && at > 1;
  return pair ? text.slice(at - 2, at) : text[at - 1]!;
};

/** Whether a cut at `at` would split a character: an emoji's two halves, or a letter from the marks on it. */
function splitsCharacter(text: string, at: number): boolean {
  const code = text.charCodeAt(at);
  // Plain Latin takes no mark: most cuts end here.
  if (code < 0x300) return text.charCodeAt(at - 1) === 0x200d;
  if (code >= 0xdc00 && code <= 0xdfff) return true;
  return text.charCodeAt(at - 1) === 0x200d || JOINED.test(charAt(text, at));
}

/** Whether a line may break at `at`, between two characters with no space there. */
function breaksAt(text: string, at: number): boolean {
  const before = text.charCodeAt(at - 1);
  const after = text.charCodeAt(at);
  // A hyphen inside a word ("well-known", "1990-2020") is a place to break, after it; one that starts a word ("-5")
  // or ends one is not. A dash breaks after it the same way.
  if (before === 0x2d || before === 0x2013 || before === 0x2014) {
    const lead = text.charCodeAt(at - 2);
    return at > 1 && lead !== 0x20 && lead !== 0x0a && lead !== before && after !== before;
  }
  if (before < 0x1100 && after < 0x1100) return false;
  if (splitsCharacter(text, at)) return false;
  const next = charAt(text, at);
  const prev = charBefore(text, at);
  // Marks joined to an emoji or an ideograph break as it does.
  const full = FULL.test(next) || FULL.test(prev) || JOINED.test(prev);
  return full && !NO_START.test(next) && !NO_END.test(prev);
}

// A line may run this far past its width and still fit: the browser lays out in fractional px, the canvas measures
// them, and a sum of words can round a hair over a line the browser keeps.
const FIT_SLACK_PX = 0.01;

// The lines `text` breaks into at `width` px, `advance(from, to)` the width of that stretch of it. The spaces a line
// breaks at are dropped; those inside it, and those opening a paragraph, are kept as typed.
function wrapBy(
  text: string,
  width: number,
  advance: (from: number, to: number) => number,
  wordByWord: boolean,
): string[] {
  const out: string[] = [];
  let offset = 0;
  for (const para of text.split('\n')) {
    const paraEnd = offset + para.length;
    // Where the line starts and ends in `text`; empty until its first word.
    let lineStart = offset;
    let lineEnd = offset;
    let lineW = 0;
    let i = offset;
    let opening = true;
    while (i < paraEnd) {
      let word = i;
      while (word < paraEnd && text.charCodeAt(word) === 0x20) word++;
      if (word === paraEnd) break;
      // The next piece: a word, or its part up to a place inside it a line may break. The spaces opening a paragraph
      // are its first word's own.
      const from = opening ? offset : word;
      opening = false;
      let end = word + 1;
      while (end < paraEnd && text.charCodeAt(end) !== 0x20 && !breaksAt(text, end)) end++;
      const empty = lineEnd === lineStart;
      const withPiece = empty
        ? 0
        : wordByWord
          ? lineW + (word > lineEnd ? advance(lineEnd, word) : 0) + advance(word, end)
          : advance(lineStart, end);
      if (!empty && withPiece <= width + FIT_SLACK_PX) {
        lineW = withPiece;
      } else {
        if (!empty) out.push(text.slice(lineStart, lineEnd));
        lineStart = from;
        lineW = advance(from, end);
      }
      lineEnd = end;
      // A piece wider than a line alone breaks at the last character that fits (overflow-wrap: break-word).
      while (lineW > width + FIT_SLACK_PX && lineEnd - lineStart > 1) {
        let cut = lineStart;
        let w = 0;
        while (cut < lineEnd) {
          let next = cut + 1;
          while (next < lineEnd && splitsCharacter(text, next)) next++;
          const more = w + advance(cut, next);
          if (cut > lineStart && (more > width + FIT_SLACK_PX || next === lineEnd)) break;
          w = more;
          cut = next;
        }
        if (cut >= lineEnd) break;
        out.push(text.slice(lineStart, cut));
        const taken = cut - lineStart;
        lineStart = cut;
        // Measuring the whole rest of a 50,000-character word after every cut made the break quadratic: a prefix of
        // the rest twice the cut's length already wider than the line says it breaks again. The rest is measured
        // whole only once it is that short, or when the prefix fits (a measure that narrows a longer text).
        const probe = Math.min(lineEnd, lineStart + 2 * taken + 2);
        lineW = advance(lineStart, probe);
        if (probe < lineEnd && lineW <= width + FIT_SLACK_PX) lineW = advance(lineStart, lineEnd);
      }
      i = end;
    }
    out.push(text.slice(lineStart, lineEnd));
    offset = paraEnd + 1;
  }
  return out;
}

/** The lines `text` breaks into at `width` px, each character drawn in its style (`styles`, one per UTF-16 unit). */
export function wrapMeasured(
  text: string,
  styles: readonly Style[],
  width: number,
  set: MeasuredSet,
  measure: ArticleTextMeasure,
): string[] {
  return wrapBy(text, width, advanceOf(text, styles, set, measure), measure.wordByWord === true);
}

// The advance of text.slice(from, to), each stretch of one style measured in its own face.
function advanceOf(
  text: string,
  styles: readonly Style[],
  set: MeasuredSet,
  measure: ArticleTextMeasure,
): (from: number, to: number) => number {
  return (from, to) => {
    let w = 0;
    let start = from;
    for (let k = from + 1; k <= to; k++) {
      const a = styles[start] ?? PLAIN;
      if (k < to && sameStyle(a, styles[k] ?? PLAIN)) continue;
      w += measure(text.slice(start, k), set.fontOf(a));
      start = k;
    }
    return w + set.tracking * set.px * (to - from);
  };
}

/** A text's width in px without a browser to measure it: an average glyph a character, a full em for an ideograph or
 *  an emoji, nothing for a mark on the character before it. */
export function estimatedWidth(text: string, px: number, bold: boolean): number {
  let em = 0;
  for (const ch of text) em += charEm(ch);
  return em * px * (bold ? BOLD_EM : 1);
}

const charEm = (ch: string): number =>
  ch < '\u0300' ? CHAR_EM : FULL.test(ch) && !JOINED.test(ch) ? 1 : JOINED.test(ch) ? 0 : CHAR_EM;

/** A text's width as it is likely drawn, where something sits behind part of a line (a highlight): each Latin letter at
 *  its own share of an em (a narrow `i`, a wide `m`), any other character as `estimatedWidth` has it. */
export function drawnWidth(text: string, px: number, bold: boolean): number {
  let em = 0;
  for (const ch of text) em += ch < '\u0250' ? textAdvanceEm(ch) * SNUG : charEm(ch);
  return em * px * (bold ? BOLD_EM : 1);
}
// textAdvanceEm rounds its letters up a touch, to keep what follows clear; over a line that adds up.
const SNUG = 0.98;

/** The lines a text breaks into at `width` px, each character an average glyph wide. */
export function wrapEstimated(text: string, width: number, px: number, bold: boolean): string[] {
  // Where each UTF-16 unit starts, in px, so any stretch is one subtraction.
  const unit = px * (bold ? BOLD_EM : 1);
  const at = new Float64Array(text.length + 1);
  let k = 0;
  let w = 0;
  for (const ch of text) {
    w += charEm(ch) * unit;
    for (let u = 0; u < ch.length; u++) at[++k] = w;
  }
  return wrapBy(text, width, (from, to) => at[to]! - at[from]!, true);
}

/** A tab in code opened to the next eighth column, as the browser draws it (`tab-size` 8). */
export const withTabsOpen = (code: string): string =>
  !code.includes('\t')
    ? code
    : code
        .split('\n')
        .map((l) => {
          let out = '';
          for (const ch of l) out += ch === '\t' ? ' '.repeat(8 - (out.length % 8)) : ch;
          return out;
        })
        .join('\n');

/** Placed lines in runs that share a page. */
export function partsOf<T extends { at: number }>(placed: readonly T[]): T[][] {
  const out: T[][] = [];
  for (const l of placed) {
    const last = out.at(-1);
    if (last && last[0]!.at === l.at) last.push(l);
    else out.push([l]);
  }
  return out;
}

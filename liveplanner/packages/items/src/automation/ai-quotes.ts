// Automations: the words a summary or reply puts in quotation marks, checked against the card's own text
// (docs/specs/026-plan/automations.md "Quoted words are checked"; blueprint automations.md "Summarise Card's quoted
// words checked"). On 2026-12-24 a reply told a real user to turn on 'Draw as Shape' where the card said "Drop as
// Shape" (Work Tracker 2008). One left-to-right pass over the text's code points, each neighbour of a quotation mark
// classed by a one-character test (no regular expression reads the text, so a hostile answer costs linear time).
// Straight and curly, single and double marks are alike; an apostrophe inside or after a word never opens a quote.
// Pure.

// The most of a text read: an answer is at most 300 tokens (a summary 600 characters), a card as sent at most about
// 21,000 characters.
export const QUOTE_READ_MAX = 4_000;
export const QUOTE_SOURCE_MAX = 40_000;
// The most of a quote the Audit Trail says back.
export const QUOTE_SHOWN_MAX = 60;

type Kind = 'single' | 'double';

const MARKS: ReadonlyMap<string, Kind> = new Map<string, Kind>([
  ["'", 'single'],
  ['\u2018', 'single'], // ‘
  ['\u2019', 'single'], // ’
  ['\u201a', 'single'], // ‚
  ['\u201b', 'single'], // ‛
  ['"', 'double'],
  ['\u201c', 'double'], // “
  ['\u201d', 'double'], // ”
  ['\u201e', 'double'], // „
  ['\u201f', 'double'], // ‟
  ['\u00ab', 'double'], // «
  ['\u00bb', 'double'], // »
  ['\u2039', 'double'], // ‹
  ['\u203a', 'double'], // ›
]);

// Guillemets may have a space inside them (« Drop as Shape »).
const GUILLEMETS = new Set(['\u00ab', '\u00bb', '\u2039', '\u203a']);

const WORDISH = /^[\p{L}\p{M}\p{N}]$/u;
const SPACE = /^\s$/u;
const isWordish = (ch: string | undefined): boolean => ch !== undefined && WORDISH.test(ch);

// Scripts written with no space between words, or with endings joined on (Korean): first and last code point. A
// letter of one is a word of its own here, so a name in quotation marks is told with letters either side of it
// (点击'导出'按钮) and found inside a longer run (导出按钮).
const UNSPACED: readonly (readonly [number, number])[] = [
  [0x0e00, 0x0fff], // Thai, Lao, Tibetan
  [0x1000, 0x109f], // Burmese
  [0x1100, 0x11ff], // Korean
  [0x1780, 0x17ff], // Khmer
  [0x3005, 0x3007], // Chinese and Japanese marks
  [0x3040, 0x9fff], // Japanese, Korean, Chinese
  [0xac00, 0xd7ff], // Korean
  [0xf900, 0xfaff], // Chinese
  [0xff66, 0xffdc], // half-width Japanese and Korean
  [0x20000, 0x3ffff], // Chinese
];
const isUnspaced = (ch: string): boolean => {
  const c = ch.codePointAt(0)!;
  return c >= 0x0e00 && UNSPACED.some(([from, to]) => c >= from && c <= to);
};
// Whether a quotation mark beside `ch` touches a word, as an apostrophe does.
const joins = (ch: string | undefined): boolean => isWordish(ch) && !isUnspaced(ch!);
const isSpace = (ch: string | undefined): boolean => ch !== undefined && SPACE.test(ch);

/** The inner text of each quote in `text`, trimmed, in the order they close. An empty quote, and one still open at a
 *  line break or at the end, is left out. */
export function quotedPhrases(text: string): string[] {
  const chars = Array.from(text.slice(0, QUOTE_READ_MAX));
  const open: Record<Kind, number> = { single: -1, double: -1 };
  const out: string[] = [];
  for (let i = 0; i < chars.length; i += 1) {
    const ch = chars[i]!;
    if (ch === '\n' || ch === '\r') {
      open.single = -1;
      open.double = -1;
      continue;
    }
    const kind = MARKS.get(ch);
    if (kind === undefined) continue;
    const before = chars[i - 1];
    const after = chars[i + 1];
    const loose = GUILLEMETS.has(ch);
    if (open[kind] >= 0) {
      if ((loose || (before !== undefined && !isSpace(before))) && !joins(after)) {
        const inner = chars.slice(open[kind], i).join('').trim();
        if (inner !== '') out.push(inner);
        open[kind] = -1;
      } else if (kind === 'single' && !isWordish(before) && isWordish(after)) {
        // A single mark that can only open: the one before it was an apostrophe at a word's start ('s avonds, the
        // '90s), never a quote.
        open.single = i + 1;
      }
      continue;
    }
    if (!joins(before) && after !== undefined && (loose || !isSpace(after))) open[kind] = i + 1;
  }
  return out;
}

// The text as compared: its words (runs of letters and digits) folded to lower case, one space between each.
// Quotation marks and apostrophes join what is either side of them (don't is dont, both sides alike); any other
// character, punctuation or a space, only parts words. A letter of a script written without spaces is a word alone.
// An accent typed apart from its letter (as macOS may) is the same letter.
function plain(text: string): string {
  let out = '';
  let parted = false;
  let unspaced = false;
  for (const ch of text.normalize('NFC')) {
    if (MARKS.has(ch)) continue;
    if (!isWordish(ch)) {
      parted = out !== '';
      continue;
    }
    const alone = isUnspaced(ch);
    if (parted || (out !== '' && (alone || unspaced))) out += ' ';
    parted = false;
    unspaced = alone;
    out += ch.toLowerCase();
  }
  return out;
}

/** The first quote in `answer` whose words `source` doesn't have word for word, in the same order (case, spaces,
 *  punctuation and the marks aside), as the answer wrote it; null when every quote is there. A quote of no letters or
 *  digits is skipped. */
export function quoteMiss(answer: string, source: string): string | null {
  const phrases = quotedPhrases(answer);
  if (phrases.length === 0) return null;
  // Spaces about each, so a hit starts and ends on a word's edge: one search a quote.
  const hay = ` ${plain(source.slice(0, QUOTE_SOURCE_MAX))} `;
  for (const phrase of phrases) {
    const words = plain(phrase);
    if (words !== '' && !hay.includes(` ${words} `)) return phrase;
  }
  return null;
}

// What a finished sentence ends on, with any closing mark after it.
const SENTENCE_ENDS = new Set([
  '.',
  '!',
  '?',
  '\u2026',
  '\u3002',
  '\uff01',
  '\uff1f',
  ')',
  ...MARKS.keys(),
]);

/** Whether `answer` stopped where a quotation mark opened: the model wrote a straight double quotation mark unescaped,
 *  which ended its JSON string, so the answer ends on the space before it ("...turn on the "). A finished sentence with
 *  a space or line break after it is whole. */
export function cutAtQuote(answer: string): boolean {
  const said = answer.trimEnd();
  return said !== '' && said !== answer && !SENTENCE_ENDS.has(said.at(-1)!);
}

/** The step's failure after a second answer cut at a quotation mark. */
export const AI_CUT_AT_QUOTE = "The AI's answer stopped short where a quotation mark opened";

/** The step's failure after a second misquote, as the Audit Trail says it. */
export function aiMisquoted(quote: string): string {
  const chars = Array.from(quote);
  const shown =
    chars.length <= QUOTE_SHOWN_MAX
      ? quote
      : `${chars
          .slice(0, QUOTE_SHOWN_MAX - 1)
          .join('')
          .trimEnd()}…`;
  return `The AI quoted "${shown}", which the card doesn't say word for word`;
}

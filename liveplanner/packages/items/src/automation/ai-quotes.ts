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
      if ((loose || (before !== undefined && !isSpace(before))) && !isWordish(after)) {
        const inner = chars.slice(open[kind], i).join('').trim();
        if (inner !== '') out.push(inner);
        open[kind] = -1;
      }
      continue;
    }
    if (!isWordish(before) && after !== undefined && (loose || !isSpace(after))) open[kind] = i + 1;
  }
  return out;
}

// The text as compared: its words (runs of letters and digits) folded to lower case, one space between each.
// Quotation marks and apostrophes join what is either side of them (don't is dont, both sides alike); any other
// character, punctuation or a space, only parts words.
function plain(text: string): string {
  let out = '';
  let parted = false;
  for (const ch of text) {
    if (MARKS.has(ch)) continue;
    if (!isWordish(ch)) {
      parted = out !== '';
      continue;
    }
    if (parted) out += ' ';
    parted = false;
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

/** Whether `answer` stopped where a quotation mark opened: the model wrote a straight double quotation mark unescaped,
 *  which ended its JSON string, so the answer ends on the space before it ("...turn on the "). */
export function cutAtQuote(answer: string): boolean {
  const last = answer.at(-1);
  return isSpace(last) && answer.trim() !== '';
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

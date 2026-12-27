// A line's width in ems, estimated per character from the class it falls in (narrow, wide, capital, digit), for an
// export that places text side by side with no DOM to measure it. A flat average per character runs short on wide
// letters ("Home" at 0.51 em each is 2.0 em, Inter draws it near 2.7), so labels placed one after another overlapped.
// Erring wide only spends a little more room. Pure.

// Inter's advances, rounded up a touch, by character class.
const NARROW = new Set([...`ijl|!.,:;'"`]);
const SEMI_NARROW = new Set([...'frt()[]{}/\\-']);
const WIDE = new Set([...'mw']);
const WIDE_CAPS = new Set([...'MW']);
// Signs drawn near a full em: at the common 0.62 a figure such as "92%" was estimated narrower than its words, so its
// box broke it in two.
const FULL_SIGNS = new Set([...'%‰@—…→←▲▼✓']);
const WIDE_SIGNS = new Set([...'+=×÷€±<>~']);
// Hangul, kana, ideographs, full-width forms and emoji each fill about an em.
const FULL_SCRIPT =
  /[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe6f\uff00-\uff60\uffe0-\uffe6\u{1f300}-\u{1faff}\u{20000}-\u{3fffd}]/u;
const EM = {
  narrow: 0.27,
  semiNarrow: 0.38,
  space: 0.28,
  lower: 0.6,
  wide: 0.88,
  capital: 0.74,
  capitalNarrow: 0.3,
  wideCapital: 0.98,
  digit: 0.62,
  fullSign: 1.02,
  wideSign: 0.68,
  other: 0.62,
} as const;

function charEm(ch: string): number {
  if (ch === ' ') return EM.space;
  if (NARROW.has(ch)) return EM.narrow;
  if (SEMI_NARROW.has(ch)) return EM.semiNarrow;
  if (WIDE.has(ch)) return EM.wide;
  if (WIDE_CAPS.has(ch)) return EM.wideCapital;
  if (ch === 'I') return EM.capitalNarrow;
  if (ch >= 'A' && ch <= 'Z') return EM.capital;
  if (ch >= 'a' && ch <= 'z') return EM.lower;
  if (ch >= '0' && ch <= '9') return EM.digit;
  if (FULL_SIGNS.has(ch)) return EM.fullSign;
  if (WIDE_SIGNS.has(ch)) return EM.wideSign;
  return ch > '\u10ff' && FULL_SCRIPT.test(ch) ? EM.fullSign : EM.other;
}

/** The estimated width of `text` on one line, in ems of its font size. */
export function textAdvanceEm(text: string): number {
  let em = 0;
  for (const ch of text) em += charEm(ch);
  return em;
}

// A bold glyph's advance as a share of a regular one's, as the headless renders widen a bold label's estimate.
export const BOLD_EM = 1.06;

// Word's Insert › Symbol characters (`w:sym`) as the characters they show (livedocuments/docs/specs/020-import-export/
// office-import.md "Word becomes an article"). The element names a font and a place in it: in a symbol font (Symbol,
// Wingdings) that place is the font's own drawing, held at U+F000 plus its code, and means nothing in any other font.
import type { XmlElement } from './xml';

/** A run of a font's codes from `from`, one character each; a space stands for a code with no close character. */
type Stretch = readonly [from: number, chars: string];

const SYMBOL: readonly Stretch[] = [
  [0x21, '!∀#∃%&∋()∗+,−./0123456789:;<=>?≅ΑΒΧΔΕΦΓΗΙϑΚΛΜΝΟΠΘΡΣΤΥςΩΞΨΖ[∴]⊥_‾'],
  [0x61, 'αβχδεφγηιϕκλμνοπθρστυϖωξψζ{|}∼'],
  [0xa0, '€ϒ′≤⁄∞ƒ♣♦♥♠↔←↑→↓°±″≥×∝∂•÷≠≡≈…│─↵ℵℑℜ℘⊗⊕∅∩∪⊃⊇⊄⊂⊆∈∉∠∇®©™∏√⋅¬∧∨⇔⇐⇑⇒⇓◊〈®©™∑'],
  [0xf1, '〉∫'],
];
const WINGDINGS: readonly Stretch[] = [
  [0x21, '✏✂'],
  [0x28, '☎✆✉'],
  [0x36, '⌛⌨'],
  [0x3e, '✇✍'],
  [0x41, '✌'],
  [0x45, '☜☞☝☟'],
  [0x4a, '☺😐☹💣☠⚐'],
  [0x51, '✈☼'],
  [0x54, '❄'],
  [0x56, '✞'],
  [0x58, '✠✡☪☯ॐ☸♈♉♊♋♌♍♎♏♐♑♒♓'],
  [0x6c, '●❍■□'],
  [0x71, '❑❒⬧⧫◆❖⬥⌧'],
  [0x7a, '⌘❀✿❝❞'],
  [0x80, '⓪①②③④⑤⑥⑦⑧⑨⑩⓿❶❷❸❹❺❻❼❽❾❿'],
  [0x9f, '•'],
  // The empty box beside the ticked ones at 0xFD and 0xFE: a checklist's.
  [0xa7, '▪☐'],
  [0xaa, '✦★✶'],
  [0xae, '✹'],
  [0xb5, '✪✰'],
  [0xd5, '⌫⌦'],
  [0xd8, '➢'],
  [0xdf, '←→↑↓↖↗↙↘'],
  [0xe8, '➔'],
  [0xef, '⇦⇨⇧⇩'],
  [0xfb, '✗✓☒☑'],
];
const WINGDINGS_2: readonly Stretch[] = [
  [0x4f, '✗✓☒☑'],
  [0xa3, '☐'],
];

const table = (stretches: readonly Stretch[]): ReadonlyMap<number, string> =>
  new Map(
    stretches.flatMap(([from, chars]) =>
      Array.from(chars, (c, i) => [from + i, c] as const).filter(([, c]) => c !== ' '),
    ),
  );
const FONTS: ReadonlyMap<string, ReadonlyMap<number, string>> = new Map([
  ['symbol', table(SYMBOL)],
  ['wingdings', table(WINGDINGS)],
  ['wingdings 2', table(WINGDINGS_2)],
]);

const fontNamed = (face: string | undefined) => FONTS.get((face ?? '').trim().toLowerCase());
const PRIVATE_CODES = /[\uf000-\uf0ff]/;

/** The character a `w:sym` shows, or null for a symbol font's drawing no character stands for. A place outside the
 *  symbol fonts' own range (U+F000 to U+F0FF) is the character itself, whatever the font. */
export function symbolText(sym: XmlElement): string | null {
  const hex = sym.attrs['w:char'] ?? '';
  if (!/^[0-9a-f]{1,6}$/i.test(hex)) return null;
  const code = Number.parseInt(hex, 16);
  const font = fontNamed(sym.attrs['w:font']);
  // Some writers leave the font's code bare (`w:char="B7"`), so a font known here reads both.
  if (font && (code < 0x100 || (code >= 0xf000 && code <= 0xf0ff)))
    return font.get(code & 0xff) ?? null;
  const surrogate = code >= 0xd800 && code <= 0xdfff;
  const privateUse = code >= 0xe000 && code <= 0xf8ff;
  if (code < 0x20 || surrogate || privateUse || code > 0x10ffff) return null;
  return String.fromCodePoint(code);
}

// The faces AutoCorrect puts beside a run's own (`a:sym`): its arrow, and its J, K and L faces.
const SMILEYS = /^\s*[JKL]\s*$/;
const HIGH_CODES = /^[\s\u00a1-\u00ff]+$/;

/** A run's typed text as the characters it shows, where its font draws symbols: a font's code sits in the text bare
 *  (Wingdings' tick is `ü`) or at U+F000 plus it. `face` is the run's own font, every character of which is read
 *  through it. `beside` is a PowerPoint run's `a:sym`, which words can keep after the symbol was typed: a bare code
 *  is read through it only in a run that is nothing else (PowerPoint's own arrow is `à`). `left` counts the drawings
 *  no character stands for, left out. */
export function symbolRunText(
  text: string,
  face: string | undefined,
  beside?: string,
): { text: string; left: number } {
  const own = fontNamed(face);
  const font = own ?? fontNamed(beside);
  if (!font && !PRIVATE_CODES.test(text)) return { text, left: 0 };
  const bare = !!own || HIGH_CODES.test(text) || SMILEYS.test(text);
  let out = '';
  let left = 0;
  for (const char of text) {
    const code = char.codePointAt(0)!;
    const coded = code >= 0xf000 && code <= 0xf0ff;
    // A no-break space is a space in every font.
    const shown = coded || (bare && code < 0x100 && code !== 0xa0) ? font?.get(code & 0xff) : char;
    if (shown !== undefined) out += shown;
    else if (coded) left += 1;
    else out += char;
  }
  return { text: out, left };
}

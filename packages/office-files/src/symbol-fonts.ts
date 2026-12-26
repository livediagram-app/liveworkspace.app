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

/** The character a `w:sym` shows, or null for a symbol font's drawing no character stands for. A place outside the
 *  symbol fonts' own range (U+F000 to U+F0FF) is the character itself, whatever the font. */
export function symbolText(sym: XmlElement): string | null {
  const hex = sym.attrs['w:char'] ?? '';
  if (!/^[0-9a-f]{1,6}$/i.test(hex)) return null;
  const code = Number.parseInt(hex, 16);
  const font = FONTS.get((sym.attrs['w:font'] ?? '').trim().toLowerCase());
  // Some writers leave the font's code bare (`w:char="B7"`), so a font known here reads both.
  if (font && (code < 0x100 || (code >= 0xf000 && code <= 0xf0ff)))
    return font.get(code & 0xff) ?? null;
  const surrogate = code >= 0xd800 && code <= 0xdfff;
  const privateUse = code >= 0xe000 && code <= 0xf8ff;
  if (code < 0x20 || surrogate || privateUse || code > 0x10ffff) return null;
  return String.fromCodePoint(code);
}

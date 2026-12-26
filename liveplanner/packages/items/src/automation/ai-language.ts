// Automations: what language a text is in, for checking Summarise Card's answer (docs/specs/026-plan/automations.md
// "The language is checked"; blueprint automations.md "Summarise Card as a reply, its language checked, longer
// fields"). A small fixed check, no model and no service: one left-to-right pass over the text, each code point
// classed by its range (no regular expression reads the text, so a hostile answer costs linear time), letters
// counted per script and Latin words looked up among each language's common short words. Short, mixed or odd text is
// unsure, and an unsure text never fails a summary. Pure.

/** A language told by its words, or a script told by its letters. */
export type TextLanguage =
  | 'en'
  | 'fr'
  | 'es'
  | 'de'
  | 'it'
  | 'pt'
  | 'nl'
  | 'cyrillic'
  | 'greek'
  | 'arabic'
  | 'hebrew'
  | 'devanagari'
  | 'thai'
  | 'hangul'
  | 'cjk';

type WordLanguage = 'en' | 'fr' | 'es' | 'de' | 'it' | 'pt' | 'nl';
type Script = Exclude<TextLanguage, WordLanguage>;

// The most of a text read: a summary is 600 characters, a card's own text at most about 10,000.
export const LANGUAGE_READ_MAX = 12_000;
// The fewest letters a script needs to be the text's, and the fewest common words a language does.
export const LANGUAGE_MIN_LETTERS = 3;
export const LANGUAGE_MIN_HITS = 3;
// One in this many of the Latin words, at least, must be the common words of a language other than English: a plain
// text's are a third or more, while a language not in the lists (Swedish, Hungarian) only brushes against another's.
// English, whose terse notes hold fewer, needs none: an answer told as English always passes.
export const LANGUAGE_HIT_SHARE = 4;
// One in this many letters in other scripts makes a Latin-script text a mix.
export const LANGUAGE_MIX_SHARE = 10;

// Each language's common short words, lower case. A word English also uses often ("in", "no", "do", "as", "is") is
// left out of the others' lists, so an English text never counts toward them; words two other languages share
// ("de", "que") count for both, and the rest tell them apart.
const WORDS: Readonly<Record<WordLanguage, string>> = {
  en:
    'the and are was were of to it that this with for on not be have has had you your we our they their can will ' +
    'from at by an or but been which when what there would should could its into than then them these those',
  fr:
    'le la les des du une est et pour dans sur avec ce cette ces qui que pas sont au aux ne je vous nous il elle ' +
    'mais ou été très son sa ses leur être avoir fait comme mon votre notre cela ça déjà aussi se de un à où en',
  es:
    'el los las del una es y por para con que se su sus al lo como pero más está son muy este esta hay ya ' +
    'también fue ser desde cuando donde de un la en ha sobre tanto sin entre',
  de:
    'der die das und ist nicht ein eine mit auf für von zu den dem sich auch wird sind es ich sie wir ihr aber ' +
    'oder bei nach noch wie im vom zum zur kann haben wurde',
  it:
    'il lo gli della delle dei è e per con che non una un sono del al nel alla anche come più ma questo questa ' +
    'ci si ha essere stato di',
  pt:
    'o os um uma é e da dos das em na nos para com não que se por mais foi está são também mas como ao pelo ' +
    'pela você isso este esta de',
  nl:
    'de het een en van niet dat op voor met zijn er maar ook als aan bij nog wordt naar deze dit je ze worden ' +
    'heeft hebben',
};

const LANGUAGES = Object.keys(WORDS) as WordLanguage[];

// Each word, the languages it counts toward.
const LOOKUP: ReadonlyMap<string, readonly WordLanguage[]> = (() => {
  const map = new Map<string, WordLanguage[]>();
  for (const language of LANGUAGES)
    for (const word of WORDS[language].split(' '))
      map.set(word, [...(map.get(word) ?? []), language]);
  return map;
})();

// What a code point is: a Latin letter, one of the other scripts' letters, or anything else (a separator).
function scriptOf(c: number): 'latin' | Script | null {
  if ((c >= 0x61 && c <= 0x7a) || (c >= 0x41 && c <= 0x5a)) return 'latin';
  if (c < 0xc0) return null;
  if (c <= 0x24f) return c === 0xd7 || c === 0xf7 ? null : 'latin';
  if (c >= 0x1e00 && c <= 0x1eff) return 'latin';
  if (c >= 0x370 && c <= 0x3ff) return 'greek';
  if (c >= 0x1f00 && c <= 0x1fff) return 'greek';
  if (c >= 0x400 && c <= 0x52f) return 'cyrillic';
  if (c >= 0x591 && c <= 0x5f4) return 'hebrew';
  if ((c >= 0x620 && c <= 0x64a) || (c >= 0x66e && c <= 0x6ff) || (c >= 0x750 && c <= 0x77f))
    return 'arabic';
  if (c >= 0x900 && c <= 0x97f) return 'devanagari';
  if (c >= 0xe00 && c <= 0xe7f) return 'thai';
  if ((c >= 0x1100 && c <= 0x11ff) || (c >= 0x3130 && c <= 0x318f) || (c >= 0xac00 && c <= 0xd7af))
    return 'hangul';
  if ((c >= 0x3040 && c <= 0x30ff) || (c >= 0x3400 && c <= 0x4dbf) || (c >= 0x4e00 && c <= 0x9fff))
    return 'cjk';
  return null;
}

/** The text's language, or null when it is unsure: too short, a mix, no common words, or no letters. */
export function textLanguage(text: string): TextLanguage | null {
  const letters = new Map<'latin' | Script, number>();
  // Each language's common words found, and their weight: a word k languages share counts 1/k toward each, so the
  // words only one language uses tell them apart.
  const hits = new Map<WordLanguage, number>();
  const weight = new Map<WordLanguage, number>();
  let total = 0;
  let words = 0;
  let word = '';
  const flush = () => {
    if (word === '') return;
    words += 1;
    const languages = LOOKUP.get(word) ?? [];
    for (const language of languages) {
      hits.set(language, (hits.get(language) ?? 0) + 1);
      weight.set(language, (weight.get(language) ?? 0) + 1 / languages.length);
    }
    word = '';
  };
  for (const ch of text.slice(0, LANGUAGE_READ_MAX).normalize('NFC')) {
    const script = scriptOf(ch.codePointAt(0)!);
    if (script === null) {
      flush();
      continue;
    }
    total += 1;
    letters.set(script, (letters.get(script) ?? 0) + 1);
    if (script === 'latin') word += ch.toLowerCase();
    else flush();
  }
  flush();
  if (total < LANGUAGE_MIN_LETTERS) return null;
  for (const [script, count] of letters)
    if (script !== 'latin' && count * 2 >= total) return script;
  const latin = letters.get('latin') ?? 0;
  if ((total - latin) * LANGUAGE_MIX_SHARE >= total) return null;
  let best: WordLanguage | null = null;
  let top = 0;
  let next = 0;
  for (const language of LANGUAGES) {
    const n = weight.get(language) ?? 0;
    if (n > top) {
      next = top;
      top = n;
      best = language;
    } else if (n > next) next = n;
  }
  const found = best === null ? 0 : (hits.get(best) ?? 0);
  if (found < LANGUAGE_MIN_HITS || top < next * 2) return null;
  if (best !== 'en' && found * LANGUAGE_HIT_SHARE < words) return null;
  return best;
}

const NAMES: Readonly<Record<TextLanguage, string>> = {
  en: 'English',
  fr: 'French',
  es: 'Spanish',
  de: 'German',
  it: 'Italian',
  pt: 'Portuguese',
  nl: 'Dutch',
  cyrillic: 'Cyrillic script',
  greek: 'Greek',
  arabic: 'Arabic script',
  hebrew: 'Hebrew',
  devanagari: 'Devanagari script',
  thai: 'Thai',
  hangul: 'Korean',
  cjk: 'Chinese or Japanese',
};

/** A language's name, as the Audit Trail and the retry line say it. */
export const languageName = (language: TextLanguage): string => NAMES[language];

/** An answer in a language the card doesn't use: what it was in, and the card's. */
export interface LanguageMiss {
  got: TextLanguage;
  expected: TextLanguage;
}

/** Whether `answer` is in the wrong language for a card whose own text is `card`: null when the card or the answer is
 *  unsure, or the answer is in the card's language or English (the prompt's own fallback). */
export function languageMiss(answer: string, card: string): LanguageMiss | null {
  const expected = textLanguage(card);
  if (expected === null) return null;
  const got = textLanguage(answer);
  if (got === null || got === expected || got === 'en') return null;
  return { got, expected };
}

/** The step's failure after a second miss, as the Audit Trail says it. */
export const aiWrongLanguage = (miss: LanguageMiss): string =>
  `The AI wrote in ${languageName(miss.got)}, not in the card's language (${languageName(miss.expected)})`;

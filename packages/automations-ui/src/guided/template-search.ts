// The suggesting gallery's search (liveworkspace/docs/specs/018-automations/automations.md "A gallery that suggests"):
// a template is found when every word typed starts a word of its name, its sentence, its group, its steps or the
// other words it is known by. Plain words throughout: nothing typed is ever read as a pattern. Pure.

/** The words of a text, lower case, letters and digits alone. */
export function wordsOf(text: string): string[] {
  const out: string[] = [];
  let word = '';
  for (const c of text.toLocaleLowerCase('en')) {
    // An apostrophe is no gap: "aren't" and "arent" are one word.
    if (c === '’' || c === "'") continue;
    if (c.toLocaleUpperCase('en') !== c || (c >= '0' && c <= '9')) word += c;
    else if (word) {
      out.push(word);
      word = '';
    }
  }
  if (word) out.push(word);
  return out;
}

// What people type round the word that matters ("when someone fills in my form").
const FILLER: ReadonlySet<string> = new Set(
  wordsOf(
    'a an and at for from i if in is it me my of on or our the their to us we when with you your',
  ),
);

export interface Searchable {
  id: string;
  /** Everything it may be found by, as `wordsOf` reads it. */
  words: readonly string[];
}

export const searchable = (id: string, texts: readonly string[]): Searchable => ({
  id,
  words: [...new Set(texts.flatMap(wordsOf))],
});

/** The words of what was typed that say something; all of them when none does. */
export function askedWords(query: string): string[] {
  const all = wordsOf(query);
  const said = all.filter((w) => !FILLER.has(w));
  return said.length > 0 ? said : all;
}

/** The ids found, in the list's order. */
export function findTemplates(list: readonly Searchable[], query: string): string[] {
  const asked = askedWords(query);
  if (asked.length === 0) return list.map((t) => t.id);
  return list
    .filter((t) => asked.every((a) => t.words.some((w) => w.startsWith(a))))
    .map((t) => t.id);
}

/** What is said of something typed that the app can't do yet, or null. */
export function cannotYet(query: string, cannot: Readonly<Record<string, string>>): string | null {
  const word = wordsOf(query).find((w) => Object.hasOwn(cannot, w));
  return word === undefined ? null : cannot[word]!;
}

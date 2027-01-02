// What a field suggests as it is typed in (livemanage/docs/specs/006-person/journeys.md "Suggestions"). Plain words against plain
// words: nothing typed is ever made into a pattern.

export type Suggestion = {
  key: string;
  name: string;
  /** Other words it is found by, never shown. */
  words?: string;
};

/** Words in lower case with a space between, accents and punctuation aside. */
const fold = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/\p{M}+/gu, '')
    .toLowerCase()
    .split(/[^\p{L}\p{N}&]+/u)
    .filter(Boolean)
    .join(' ');

type Folded = { name: string; starts: string; other: string; long: number };
const folded = new WeakMap<Suggestion, Folded>();
function foldedOf(option: Suggestion): Folded {
  const known = folded.get(option);
  if (known) return known;
  const name = fold(option.name);
  // A space before every word, so a word's start is found by looking for one.
  const made = {
    name,
    starts: ` ${name}`,
    other: ` ${fold(option.words ?? '')}`,
    long: name.split(' ').length,
  };
  folded.set(option, made);
  return made;
}

/** How well it fits, 0 the best, or null where a word typed isn't in it. */
function fit({ name, starts, other }: Folded, typed: string, words: readonly string[]) {
  if (name.startsWith(typed)) return 0;
  if (words.every((word) => starts.includes(` ${word}`))) return 1;
  if (words.every((word) => starts.includes(` ${word}`) || other.includes(` ${word}`))) return 2;
  return words.every((word) => name.includes(word) || other.includes(` ${word}`)) ? 3 : null;
}

const byName = new Intl.Collator('en', { sensitivity: 'base', numeric: true });

/** What matches `typed`, the first list's before the next's, each name once and the best fit first. With nothing typed
 *  that is all of them, as they come. */
export function suggest<T extends Suggestion>(
  lists: readonly (readonly T[])[],
  typed: string,
): T[] {
  const said = fold(typed);
  const words = [...new Set(said.split(' ').filter(Boolean))];
  // Only marks were typed, which are in no name.
  if (!said && typed.trim()) return [];
  const seen = new Set<string>();
  return lists.flatMap((list) => {
    const fits: { option: T; at: number; long: number }[] = [];
    for (const option of list) {
      const own = foldedOf(option);
      const at = said ? fit(own, said, words) : 0;
      if (at === null || seen.has(own.name)) continue;
      seen.add(own.name);
      // Where every word typed is in the name, the name with the fewest words over is the nearest: Sales Manager before
      // Area Sales Manager.
      fits.push({ option, at, long: at === 1 ? own.long : 0 });
    }
    if (said)
      fits.sort(
        (a, b) => a.at - b.at || a.long - b.long || byName.compare(a.option.name, b.option.name),
      );
    return fits.map(({ option }) => option);
  });
}

/** Nothing, where all that is left is what the field already says. */
export const unlessSaid = <T extends Suggestion>(
  found: readonly T[],
  value: string,
): readonly T[] => (found.length === 1 && found[0]!.name === value.trim() ? [] : found);

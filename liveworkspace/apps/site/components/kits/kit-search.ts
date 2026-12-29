// Choose a Kit's search and categories (liveworkspace/docs/specs/010-site/site.md "Start a Project", "Choose a
// Kit"): every word typed, in any order, against a kit's title, line, category, parts' names and apps; and the
// stretches of a line those words match, for the cards to mark.
import { KIT_CATEGORIES, type Kit, type KitCategory } from '@liveworkspace/index-client';
import { appName } from './kit-words';

/** The chips' choices: All, then the catalogue's categories. */
export type KitCategoryChoice = 'all' | KitCategory;
export const KIT_CATEGORY_CHOICES: readonly KitCategoryChoice[] = ['all', ...KIT_CATEGORIES];
export const categoryLabel = (c: KitCategoryChoice): string => (c === 'all' ? 'All' : c);

/** The words of a search, lower case, none empty. */
export const searchWords = (query: string): string[] =>
  query.toLowerCase().split(/\s+/).filter(Boolean);

// Everything a kit is found by. Its parts are those the page offers, so an app held here is never matched.
const haystack = (kit: Kit): string =>
  [
    kit.title,
    kit.summary,
    kit.category,
    ...kit.parts.flatMap((part) => [part.name, appName(part.app)]),
  ]
    .join(' ')
    .toLowerCase();

/** Whether every word is somewhere in what the kit is found by. */
export const kitMatches = (kit: Kit, words: readonly string[]): boolean => {
  const hay = haystack(kit);
  return words.every((word) => hay.includes(word));
};

/** The kits a search and a category leave, in the catalogue's order. */
export const filterKits = (
  kits: readonly Kit[],
  query: string,
  category: KitCategoryChoice,
): Kit[] => {
  const words = searchWords(query);
  return kits.filter(
    (kit) => (category === 'all' || kit.category === category) && kitMatches(kit, words),
  );
};

/** Each chip's count: the kits of its category the search leaves. */
export const categoryCounts = (
  kits: readonly Kit[],
  query: string,
): Record<KitCategoryChoice, number> =>
  Object.fromEntries(
    KIT_CATEGORY_CHOICES.map((c) => [c, filterKits(kits, query, c).length]),
  ) as Record<KitCategoryChoice, number>;

/** A line cut where the words match: each stretch with whether it matched, in order, together the whole line. */
export function markedStretches(
  text: string,
  words: readonly string[],
): { text: string; hit: boolean }[] {
  if (words.length === 0) return [{ text, hit: false }];
  const lower = text.toLowerCase();
  const hit = new Array<boolean>(text.length).fill(false);
  for (const word of words) {
    for (let at = lower.indexOf(word); at >= 0; at = lower.indexOf(word, at + 1))
      hit.fill(true, at, at + word.length);
  }
  const out: { text: string; hit: boolean }[] = [];
  for (let i = 0; i < text.length; i++) {
    const last = out[out.length - 1];
    if (last && last.hit === hit[i]) last.text += text[i];
    else out.push({ text: text[i]!, hit: hit[i]! });
  }
  return out;
}

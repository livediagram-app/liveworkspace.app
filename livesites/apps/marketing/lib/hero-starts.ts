import type { GalleryTemplate } from './template-gallery';

// The hero's ways in (docs/specs/019-marketing/marketing-site.md "Hero"): its template search and its card fan, over
// the site templates the hero is handed (lib/template-gallery.ts, read on the server). Data and ranking only, with no
// import of the templates themselves, so the hero's client parts stay light and these test without rendering.

/** What the hero's client parts are handed of each template. */
export type HeroTemplate = Pick<
  GalleryTemplate,
  'id' | 'name' | 'label' | 'blurb' | 'category' | 'title' | 'words'
>;

export const toHeroTemplate = ({
  id,
  name,
  label,
  blurb,
  category,
  title,
  words,
}: HeroTemplate): HeroTemplate => ({ id, name, label, blurb, category, title, words });

// How many matches the search lists under its bar.
export const HERO_SEARCH_LIMIT = 5;

/** A query's words: lower case, split on anything but letters and digits. */
export function queryWords(query: string): string[] {
  return query
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .slice(0, 12);
}

const wordsOf = (text: string) => text.toLowerCase().split(/[^\p{L}\p{N}]+/u);

/** How well `t` matches every typed word: 0 when each starts a word of its name, title or what it is for, 1 when some
 *  are found only in its line, category or search words, null when a word is found nowhere. */
function matchRank(t: HeroTemplate, words: readonly string[]): 0 | 1 | null {
  const lead = [t.name, t.title, t.label].flatMap(wordsOf);
  const rest = [t.blurb, t.category, ...t.words].flatMap(wordsOf);
  let rank: 0 | 1 = 0;
  for (const w of words) {
    if (lead.some((x) => x.startsWith(w))) continue;
    if (!rest.some((x) => x.startsWith(w))) return null;
    rank = 1;
  }
  return rank;
}

/** The best matches for a query: a template every typed word names in its name, title or what it is for first, then
 *  one found through its line, category or search words, each run in the given order. */
export function heroSearch(
  templates: readonly HeroTemplate[],
  query: string,
  limit = HERO_SEARCH_LIMIT,
): HeroTemplate[] {
  const words = queryWords(query);
  if (words.length === 0) return [];
  return templates
    .map((t, i) => ({ t, i, rank: matchRank(t, words) }))
    .filter((m) => m.rank !== null)
    .sort((a, b) => a.rank! - b.rank! || a.i - b.i)
    .slice(0, limit)
    .map((m) => m.t);
}

// The fan along the hero's foot (components/HeroFan.tsx): five slots, the Blank Site's card held still in the middle
// (HERO_FAN_START_SLOT), a template in each of the other four. It deals from every site template in a fresh random
// order on each visit, so a visitor keeps seeing something new. The static HTML (no script) shows the opening hand,
// left to right: all four from a laptop's width up, the two beside the middle on a phone.
export const HERO_FAN_SLOTS = 5;
export const HERO_FAN_START_SLOT = 2;
export const HERO_FAN_OPENING: readonly string[] = ['event', 'architect', 'bakery', 'journal'];

/** The template slots, left to right, as slot indexes: every slot but the Blank Site's. */
export const HERO_FAN_TEMPLATE_SLOTS: readonly number[] = Array.from(
  { length: HERO_FAN_SLOTS },
  (_, i) => i,
).filter((i) => i !== HERO_FAN_START_SLOT);

/** `pool` in a random order (Fisher-Yates), from the random source given (Math.random in the page). */
export function shuffleFan(pool: readonly string[], random: () => number): string[] {
  const out = [...pool];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/** The next id to deal from a shuffled `pool` after `from` (an index into it), skipping any already showing. */
export function nextFanId(
  pool: readonly string[],
  shown: readonly string[],
  from: number,
): { id: string; at: number } {
  for (let step = 1; step <= pool.length; step++) {
    const at = (from + step) % pool.length;
    const id = pool[at]!;
    if (!shown.includes(id)) return { id, at };
  }
  return { id: pool[from]!, at: from };
}

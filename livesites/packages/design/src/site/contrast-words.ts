// The contrast check's findings in plain words (docs/specs/030-site/theme-studio.md "Palette"): which section, which
// words, and how far off, the same in Style, `read_site` and `change_site`. Pure.
import { sectionThreadLabel } from './section-threads';
import type { ContrastFail, ContrastPlace } from './site-contrast';
import type { SectionKind, Site } from './types';

/** How many failing pairs an answer names before it only counts the rest. */
export const CONTRAST_NAMED = 3;
const WORDS_MAX = 40;

/** "4.5:1", rounded down, so a ratio that fails never reads as one that passes. */
export const ratioWords = (r: number) => `${(Math.floor(r * 10) / 10).toFixed(1)}:1`;

const cut = (s: string) => {
  const one = s.replace(/\s+/g, ' ').trim();
  return one.length > WORDS_MAX ? `${one.slice(0, WORDS_MAX - 1).trimEnd()}…` : one;
};

/** A place in words: `“Since 1974” in the Hero on Home`. `kindLabel` names a section's kind. */
export function placeWords(
  site: Site,
  place: ContrastPlace,
  kindLabel: (kind: SectionKind) => string,
): string {
  const what =
    place.words === null ? 'The icon' : place.words ? `“${cut(place.words)}”` : 'The page links';
  return `${what} in the ${sectionThreadLabel(site, place.section, kindLabel(place.section.kind))}`;
}

/** A failing pair in words: what it is, and where else it is. */
export function failWords(
  site: Site,
  fail: ContrastFail,
  kindLabel: (kind: SectionKind) => string,
): { what: string; more: number } {
  const [first] = fail.places;
  const dark = fail.scheme === 'dark' ? ' in the dark' : '';
  if (!first) return { what: `${fail.pair!.label}${dark}`, more: 0 };
  const where = placeWords(site, first, kindLabel);
  return {
    what: `${fail.pair ? `${fail.pair.label}: ` : ''}${where}${dark}`,
    more: fail.places.length - 1,
  };
}

/** The failing pairs as an agent reads them, the worst few and then a count: each with its place, its ratio, the ids
 *  set_node takes and how many more share its colours. */
export function contrastLines(
  site: Site,
  fails: readonly ContrastFail[],
  kindLabel: (kind: SectionKind) => string,
): string[] {
  const out = fails.slice(0, CONTRAST_NAMED).map((fail) => {
    const { what, more } = failWords(site, fail, kindLabel);
    const [first] = fail.places;
    const ids = first ? `, section ${first.section.id} node ${first.node.id}` : '';
    const others = more > 0 ? `, and ${more} more in the same colours` : '';
    return `${what} is ${ratioWords(fail.ratio)} (needs ${fail.min}:1)${ids}${others}`;
  });
  const rest = fails.length - out.length;
  if (rest > 0)
    out.push(`${rest} more colour ${rest === 1 ? 'pair is' : 'pairs are'} hard to read`);
  return out;
}

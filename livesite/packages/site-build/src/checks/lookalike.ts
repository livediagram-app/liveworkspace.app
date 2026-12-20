// Whether a free address looks like another company's (docs/specs/040-publishing/abuse.md "Names that look like
// someone else's"): read with hyphens dropped and digits that stand for letters read as letters, it contains a brand
// next to a bait word, or is a brand alone. Pure.

import { BAIT_WORDS, BRAND_NAMES } from './brand-names';

const LEET: Record<string, string> = { '0': 'o', '1': 'l', '3': 'e', '4': 'a', '5': 's', '7': 't' };

/** The name as a phisher hopes it reads: lower case, no hyphens, `0` as o, `1` as l, and so on. */
export function readAsLetters(name: string): string {
  return name
    .toLowerCase()
    .replace(/-/g, '')
    .replace(/[013457]/g, (d) => LEET[d]!);
}

/** `1` also stands for i (`paypa1`, `s1gnin`): both readings are tried. */
function readings(name: string): string[] {
  const l = readAsLetters(name);
  const i = name
    .toLowerCase()
    .replace(/-/g, '')
    .replace(/1/g, 'i')
    .replace(/[03457]/g, (d) => LEET[d]!);
  return l === i ? [l] : [l, i];
}

/** The brand a name impersonates, or null. Short brands (3 letters or fewer) count only as a whole word, so
 *  `groups` is not `ups` and `metal` is not `meta`. */
export function lookalikeBrand(name: string): string | null {
  const words = name.toLowerCase().split('-').map(readAsLetters);
  for (const text of readings(name)) {
    for (const brand of BRAND_NAMES) {
      const whole = words.includes(brand);
      const inside = brand.length > 4 && text.includes(brand);
      if (!whole && !inside) continue;
      if (text === brand) return brand;
      const rest = text.replace(brand, '');
      if (BAIT_WORDS.some((w) => rest.includes(w))) return brand;
    }
  }
  return null;
}

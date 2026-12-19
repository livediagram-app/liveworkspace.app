// The Brands category's synchronous surface (docs/specs/010-palette/brand-icons.md): its groups and a search over the
// loaded marks. The marks themselves load as a chunk of their own (icon-registry's ensureBrandIcons); nothing here
// imports them statically. A Brands mark places as the same icon element a Technology mark does, so placing,
// drawing and exporting one go through tech-icons.ts and the Technology render path.

import {
  BRAND_GROUPS,
  brandGroupWords,
  paletteRank,
  type BrandGroup,
  type BrandIconDef,
} from '@liveworkspace/icons';
import { getLoadedBrandIconCatalog } from './icon-registry';

export {
  BRAND_GROUPS,
  isBrandIconId,
  type BrandGroup,
  type BrandIconDef,
} from '@liveworkspace/icons';

// A group's name and the words it was once named by ("knowledge", "meetings", "support", "commerce"), built once.
const GROUP_WORDS = Object.fromEntries(
  BRAND_GROUPS.map((g) => [g.id, brandGroupWords(g.id)]),
) as Record<BrandGroup, string>;

/** A Brands tile's name ("Add Jira Logo"; its caption stays "Jira"): the word keeps a mark from sharing a name with
 *  an element type, Square the payments brand beside the Square shape (docs/specs/010-palette/brand-icons.md). */
export function brandTileLabel(name: string): string {
  return `Add ${name} Logo`;
}

/** What a Brands mark is found by beyond its name: its aliases ("JIRA", "G Suite"), what it is for, its group's words, and
 *  the category's own names, so "brands" lists them all. */
export function brandSearchKeywords(b: BrandIconDef): string {
  return `${b.aliases} ${b.keywords} ${GROUP_WORDS[b.group]} ${b.id} brand brands logo`.toLowerCase();
}

/** The loaded marks of one group (or all), and for a query only those it matches, best first. Empty until the chunk
 *  lands: a caller subscribes with useBrandIcons and re-runs when it does. */
export function searchBrandIcons(query: string, group: BrandGroup | 'all' = 'all'): BrandIconDef[] {
  const catalog = getLoadedBrandIconCatalog();
  const base = group === 'all' ? catalog : catalog.filter((b) => b.group === group);
  const q = query.trim();
  if (!q) return base;
  return base
    .map((b, i) => ({
      b,
      i,
      rank: paletteRank(q, { name: b.label, keywords: brandSearchKeywords(b) }),
    }))
    .filter((r) => r.rank < 4)
    .sort((x, y) => x.rank - y.rank || x.i - y.i)
    .map((r) => r.b);
}

// What Start a Site offers (docs/specs/004-interface-design/site-editor.md "Start a Site"): its rail of groups, the cards
// each holds and the search across them, for the shared start panel (createStartPanel) to draw. Recommended (the first
// template of each category), Start Fresh (Blank Site, Describe It, From a livedesign Wireframe), then one group a
// category, in the catalogue's order. Drawn from the catalogue, so a new template joins its category with no change
// here. Pure: the panel draws what these return.
import {
  SITE_TEMPLATE_CATEGORIES,
  siteTemplateCategoryId,
  type SiteTemplate,
} from '@livesites/templates/site';
import { matchesTemplate, templateRank } from './template-filter';

export const RECOMMENDED_GROUP = 'recommended';
export const START_FRESH_GROUP = 'start-fresh';

/** Start Fresh's cards: none is a template, so each has an id no template can have. */
export const BLANK_CARD = 'start:blank';
export const DESCRIBE_CARD = 'start:describe';
export const WIREFRAME_CARD = 'start:wireframe';
export type FreshCard = typeof BLANK_CARD | typeof DESCRIBE_CARD | typeof WIREFRAME_CARD;

export type SiteStartGroup = {
  id: string;
  name: string;
  line: string;
  /** Start Fresh's cards; empty in a category's group. */
  fresh: readonly FreshCard[];
  templates: readonly SiteTemplate[];
};

type Listed = Pick<SiteTemplate, 'id' | 'name' | 'label' | 'blurb' | 'category' | 'keywords'>;

/** A label after the first, in a run of them: its first letter lower case ("Restaurant" → "restaurant"), unless the
 *  word is an acronym or a name ("BBQ", "DJ"). */
const inRun = (label: string) =>
  /^[A-Z][A-Z]/.test(label) ? label : label.charAt(0).toLowerCase() + label.slice(1);

/** A category's line: what its first templates are for, and how many more it holds. */
export function categoryLine(templates: readonly Pick<SiteTemplate, 'label'>[]): string {
  const named = templates.slice(0, 3).map((t, i) => (i === 0 ? t.label : inRun(t.label)));
  const more = templates.length - named.length;
  if (named.length === 0) return '';
  if (more > 0) return `${named.join(', ')} and ${more} more.`;
  if (named.length === 1) return `${named[0]}.`;
  return `${named.slice(0, -1).join(', ')} and ${named[named.length - 1]}.`;
}

/** Start Fresh's cards, Describe It only where AI can be asked. */
export const freshCards = (describe: boolean): FreshCard[] =>
  describe ? [BLANK_CARD, DESCRIBE_CARD, WIREFRAME_CARD] : [BLANK_CARD, WIREFRAME_CARD];

/** The rail's groups: Recommended, Start Fresh, then each category holding a template. */
export function siteStartGroups<T extends Listed>(
  templates: readonly T[],
  describe: boolean,
): (Omit<SiteStartGroup, 'templates'> & { templates: readonly T[] })[] {
  const categories = SITE_TEMPLATE_CATEGORIES.map((c) => {
    const own = templates.filter((t) => t.category === c);
    return {
      id: siteTemplateCategoryId(c),
      name: c,
      line: categoryLine(own),
      fresh: [],
      templates: own,
    };
  }).filter((g) => g.templates.length > 0);
  return [
    {
      id: RECOMMENDED_GROUP,
      name: 'Recommended',
      line: 'One whole site of each kind, each with its own pages, words and look.',
      fresh: [],
      templates: categories.map((g) => g.templates[0]!),
    },
    {
      id: START_FRESH_GROUP,
      name: 'Start Fresh',
      line: describe
        ? 'An empty site, one AI writes from your words, or one from your livedesign wireframe.'
        : 'An empty site, or one from your livedesign wireframe.',
      fresh: freshCards(describe),
      templates: [],
    },
    ...categories,
  ];
}

// The words that find each Start Fresh card: its name's, and what someone would type for it.
const FRESH_WORDS: Readonly<Record<FreshCard, readonly string[]>> = {
  [BLANK_CARD]: ['blank', 'empty', 'nothing', 'scratch'],
  [DESCRIBE_CARD]: ['describe', 'ai', 'write', 'generate'],
  [WIREFRAME_CARD]: ['wireframe', 'livedesign', 'design', 'convert'],
};

/** Whether the words typed name a Start Fresh card: "ai" whole, the other words from two letters. */
function findsFresh(card: FreshCard, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return false;
  return FRESH_WORDS[card].some((w) =>
    w === 'ai' ? q === 'ai' : q.length >= 2 && w.startsWith(q),
  );
}

/** Every match, each once, under its own group in rail order: Start Fresh's cards, then each category's templates, the
 *  closest to the words first. Recommended repeats the categories, so it lists none. */
export function searchSiteStart<T extends Listed>(
  groups: readonly (Omit<SiteStartGroup, 'templates'> & { templates: readonly T[] })[],
  query: string,
): { group: string; fresh: FreshCard[]; templates: T[] }[] {
  if (query.trim() === '') return [];
  return groups
    .filter((g) => g.id !== RECOMMENDED_GROUP)
    .map((g) => ({
      group: g.id,
      fresh: g.fresh.filter((c) => findsFresh(c, query)),
      templates: g.templates
        .filter((t) => matchesTemplate(t, query))
        .sort((a, b) => templateRank(a, query) - templateRank(b, query)),
    }))
    .filter((g) => g.fresh.length + g.templates.length > 0);
}

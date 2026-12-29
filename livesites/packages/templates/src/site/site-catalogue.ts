// The site templates as the agent front doors list them (docs/specs/015-api/mcp-server.md §4.5, the MCP's
// list_templates and the api's GET /api/templates): Start a Site's templates in the gallery's order, then the Blank
// Site, in the shared catalogue shape. A template id is the site template's own; the fork's wireframe kinds are no
// longer listed but stay accepted as aliases wherever a template id is taken (siteStartOf).
import { createTemplateCatalogue } from '@liveworkspace/template-previews/template-catalogue';
import {
  SITE_TEMPLATE_CATEGORIES,
  siteTemplateCategoryId,
  type SiteTemplateCategory,
} from './site-template';
import { SITE_TEMPLATES } from './sites';

/** The Blank Site's id, as a template input takes it (a blank kind, siteStartOf). */
export const BLANK_SITE_ID = 'blank';

const CATEGORY_DESCRIPTIONS: Readonly<Record<SiteTemplateCategory, string>> = {
  'Food & Drink': 'Sites for a restaurant, a cafe, a bar, a food truck or a caterer.',
  'Local Services':
    'Sites for a trade or a local service: a plumber, a builder, a garage, a salon, a clinic, a tutor.',
  'Health & Wellness': 'Sites for a therapist, a coach, a physio, a gym or a yoga studio.',
  'Shops & Makers':
    'Sites that show a small shop’s, a boutique’s or a maker’s products, to order or ask about.',
  Creative:
    'Portfolios for a photographer, a designer, an illustrator, a band, a writer, a podcast or a studio.',
  Business: 'Sites for a firm, an agency, a coach, a start-up or a product launch.',
  Events: 'Sites for a wedding, a wedding venue, a conference, a meetup, a festival or a party.',
  Community: 'Sites for a charity, a club, a church, a nursery, a parish council or a sports team.',
  'Property & Travel': 'Sites for a holiday let, an estate agent, a hotel or a tour.',
  Personal: 'Sites about one person: a CV, a homepage, a blog, a link-in-bio, a memorial.',
};

const categoryId = (category: SiteTemplateCategory) => siteTemplateCategoryId(category);

const ENTRIES = [
  ...SITE_TEMPLATES.map((t) => ({
    kind: t.id,
    title: t.name,
    description: `${t.label}. ${t.blurb}`,
    category: categoryId(t.category),
  })),
  {
    kind: BLANK_SITE_ID,
    title: 'Blank Site',
    description: 'An empty site with one Home page, to build from nothing.',
    category: null,
  },
];

export const siteTemplateCatalogue = createTemplateCatalogue({
  templates: ENTRIES,
  categories: SITE_TEMPLATE_CATEGORIES.map((c) => ({
    id: categoryId(c),
    label: c,
    description: CATEGORY_DESCRIPTIONS[c],
  })),
  categoryOf: (kind) => ENTRIES.find((e) => e.kind === kind)?.category ?? null,
  blanksDescription: 'An empty site, to start from nothing.',
});

/** Every listed id by its category, for a refusal, so a long list still reads: "food-drink: bakery, restaurant,
 *  ...; local-services: plumber, ...; personal: ..., memorial; blank". */
export const validSiteTemplateIds = (): string =>
  [
    ...SITE_TEMPLATE_CATEGORIES.map(
      (c) =>
        `${categoryId(c)}: ${SITE_TEMPLATES.filter((t) => t.category === c)
          .map((t) => t.id)
          .join(', ')}`,
    ),
    BLANK_SITE_ID,
  ].join('; ');

// At most this many ids a refusal offers as close to an unknown one.
export const CLOSEST_TEMPLATES_MAX = 5;

const wordsOf = (text: string) => text.toLowerCase().match(/[a-z0-9]+/g) ?? [];

/** The listed ids an unknown one most likely meant: those whose id, name, label or group has a word starting with a
 *  word of it of 3 letters or more, so "sourdough" offers the bakery. Its keywords count. */
export function closestSiteTemplates(given: string): string[] {
  const asked = wordsOf(given).filter((w) => w.length >= 3);
  if (asked.length === 0) return [];
  const words = (kind: string): string[] => {
    const t = SITE_TEMPLATES.find((s) => s.id === kind);
    return t
      ? [t.id, t.name, t.label, t.category, ...t.keywords].flatMap(wordsOf)
      : [...wordsOf(kind), 'blank', 'empty'];
  };
  return ENTRIES.filter((e) => words(e.kind).some((w) => asked.some((a) => w.startsWith(a))))
    .slice(0, CLOSEST_TEMPLATES_MAX)
    .map((e) => e.kind);
}

/** "Unknown template "cafe". Closest: bakery. Templates: bakery, ..., blank." */
export function unknownSiteTemplateText(given: string): string {
  const closest = closestSiteTemplates(given);
  return (
    `Unknown template "${given}". ${closest.length ? `Closest: ${closest.join(', ')}. ` : ''}` +
    `Templates: ${validSiteTemplateIds()}.`
  );
}

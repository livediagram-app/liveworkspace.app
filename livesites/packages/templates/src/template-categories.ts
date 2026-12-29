// The template catalogue's categories (docs/specs/008-canvas/canvas-and-palette.md "Template categories"): livesites's
// own, not shared with the other products, grouped by what a site is for (the use case) rather than its device, so
// every template for the same job sits together. Every template but the blanks has
// exactly one primary category and may be cross-listed in others where people would genuinely look for it.
// Read by the template step (the template start and /new), the marketing gallery and the agents' catalogue. Pure data
// plus three lookups; a Record over every non-blank kind, so a new template does not compile until it has a home.
import type { TemplateKind } from './templates';

export type TemplateCategory = 'blog' | 'business' | 'events' | 'landing' | 'portfolio';

// Declared in any order: TEMPLATE_CATEGORIES below sorts them by label, so a new category lands in place. Descriptions
// are kept to a similar length so the folded category tiles read as an even set. They are the Community's five
// categories for livesites.app word for word (@liveworkspace/community, community-categories.test.ts pins them).
// `searchWords`: what a search also finds the category's templates by, beyond its label.
type CategoryInfo = {
  id: TemplateCategory;
  label: string;
  description: string;
  searchWords?: string;
};

const CATEGORY_LIST: readonly CategoryInfo[] = [
  {
    id: 'business',
    label: 'Business',
    searchWords: 'company shop store cafe restaurant studio service small business local',
    description: 'Shops, studios, cafés and services.',
  },
  {
    id: 'portfolio',
    label: 'Portfolios',
    searchWords: 'portfolio work case study designer photographer artist freelance agency cv',
    description: 'Work, case studies and about pages.',
  },
  {
    id: 'events',
    label: 'Events',
    searchWords: 'event conference meetup festival wedding gig launch tickets schedule',
    description: 'Launches, conferences, weddings and gigs.',
  },
  {
    id: 'blog',
    label: 'Blogs',
    searchWords: 'blog journal newsletter news articles posts writing magazine',
    description: 'Journals, newsletters and news.',
  },
  {
    id: 'landing',
    label: 'Landing Pages',
    searchWords: 'landing page product launch startup saas signup marketing one page',
    description: 'One page that sells one thing.',
  },
];

// The categories in the order every picker shows them (the Quick Start, /new and the marketing gallery): alphabetical
// by label, locale-aware, derived rather than hand-ordered (docs/specs/008-canvas/canvas-and-palette.md "Template
// categories"). Popular is no category: it stays a shelf above them.
// Its search words stay inside the package (templateCategorySearchWords): the list is what every picker and the
// agents' catalogue (list_templates, a fixed output schema) read, so it carries only id, label and description.
export const TEMPLATE_CATEGORIES: readonly Omit<CategoryInfo, 'searchWords'>[] = [...CATEGORY_LIST]
  .sort((a, b) => a.label.localeCompare(b.label, 'en', { sensitivity: 'base' }))
  .map(({ id, label, description }) => ({ id, label, description }));

// The blanks: in no category, reached from Popular or by search (docs/specs/007-editor/start-diagramming.md
// "Recommended and groups"). Mirrors isBlankTemplate (BLANK_TEMPLATE_FOR_MODE, EXTRA_BLANK_TEMPLATES and Blank Tab);
// the categories test pins them together.
type BlankKind =
  | 'blank'
  | 'blank-wireframe-browser'
  | 'blank-wireframe-laptop'
  | 'blank-wireframe-tablet'
  | 'blank-wireframe-phone';

// Every non-blank template's primary category.
const TEMPLATE_CATEGORY: Record<Exclude<TemplateKind, BlankKind>, TemplateCategory> = {
  // Landing Pages: one product, sold on one page and the steps it leads to.
  'wireframe-website': 'landing',
  'wireframe-launch-site': 'landing',
  // Business: a company, a shop or a service and the pages its customers look for.
  'wireframe-company-site': 'business',
  'wireframe-online-store': 'business',
  // Portfolios: someone's work, told project by project.
  'wireframe-portfolio': 'portfolio',
  // Events: one date, its people and its tickets.
  'wireframe-event-site': 'events',
  // Blogs: posts, an article and a way to write back.
  'wireframe-blog': 'blog',
};

// Cross-listing: the other categories a template is also shown in, where someone would genuinely look for it there.
// Never its primary, never a category twice (the categories test pins both).
export const TEMPLATE_ALSO_IN: Readonly<
  Partial<Record<TemplateKind, readonly TemplateCategory[]>>
> = {
  // A product site sells a business as much as one product.
  'wireframe-website': ['business'],
  // A launch is an event too, with a date to sign up by.
  'wireframe-launch-site': ['events'],
  // A studio's portfolio is its business's site.
  'wireframe-portfolio': ['business'],
  // An event's home page is a landing page for its tickets.
  'wireframe-event-site': ['landing'],
  // A company's journal sits beside its help pages.
  'wireframe-blog': ['portfolio'],
};

/** A template's primary category; null for the blanks, which are in none. */
export function templateCategory(kind: TemplateKind): TemplateCategory | null {
  return (TEMPLATE_CATEGORY as Partial<Record<TemplateKind, TemplateCategory>>)[kind] ?? null;
}

/** Every category a template is shown in: its primary, then its cross-listings. Empty for a blank. */
export function templateCategories(kind: TemplateKind): readonly TemplateCategory[] {
  const primary = templateCategory(kind);
  return primary ? [primary, ...(TEMPLATE_ALSO_IN[kind] ?? [])] : [];
}

/** True when the template is shown in the category, as its primary or cross-listed. */
export function isInTemplateCategory(kind: TemplateKind, category: TemplateCategory): boolean {
  return templateCategories(kind).includes(category);
}

const LABELS: ReadonlyMap<TemplateCategory, string> = new Map(
  TEMPLATE_CATEGORIES.map((c) => [c.id, c.label]),
);

/** A category's label. */
export function templateCategoryLabel(category: TemplateCategory): string {
  return LABELS.get(category) ?? category;
}

const SEARCH_WORDS: ReadonlyMap<TemplateCategory, string> = new Map(
  CATEGORY_LIST.map((c) => [c.id, c.searchWords ?? '']),
);

/** The words a search also finds a category's templates by, beyond its label. */
export function templateCategorySearchWords(category: TemplateCategory): string {
  return SEARCH_WORDS.get(category) ?? '';
}

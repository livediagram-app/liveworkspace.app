import { galleryTemplates, type GalleryTemplate } from './template-gallery';

// The landing page's template showcase, by category (docs/specs/019-marketing/marketing-site.md "Brought up to the
// other apps' standard"): All first, then one shelf per Start a Site category that has a template, in the order the
// catalogue first lists one. Read from galleryTemplates(), so a template or a category the catalogue gains appears
// here with no marketing edit. Data only, so it tests without rendering.

/** How many templates the All tab shows; a category tab shows every one of its own. */
export const SHOWCASE_ALL_LIMIT = 9;

export type Shelf = {
  /** "all", or the category's name as a slug ("food-drink"), safe in an element id. */
  id: string;
  /** "All", or the category's name ("Food & Drink"). */
  name: string;
  /** How many templates the category holds (All: every template). */
  count: number;
  /** The templates the tab shows, in Start a Site's order. */
  templates: readonly GalleryTemplate[];
};

/** A category's name as a slug: "Food & Drink" is `food-drink`. */
export const shelfSlug = (name: string): string =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

export function templateShelves(
  templates: readonly GalleryTemplate[] = galleryTemplates(),
): Shelf[] {
  const byCategory = new Map<string, GalleryTemplate[]>();
  for (const t of templates) {
    const shelf = byCategory.get(t.category);
    if (shelf) shelf.push(t);
    else byCategory.set(t.category, [t]);
  }
  const shelves: Shelf[] = [...byCategory].map(([name, list]) => ({
    id: shelfSlug(name),
    name,
    count: list.length,
    templates: list,
  }));
  return [
    {
      id: 'all',
      name: 'All',
      count: templates.length,
      templates: templates.slice(0, SHOWCASE_ALL_LIMIT),
    },
    ...shelves,
  ];
}

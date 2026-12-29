import {
  SITE_TEMPLATES,
  siteTemplateCategoryId,
  type SiteTemplate,
} from '@livesites/templates/site';
import { TEMPLATE_SEARCH_WORDS, TEMPLATE_TITLES } from './template-copy';

// The site's templates (docs/specs/019-marketing/marketing-site.md "Template gallery"): exactly the site templates
// Start a Site offers, in its order (SITE_TEMPLATES, docs/specs/030-site/section-library.md "Site templates"), so the
// marketing site and the editor never disagree about what exists. The landing gallery, the hero's search and fan, the
// feature pages' bands and the template pages all read this one list. Data only, so it tests without rendering. Read
// on the server only: the hero's client parts are handed the few fields they need as props, never the templates.

export type GalleryTemplate = {
  /** The site template's id: its page's slug and `/new?template=<id>`. */
  id: string;
  /** The site's own name ("Harbour & Hearth"). */
  name: string;
  /** The kind of site it makes, as people search for it ("Bakery Website"), lib/template-copy.ts. */
  title: string;
  /** What it is for ("Bakery or cafe"). */
  label: string;
  /** Its one line. */
  blurb: string;
  /** Start a Site's group ("Food & Drink"), and its id on the hub ("food-drink"). */
  category: string;
  categoryId: string;
  /** Its pages' titles, in order. */
  pages: readonly string[];
  /** Other words the hero's search finds it by (lib/template-copy.ts, else the template's own keywords). */
  words: readonly string[];
};

/** A category's id on the hub, as Start a Site and the agents name it: "Food & Drink" is `food-drink`. */
export const categoryIdOf = (category: string): string => siteTemplateCategoryId(category);

export function toGallery(t: SiteTemplate): GalleryTemplate {
  return {
    id: t.id,
    name: t.name,
    title: TEMPLATE_TITLES[t.id] ?? t.label,
    label: t.label,
    blurb: t.blurb,
    category: t.category,
    categoryId: categoryIdOf(t.category),
    pages: t.pages.filter((p) => !p.hidden).map((p) => p.title),
    words: TEMPLATE_SEARCH_WORDS[t.id] ?? t.keywords,
  };
}

const GALLERY: readonly GalleryTemplate[] = SITE_TEMPLATES.map(toGallery);

/** Every site template, in Start a Site's order. */
export const galleryTemplates = (): readonly GalleryTemplate[] => GALLERY;

/** One site template by its id, or undefined for none. */
export const galleryTemplate = (id: string): GalleryTemplate | undefined =>
  GALLERY.find((t) => t.id === id);

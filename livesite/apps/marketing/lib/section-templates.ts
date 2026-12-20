import { galleryTemplate, type GalleryTemplate } from '@/lib/template-gallery';

// Each category page's "Start from a template" band (docs/specs/019-marketing/marketing-site.md "Feature
// category pages"): the site templates most worth starting from once you have read about the feature, best first, so
// a visitor can dive straight into one. A hand-picked list per `LANDING_SECTIONS` id, never more than
// SECTION_TEMPLATES_MAX (two rows of three); a category with fewer good fits lists fewer rather than padding.
// section-templates.test.ts holds every id to a list and every entry to a site template.

export const SECTION_TEMPLATES_MAX = 6;

export const SECTION_TEMPLATE_IDS: Readonly<Record<string, readonly string[]>> = {
  // Every page at every breakpoint: the sites with the most pages to lay out.
  pages: ['saas', 'bakery', 'event', 'architect', 'journal', 'personal'],
  // Theme Studio: the looks furthest apart.
  theme: ['event', 'architect', 'bakery', 'personal', 'journal', 'saas'],
  // Sections: the widest spread of the Section Library.
  sections: ['saas', 'bakery', 'event'],
  // Connected content: the sites filled from lists of work, posts and people.
  connected: ['journal', 'architect', 'event'],
  // Publishing: the sites that need to be live by a date.
  publishing: ['event', 'saas', 'bakery'],
  // Working together: the sites a team builds, not one person.
  collaboration: ['saas', 'event', 'architect'],
  // AI: the starting points a description most often lands near.
  ai: ['bakery', 'personal', 'journal'],
};

// The category's templates in its order, skipping any id no site template has (the test fails on those first),
// capped at SECTION_TEMPLATES_MAX.
export function sectionTemplates(sectionId: string): GalleryTemplate[] {
  return (SECTION_TEMPLATE_IDS[sectionId] ?? [])
    .flatMap((id) => {
      const t = galleryTemplate(id);
      return t ? [t] : [];
    })
    .slice(0, SECTION_TEMPLATES_MAX);
}

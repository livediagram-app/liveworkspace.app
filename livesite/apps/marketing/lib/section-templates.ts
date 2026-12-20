import { TEMPLATES, type TemplateKind } from '@livesite/templates';
import { toGallery, type GalleryTemplate } from '@/lib/template-gallery';

// Each category page's "Start from a template" band (docs/specs/019-marketing/marketing-site.md "Feature
// category pages"): the templates most worth starting from once you have read about the feature, best
// first, so a visitor can dive straight into one. A hand-picked list per `LANDING_SECTIONS` id, never
// more than SECTION_TEMPLATES_MAX (three rows of three); a category with fewer good fits lists fewer
// rather than padding. section-templates.test.ts holds every id to a list and every kind to a listed
// template.

export const SECTION_TEMPLATES_MAX = 9;

export const SECTION_TEMPLATE_KINDS: Readonly<Record<string, readonly TemplateKind[]>> = {
  pages: [
    'wireframe-website',
    'wireframe-portfolio',
    'wireframe-blog',
    'wireframe-company-site',
    'wireframe-online-store',
    'wireframe-event-site',
    'wireframe-launch-site',
  ],
  theme: [
    'wireframe-portfolio',
    'wireframe-event-site',
    'wireframe-launch-site',
    'wireframe-company-site',
  ],
  sections: [
    'wireframe-company-site',
    'wireframe-website',
    'wireframe-portfolio',
    'wireframe-launch-site',
  ],
  connected: [
    'wireframe-blog',
    'wireframe-website',
    'wireframe-company-site',
    'wireframe-event-site',
  ],
  publishing: ['wireframe-launch-site', 'wireframe-event-site', 'wireframe-website'],
  collaboration: ['wireframe-website', 'wireframe-launch-site', 'wireframe-company-site'],
  ai: ['wireframe-website', 'wireframe-blog', 'wireframe-company-site'],
};

const BY_KIND = new Map(TEMPLATES.map((t) => [t.kind, t]));

// The category's templates in its order, skipping any kind the catalogue hides or no longer has
// (the test fails on those first), capped at SECTION_TEMPLATES_MAX.
export function sectionTemplates(sectionId: string): GalleryTemplate[] {
  return (SECTION_TEMPLATE_KINDS[sectionId] ?? [])
    .flatMap((kind) => {
      const t = BY_KIND.get(kind);
      return t && !t.hidden ? [toGallery(t)] : [];
    })
    .slice(0, SECTION_TEMPLATES_MAX);
}

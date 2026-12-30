import { SectionTemplates as Band } from '@liveworkspace/marketing-site/components/SectionTemplates';
import { ctaHref } from '@livesites/api-schema';
import { siteTemplateCreateHref } from '@livesites/templates/site/link';
import { TemplateCard } from '@/components/TemplateCard';
import type { GalleryTemplate } from '@/lib/template-gallery';
import { sectionTemplates } from '@/lib/section-templates';

// A category page's "Start from a template" band (docs/specs/019-marketing/marketing-site.md "Feature
// category pages"), between its feature cards and "Explore more of livesites": up to six of the category's best site
// templates (lib/section-templates.ts) in a grid of threes, each a card that makes the site straight away, so a
// visitor who has just read about the feature can start on one. It sits on the landing gallery's inset band so it
// reads apart from the white feature grid above it. The band is @liveworkspace/marketing-site's
// components/SectionTemplates.tsx. A card here makes its site at once, counted under Feature.Templates.
type BandTemplate = GalleryTemplate & { kind: string };

const createHref = (t: BandTemplate) => ctaHref(siteTemplateCreateHref(t.id), 'Feature.Templates');

export function SectionTemplates({ sectionId, label }: { sectionId: string; label: string }) {
  return (
    <Band
      label={label}
      lead="Pick one and a whole site opens, every page, word and colour in place, ready to make your own."
      templates={sectionTemplates(sectionId).map((t) => ({ ...t, kind: t.id }))}
      Card={TemplateCard}
      href={createHref}
    />
  );
}

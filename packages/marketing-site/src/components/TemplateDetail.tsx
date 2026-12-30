import type { ComponentType, ReactNode } from 'react';
import { lucideArrowRight } from '@liveworkspace/icons/lucide';
import { buttonClassName, ButtonContent, lucideGlyph } from '@liveworkspace/ui';
import { BAND_CARD, BAND_SECTION, BAND_TITLE } from '../lib/band-classes';
import { EYEBROW } from '../lib/eyebrow';
import {
  TEMPLATES_PATH,
  categoryAnchor,
  type TemplatePage,
  type TemplatePictureOf,
} from '../lib/template-pages';
import { ClosingCta, type ClosingBrand } from './ClosingCta';
import { CtaLink } from './CtaLink';
import { PageHero } from './PageHero';
import { TemplateAbout } from './TemplateAbout';
import { TemplatePreviewPlate } from './TemplateAboutArt';
import { TemplateTile } from './TemplateTile';

// One template's page at /templates/<kind> (each product's docs/specs/019-marketing/marketing-site.md "Template
// pages"): the hero (its category, its name, its one line and Use this template, beside its picture drawn large), what
// it is for, who uses it and how it works (TemplateAbout's bento), the comparison that fits where one does, related
// templates, and the product's closing band (ClosingCta) split around the template's picture. A server component with
// no script of its own; each product's app/templates/[kind]/page.tsx wraps it in its header, breadcrumb and footer and
// hands in the page, its preview, its links, its words and its closing band.

const ArrowIcon = lucideGlyph(lucideArrowRight, 16);
export type TemplateComparison = {
  /** The comparison page (/alternatives/<slug>). */
  href: string;
  /** The other tool's name. */
  name: string;
};

export function TemplateDetail({
  page,
  related,
  product,
  total,
  useHref,
  closingHref,
  Preview,
  steps,
  closingLead,
  closing,
  comparison,
  pictureOf,
  inside,
}: {
  page: TemplatePage;
  related: readonly TemplatePage[];
  /** The product's name, as its wordmark writes it. */
  product: string;
  /** How many templates the hub lists. */
  total: number;
  /** Use this template in the hero (`Template.Use`) and in the closing band (`Template.Closing`). */
  useHref: string;
  closingHref: string;
  /** The product's preview of one template: the gallery's own drawing. */
  Preview: ComponentType<{ kind: string }>;
  /** How it works, the product's three steps from this page to working on it. */
  steps: readonly [string, string, string];
  /** The closing band's line under its heading. */
  closingLead: ReactNode;
  /** The product's closing band (its colour, eyebrow and checks), the one its landing page ends on. */
  closing: ClosingBrand;
  comparison?: TemplateComparison | null;
  /** The templates' photographs, for a product whose templates are pictured rather than drawn: the hero's `Preview`
   *  then stands on a plain plate (never re-lit in dark), and every other picture is the photograph. */
  pictureOf?: TemplatePictureOf;
  /** What the template holds, after About (livesites's pages and sections). */
  inside?: ReactNode;
}) {
  const category = page.categories[0];
  return (
    <>
      <PageHero
        eyebrow={
          category ? (
            <a
              href={`${TEMPLATES_PATH}#${categoryAnchor(category.id)}`}
              className="rounded-full underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"
            >
              {category.label}
            </a>
          ) : (
            'Template'
          )
        }
        title={`${page.title} template`}
        lede={page.line}
        art={
          <div className={`preview-motion-host p-3 ${BAND_CARD} shadow-sm`}>
            {pictureOf ? (
              <Preview kind={page.kind} />
            ) : (
              <div className="preview-art-tile preview-motion flex aspect-[8/5] items-center justify-center rounded-xl bg-slate-50 p-6 [&>svg]:h-full [&>svg]:w-full">
                <Preview kind={page.kind} />
              </div>
            )}
          </div>
        }
      >
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3 lg:justify-start">
          <CtaLink href={useHref}>
            Use this template
            <ArrowIcon aria-hidden />
          </CtaLink>
          <a
            href={TEMPLATES_PATH}
            className={buttonClassName({ variant: 'secondary', size: 'cta' })}
          >
            <ButtonContent>All templates</ButtonContent>
          </a>
        </div>
      </PageHero>

      <TemplateAbout
        page={page}
        product={product}
        steps={steps}
        comparison={comparison}
        picture={pictureOf?.(page.kind)}
      />

      {inside}

      {related.length > 0 ? (
        <section aria-labelledby="template-related-title" className={BAND_SECTION}>
          <div className="mx-auto max-w-6xl px-6 py-16 sm:py-20">
            <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
              <div>
                <p className={EYEBROW}>Keep browsing</p>
                <h2 id="template-related-title" className={BAND_TITLE}>
                  Related templates
                </h2>
              </div>
              <a
                href={TEMPLATES_PATH}
                className="inline-flex items-center gap-1.5 rounded text-sm font-semibold text-brand-700 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 pointer-coarse:min-h-11 dark:text-brand-300"
              >
                All {total} templates
                <ArrowIcon aria-hidden />
              </a>
            </div>
            <ul className="mt-10 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
              {related.map((t) => (
                <li key={t.kind}>
                  <TemplateTile page={t} picture={pictureOf?.(t.kind)} />
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}

      <ClosingCta
        id="template-start"
        titleId="template-start-title"
        brand={closing}
        title={`Start from the ${page.title} template`}
        lead={closingLead}
        primary={{ href: closingHref, label: 'Use this template' }}
        secondary={{ href: TEMPLATES_PATH, label: 'All templates' }}
        art={<TemplatePreviewPlate kind={page.kind} picture={pictureOf?.(page.kind)} />}
      />
    </>
  );
}

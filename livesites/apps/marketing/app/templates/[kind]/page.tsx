import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { pageMetadata } from '@livesites/ui';
import { TemplateDetail } from '@liveworkspace/marketing-site/components/TemplateDetail';
import {
  TEMPLATES_PATH,
  templatePageDescription,
  templatePageTitle,
  templatePath,
} from '@liveworkspace/marketing-site/lib/template-pages';

import { Breadcrumb } from '@liveworkspace/marketing-site/components/Breadcrumb';
import { TemplateHeroPicture } from '@/components/TemplateHeroPicture';
import { TemplateInside } from '@/components/TemplateInside';
import { CLOSING } from '@/components/StartDrawingCta';
import { BreadcrumbJsonLd } from '@/components/BreadcrumbJsonLd';
import { Footer } from '@/components/Footer';
import { Header } from '@/components/Header';
import {
  PRODUCT,
  TEMPLATE_CLOSING_LEAD,
  TEMPLATE_PAGES,
  TEMPLATE_STEPS,
  comparisonFor,
  relatedTo,
  templatePage,
  templatePicture,
  templateUseHref,
} from '@/lib/template-pages';

// One page per site template at /templates/<id> (docs/specs/019-marketing/marketing-site.md "Template pages"):
// @liveworkspace/marketing-site's TemplateDetail in this site's shell, with the template's real home page for its
// pictures and What's inside after About. Static export: only the site templates' ids are generated, so an unknown
// one 404s (a retired wireframe kit's page redirects, public/_redirects).
export const dynamicParams = false;

export function generateStaticParams() {
  return TEMPLATE_PAGES.map((p) => ({ kind: p.kind }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ kind: string }>;
}): Promise<Metadata> {
  const page = templatePage((await params).kind);
  if (!page) return {};
  return pageMetadata({
    title: templatePageTitle(page, PRODUCT),
    description: templatePageDescription(page),
    path: templatePath(page.kind),
    // Its own card, the template's picture beside its name, is opengraph-image.tsx beside this page.
    ownOgImage: true,
  });
}

export default async function TemplatePageRoute({ params }: { params: Promise<{ kind: string }> }) {
  const page = templatePage((await params).kind);
  if (!page) notFound();
  return (
    <>
      <BreadcrumbJsonLd
        trail={[
          { name: 'Templates', path: TEMPLATES_PATH },
          { name: page.title, path: templatePath(page.kind) },
        ]}
      />
      <Header surface="Template" />
      <Breadcrumb items={[{ label: 'Templates', href: TEMPLATES_PATH }, { label: page.title }]} />
      <main>
        <TemplateDetail
          page={page}
          related={relatedTo(page)}
          product={PRODUCT}
          total={TEMPLATE_PAGES.length}
          useHref={templateUseHref(page.kind, 'Template.Use')}
          closingHref={templateUseHref(page.kind, 'Template.Closing')}
          Preview={TemplateHeroPicture}
          pictureOf={templatePicture}
          inside={<TemplateInside kind={page.kind} />}
          steps={TEMPLATE_STEPS}
          closingLead={TEMPLATE_CLOSING_LEAD}
          closing={CLOSING}
          comparison={comparisonFor(page)}
        />
      </main>
      <Footer />
    </>
  );
}

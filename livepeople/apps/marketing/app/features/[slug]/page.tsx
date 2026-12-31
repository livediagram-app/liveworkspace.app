import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { Breadcrumb } from '@liveworkspace/marketing-site/components/Breadcrumb';
import { BreadcrumbJsonLd } from '@/components/BreadcrumbJsonLd';
import { FeatureCategoryHero } from '@/components/FeatureCategoryHero';
import { Footer } from '@/components/Footer';
import { Header } from '@/components/Header';
import { OtherCategories } from '@liveworkspace/marketing-site/components/OtherCategories';
import { FeatureGrid, Section } from '@liveworkspace/marketing-site/components/Section';
import { StartCta } from '@/components/StartCta';
import { getLandingSection, LANDING_SECTION_IDS, LANDING_SECTIONS } from '@/lib/landing-content';
import { pageMetadata } from '@/site';

// One page per feature category, from the same list as the landing page's beats.
export const dynamicParams = false;

export function generateStaticParams() {
  return LANDING_SECTION_IDS.map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const section = getLandingSection(slug);
  if (!section) return {};
  return pageMetadata({
    title: `${section.label}: ${section.title} | livepeople`,
    description: section.metaDescription,
    path: `/features/${slug}`,
    // This route ships its own per-category opengraph-image / twitter-image.
    ownOgImage: true,
  });
}

export default async function FeatureCategoryPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const section = getLandingSection(slug);
  if (!section) notFound();

  return (
    <>
      <BreadcrumbJsonLd
        trail={[
          { name: 'Features', path: '/features' },
          { name: section.label, path: `/features/${slug}` },
        ]}
      />
      <Header surface="Feature" />
      <main>
        <Breadcrumb items={[{ label: 'Features', href: '/features' }, { label: section.label }]} />
        <FeatureCategoryHero section={section} />
        <Section id={section.id} title="Everything in this category">
          <FeatureGrid items={section.items} />
        </Section>
        <OtherCategories product="livepeople" sections={LANDING_SECTIONS} currentId={section.id} />
        <StartCta surface="Feature" />
      </main>
      <Footer />
    </>
  );
}

import { Breadcrumb } from '@liveworkspace/marketing-site/components/Breadcrumb';
import { PageHero } from '@liveworkspace/marketing-site/components/PageHero';
import { BreadcrumbJsonLd } from '@/components/BreadcrumbJsonLd';
import { FeatureTiles } from '@/components/FeatureTiles';
import { Footer } from '@/components/Footer';
import { Header } from '@/components/Header';
import { StartCta } from '@/components/StartCta';
import { LANDING_SECTIONS } from '@/lib/landing-content';
import { pageMetadata } from '@/site';

export const metadata = pageMetadata({
  title: 'Features · livepeople',
  description:
    'Everything livepeople does: the timeline, catchups, performance, reviews, the year, the dashboard, sharing, automations and AI assistants.',
  path: '/features',
});

export default function FeaturesPage() {
  return (
    <>
      <BreadcrumbJsonLd name="Features" path="/features" />
      <Header surface="Feature" />
      <main>
        <Breadcrumb items={[{ label: 'Features' }]} />
        <PageHero
          eyebrow="Features"
          title="One file for each person, and what it does for you"
          lede="Nine parts, all in the same file. Use the timeline alone, or as much of the rest as you need."
        />
        <div className="mx-auto max-w-6xl px-6 py-16 sm:py-20">
          <FeatureTiles sections={LANDING_SECTIONS} level={2} />
        </div>
        <StartCta surface="Feature" />
      </main>
      <Footer />
    </>
  );
}

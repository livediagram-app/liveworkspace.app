import dynamic from 'next/dynamic';
import { Together } from '@liveworkspace/marketing-site/components/together/Together';
import { ExampleSites } from '@/components/landing/ExampleSites';
import { Pricing } from '@/components/landing/Pricing';
import { Footer } from '@/components/Footer';
import { Header } from '@/components/Header';
import { Hero } from '@/components/Hero';
import { PrivacySection } from '@/components/PrivacySection';
import { PromisePrism } from '@/components/PromisePrism';
import { StartDrawingCta } from '@/components/StartDrawingCta';
import { StoryBeat } from '@/components/StoryBeat';
import { TemplateGallery } from '@/components/TemplateGallery';
import { LANDING_SECTIONS } from '@/lib/landing-content';
// The Community section (docs/specs/025-community/community.md "Featured on the home page") loads its six
// after the page does, so its chunk is deferred the same way.
const CommunityShowcase = dynamic(() =>
  import('@/components/CommunityShowcase').then((m) => m.CommunityShowcase),
);

// The page tells one story (docs/specs/019-marketing/marketing-site.md): what it is, one click to a real
// site, the range it covers, its promises, then a beat per core feature, each linking into its own category page,
// working together, what is free and what Pro adds, and how data is handled.
export default function LandingPage() {
  return (
    <>
      <Header surface="Home" />
      <main>
        <Hero />
        <TemplateGallery />
        <ExampleSites />
        <CommunityShowcase />
        <PromisePrism />
        {LANDING_SECTIONS.map((section, index) => (
          <StoryBeat key={section.id} section={section} index={index} />
        ))}
        <Together app="livesites.app" />
        <Pricing />
        <PrivacySection />
        <StartDrawingCta surface="Home" />
      </main>
      <Footer />
    </>
  );
}

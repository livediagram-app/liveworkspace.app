import { Footer } from '@/components/Footer';
import { Header } from '@/components/Header';
import { Hero } from '@/components/Hero';
import { LandingFaq } from '@/components/landing/LandingFaq';
import { MoreFeatures } from '@/components/landing/MoreFeatures';
import { OtherApps } from '@/components/landing/OtherApps';
import { Pricing } from '@/components/landing/Pricing';
import { PrivacySection } from '@/components/PrivacySection';
import { StartCta } from '@/components/StartCta';
import { StoryBeat } from '@/components/StoryBeat';
import { BEATS } from '@/lib/landing-content';

// livemanage/docs/specs/019-marketing/marketing-site.md
export default function LandingPage() {
  return (
    <>
      <Header surface="Home" />
      <main>
        <Hero />
        {BEATS.map((section, index) => (
          <StoryBeat key={section.id} section={section} index={index} />
        ))}
        <MoreFeatures />
        <OtherApps />
        <Pricing />
        <PrivacySection />
        <LandingFaq />
        <StartCta surface="Home" />
      </main>
      <Footer />
    </>
  );
}

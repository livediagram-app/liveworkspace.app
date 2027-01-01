import { LandingFaq as LandingFaqBand } from '@liveworkspace/marketing-site/components/faq/LandingFaq';
import { landingFaq } from '@/lib/landing-faq';

const ITEMS = landingFaq();

export function LandingFaq() {
  return (
    <LandingFaqBand
      items={ITEMS}
      lead="Who sees what you write, what it costs and what gets sent. The rest are on the FAQ page."
    />
  );
}

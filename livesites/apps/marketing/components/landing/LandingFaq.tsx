import { LandingFaq as LandingFaqBand } from '@liveworkspace/marketing-site/components/faq/LandingFaq';
import { landingFaq } from '@/lib/landing-faq';

const ITEMS = landingFaq();

// Six of /faq's questions (docs/specs/019-marketing/marketing-site.md "Brought up to the other apps' standard"), in the
// shared band.
export function LandingFaq() {
  return (
    <LandingFaqBand
      items={ITEMS}
      lead="What it costs, what you need and where your site lives. The rest are on the FAQ page."
    />
  );
}

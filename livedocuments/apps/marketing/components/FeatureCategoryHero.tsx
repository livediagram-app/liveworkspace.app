import { ctaHref } from '@livedocuments/api-schema';
import { FeatureCategoryHero as SharedHero } from '@liveworkspace/marketing-site/components/FeatureCategoryHero';
import { FeatureScene } from '@/components/FeatureScene';
import type { LandingSection } from '@/lib/landing-content';

/** A /features/<id> page's hero band, with this product's CTA and the scene its landing beat plays. */
export function FeatureCategoryHero({ section }: { section: LandingSection }) {
  return (
    <SharedHero
      section={section}
      cta={{ href: ctaHref('/new', 'Feature.Hero'), label: 'Start creating' }}
      scene={<FeatureScene scene={section.scene} />}
    />
  );
}

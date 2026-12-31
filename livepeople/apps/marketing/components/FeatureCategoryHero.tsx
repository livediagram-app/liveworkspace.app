import { ctaHref } from '@livepeople/api-schema';
import { FeatureCategoryHero as SharedHero } from '@liveworkspace/marketing-site/components/FeatureCategoryHero';
import { FeatureScene } from '@/components/scene/FeatureScene';
import type { LandingSection } from '@/lib/landing-content';

export function FeatureCategoryHero({ section }: { section: LandingSection }) {
  return (
    <SharedHero
      section={section}
      cta={{ href: ctaHref('/new', 'Feature.Hero'), label: 'Add a Person' }}
      scene={<FeatureScene scene={section.scene} />}
    />
  );
}

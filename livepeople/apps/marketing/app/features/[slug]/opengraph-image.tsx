import { ImageResponse } from 'next/og';

import { cardSubtitle, renderSocialCard } from '@/site';
import { getLandingSection, LANDING_SECTION_IDS } from '@/lib/landing-content';

export const dynamic = 'force-static';
export const alt = 'A livepeople feature category';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export function generateStaticParams() {
  return LANDING_SECTION_IDS.map((slug) => ({ slug }));
}

// Shared with twitter-image.tsx, so the two cards can't drift.
export function renderCategoryCard(slug: string) {
  const section = getLandingSection(slug);
  const subtitle = cardSubtitle(section?.description ?? '');
  return renderSocialCard({
    kicker: section?.label ?? 'Features',
    title: section?.title ?? 'Features',
    subtitle: subtitle || undefined,
  });
}

export default async function FeatureOpenGraphImage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return new ImageResponse(renderCategoryCard(slug), { ...size });
}

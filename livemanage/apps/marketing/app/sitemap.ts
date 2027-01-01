import type { MetadataRoute } from 'next';
import { COMMUNITY_HOME_PATH } from '@liveworkspace/community/paths';
import { comparisonSitemap } from '@liveworkspace/comparisons';
import { COMPARISONS } from '@/lib/alternatives';
import { LANDING_SECTION_IDS } from '@/lib/landing-content';
import { SITE_URL } from '@/site';

export const dynamic = 'force-static';

type Page = [path: string, changeFrequency: 'daily' | 'weekly' | 'monthly', priority: number];

// Every page people search for. A page added to the site is added here; the features and comparisons come from their
// own lists. The Community's page is liveworkspace's, on this address.
const PAGES: readonly Page[] = [
  ['', 'weekly', 1],
  ['/features', 'weekly', 0.8],
  ...LANDING_SECTION_IDS.map((id): Page => [`/features/${id}`, 'weekly', 0.7]),
  ['/ai', 'monthly', 0.8],
  ['/faq', 'monthly', 0.6],
  [COMMUNITY_HOME_PATH, 'daily', 0.4],
  ['/privacy', 'monthly', 0.4],
  ['/terms', 'monthly', 0.4],
  ['/licences', 'monthly', 0.2],
];

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();
  return [
    ...PAGES.map(([path, changeFrequency, priority]) => ({
      url: `${SITE_URL}${path}`,
      lastModified,
      changeFrequency,
      priority,
    })),
    ...comparisonSitemap(COMPARISONS),
  ];
}

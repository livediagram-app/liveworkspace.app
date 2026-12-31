import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/site';

// A static export resolves every route at build time.
export const dynamic = 'force-static';

// A person's page needs signing in and says noindex itself; naming it here too keeps a crawler from asking.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/person/', '/explorer/', '/new', '/join', '/sign-in', '/get-started', '/api/'],
    },
    // The help centre and the Community list their own pages on this address.
    sitemap: [
      `${SITE_URL}/sitemap.xml`,
      `${SITE_URL}/help/sitemap.xml`,
      `${SITE_URL}/community/sitemap.xml`,
    ],
  };
}

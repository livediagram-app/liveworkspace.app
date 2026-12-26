import type { MetadataRoute } from 'next';

// Required for `output: 'export'`: resolved at build time.
export const dynamic = 'force-static';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/' },
    // The help centre's too: an article for two or more apps is canonical at www.liveworkspace.app/help
    // (liveworkspace/docs/specs/017-help/help-centre.md), and only its own sitemap lists it.
    sitemap: [
      'https://www.liveworkspace.app/sitemap.xml',
      'https://www.liveworkspace.app/help/sitemap.xml',
    ],
  };
}

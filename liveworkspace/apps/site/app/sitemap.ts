import type { MetadataRoute } from 'next';
import { proOn } from '@liveworkspace/subscription-ui/flag';
import {
  BLOG_APPS,
  BLOG_ARTICLES,
  BLOG_PATH,
  BLOG_TOPICS,
  SITE_ORIGIN,
  appPath,
  articlePath,
  articlesForApp,
  articlesForTopic,
  lastChanged,
  topicPath,
  type BlogArticle,
} from '@/lib/blog';

// Required for `output: 'export'`: resolved at build time.
export const dynamic = 'force-static';

// The blog (liveworkspace/docs/specs/010-site/site.md "The Blog", Search): its front page, every guide, and each app
// or topic filter that has a guide, each dated by the newest change to the guides it shows. A filter with none yet is
// a real page, but noindex and left out here.
function blogEntries(): MetadataRoute.Sitemap {
  const list = (path: string, articles: readonly BlogArticle[], priority: number) =>
    articles.length
      ? [
          {
            url: `${SITE_ORIGIN}${path}`,
            lastModified: lastChanged(articles),
            changeFrequency: 'weekly' as const,
            priority,
          },
        ]
      : [];
  return [
    ...list(BLOG_PATH, BLOG_ARTICLES, 0.7),
    ...BLOG_ARTICLES.map((article) => ({
      url: `${SITE_ORIGIN}${articlePath(article.slug)}`,
      lastModified: article.updated,
      changeFrequency: 'monthly' as const,
      priority: 0.6,
    })),
    ...BLOG_APPS.flatMap((app) => list(appPath(app), articlesForApp(app), 0.4)),
    ...BLOG_TOPICS.flatMap((topic) => list(topicPath(topic.id), articlesForTopic(topic.id), 0.4)),
  ];
}

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: 'https://www.liveworkspace.app/', changeFrequency: 'monthly', priority: 1 },
    // Organisations, for a company weighing liveworkspace up (liveworkspace/docs/specs/010-site/site.md "Organisations").
    {
      url: 'https://www.liveworkspace.app/organisations',
      changeFrequency: 'monthly',
      priority: 0.7,
    },
    // Comparison: points at each app's comparisons, which each app's sitemap lists.
    { url: 'https://www.liveworkspace.app/compare', changeFrequency: 'monthly', priority: 0.5 },
    // The Community, every app's posts together (each app's own gallery and posts are in that app's sitemap).
    { url: 'https://www.liveworkspace.app/community', changeFrequency: 'daily', priority: 0.6 },
    // Pricing, only where Pro is on in the build (liveworkspace/docs/specs/019-subscription/subscription.md).
    ...(proOn()
      ? [
          {
            url: 'https://www.liveworkspace.app/pricing',
            changeFrequency: 'monthly' as const,
            priority: 0.7,
          },
        ]
      : []),
    // Build with AI: the one MCP, for every app (liveworkspace/docs/specs/010-site/site.md "Build with AI").
    { url: 'https://www.liveworkspace.app/ai', changeFrequency: 'monthly', priority: 0.6 },
    // Build with CLI and Web Extension (liveworkspace/docs/specs/010-site/site.md "Build with CLI and Web Extension").
    { url: 'https://www.liveworkspace.app/cli', changeFrequency: 'monthly', priority: 0.5 },
    { url: 'https://www.liveworkspace.app/extension', changeFrequency: 'monthly', priority: 0.5 },
    { url: 'https://www.liveworkspace.app/telemetry', changeFrequency: 'daily', priority: 0.5 },
    // Status: every app's services, checked live (liveworkspace/docs/specs/010-site/site.md "Status").
    { url: 'https://www.liveworkspace.app/status', changeFrequency: 'daily', priority: 0.4 },
    // The help (/help) is the one help centre's (liveworkspace/apps/help), which lists its pages in its own sitemap
    // at /help/sitemap.xml.
    { url: 'https://www.liveworkspace.app/privacy', changeFrequency: 'yearly', priority: 0.3 },
    { url: 'https://www.liveworkspace.app/terms', changeFrequency: 'yearly', priority: 0.3 },
    { url: 'https://www.liveworkspace.app/licences', changeFrequency: 'monthly', priority: 0.2 },
    ...blogEntries(),
  ];
}

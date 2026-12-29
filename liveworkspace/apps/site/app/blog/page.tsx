import type { Metadata } from 'next';
import { BlogList } from '@/components/blog/BlogList';
import { BLOG_ARTICLES, BLOG_PATH } from '@/lib/blog';
import { listCrumbs } from '@/lib/blog/crumbs';
import { blogJsonLd, blogMetadata } from '@/lib/blog/seo';

// The blog's front page (liveworkspace/docs/specs/010-site/site.md "The Blog"): Thomas picked Option 1, Front Page,
// of the blog's designs: the lead guide, then the rest in a grid, filtered by app.

export const metadata: Metadata = blogMetadata({
  title: 'Blog',
  description:
    'Practical guides for teams: retrospectives, process maps, AI on your project board, virtual offices and team wikis, each with a board, plan or page to open.',
  path: BLOG_PATH,
  card: 'blog',
});

export default function BlogPage() {
  return (
    <BlogList
      articles={BLOG_ARTICLES}
      current="all"
      crumbs={listCrumbs()}
      jsonLd={[blogJsonLd(BLOG_ARTICLES)]}
    />
  );
}

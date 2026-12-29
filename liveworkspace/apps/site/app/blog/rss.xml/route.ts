import { BLOG_ARTICLES } from '@/lib/blog';
import { blogFeed } from '@/lib/blog/rss';

// The blog's feed (liveworkspace/docs/specs/010-site/site.md "The Blog", The feed), written once at build time.
export const dynamic = 'force-static';

export function GET() {
  return new Response(blogFeed(BLOG_ARTICLES), {
    headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' },
  });
}

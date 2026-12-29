import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ArticlePage } from '@/components/blog/ArticlePage';
import { BLOG_ARTICLES, articleBySlug, articlePath } from '@/lib/blog';
import { blogMetadata } from '@/lib/blog/seo';

// A guide at /blog/<slug> (liveworkspace/docs/specs/010-site/site.md "The Blog", The guide page), one static page
// each, built from lib/blog's data.

export const dynamicParams = false;

export function generateStaticParams() {
  return BLOG_ARTICLES.map((article) => ({ slug: article.slug }));
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const article = articleBySlug((await params).slug);
  if (!article) return {};
  return blogMetadata({
    title: article.title,
    description: article.description,
    path: articlePath(article.slug),
    card: `guide-${article.slug}`,
    article,
  });
}

export default async function GuidePage({ params }: Props) {
  const article = articleBySlug((await params).slug);
  if (!article) notFound();
  return <ArticlePage article={article} />;
}

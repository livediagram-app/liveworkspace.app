import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { BlogList } from '@/components/blog/BlogList';
import { BLOG_PATH, BLOG_TOPICS, articlesForTopic, topicById, topicPath } from '@/lib/blog';
import { blogMetadata, listBreadcrumbJsonLd } from '@/lib/blog/seo';

// A topic's guides at /blog/topic/<id> (liveworkspace/docs/specs/010-site/site.md "The Blog", Filters): the
// breadcrumb a guide shows leads here. The hero names the topic, and no app chip is on.

export const dynamicParams = false;

export function generateStaticParams() {
  return BLOG_TOPICS.map((topic) => ({ topic: topic.id }));
}

type Props = { params: Promise<{ topic: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const topic = topicById((await params).topic);
  if (!topic) return {};
  return blogMetadata({
    title: `${topic.name} Guides`,
    description: topic.description,
    path: topicPath(topic.id),
    card: `topic-${topic.id}`,
    noindex: articlesForTopic(topic.id).length === 0,
  });
}

export default async function TopicGuidesPage({ params }: Props) {
  const topic = topicById((await params).topic);
  if (!topic) notFound();
  return (
    <BlogList
      articles={articlesForTopic(topic.id)}
      current={null}
      eyebrow={
        <a href={BLOG_PATH} className="relative touch-target-y underline underline-offset-4">
          Blog
        </a>
      }
      title={topic.name}
      lede={topic.description}
      jsonLd={[listBreadcrumbJsonLd({ name: topic.name, path: topicPath(topic.id) })]}
    />
  );
}

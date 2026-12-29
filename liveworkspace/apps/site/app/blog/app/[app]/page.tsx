import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { BlogList } from '@/components/blog/BlogList';
import { BLOG_APPS, appPath, articlesForApp, isBlogApp } from '@/lib/blog';
import { blogMetadata, listBreadcrumbJsonLd } from '@/lib/blog/seo';

// An app's guides at /blog/app/<app> (liveworkspace/docs/specs/010-site/site.md "The Blog", Filters): the front
// page with its chip on. Every app has its page, so its chip always leads somewhere; one with no guides yet says so
// and is kept out of search (noindex, and not in the sitemap) until it has one.

export const dynamicParams = false;

export function generateStaticParams() {
  return BLOG_APPS.map((app) => ({ app }));
}

type Props = { params: Promise<{ app: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { app } = await params;
  if (!isBlogApp(app)) return {};
  return blogMetadata({
    title: `${app} Guides`,
    description: `Practical guides for teams using ${app}, each with a board, plan or page you can open and make your own.`,
    path: appPath(app),
    card: `app-${app}`,
    noindex: articlesForApp(app).length === 0,
  });
}

export default async function AppGuidesPage({ params }: Props) {
  const { app } = await params;
  if (!isBlogApp(app)) notFound();
  return (
    <BlogList
      articles={articlesForApp(app)}
      current={app}
      emptyApp={app}
      jsonLd={[listBreadcrumbJsonLd({ name: `${app} Guides`, path: appPath(app) })]}
    />
  );
}

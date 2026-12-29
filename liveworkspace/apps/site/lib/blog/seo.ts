import type { Metadata } from 'next';
import { breadcrumbJsonLd } from '@liveworkspace/ui/breadcrumb-json-ld';
import {
  BLOG_FEED_PATH,
  BLOG_PATH,
  SITE_ORIGIN,
  articlePath,
  cardPath,
  readMinutes,
  topicById,
  type BlogArticle,
  type BlogCard,
} from './index';

// Every blog page's head and structured data (liveworkspace/docs/specs/010-site/site.md "The Blog", Search): its
// own title, description, canonical address and share card, the feed linked from each page, and on a guide its
// BlogPosting and BreadcrumbList.

export const BLOG_NAME = 'liveworkspace Blog';

type PageInput = {
  /** The page's own title, before " · liveworkspace". */
  title: string;
  description: string;
  path: string;
  card: BlogCard;
  /** A guide is an article; the front page and its filters are websites. */
  article?: BlogArticle;
  /** A filter with no guides yet: a real page to land on, kept out of search. */
  noindex?: boolean;
};

export function blogMetadata({
  title,
  description,
  path,
  card,
  article,
  noindex,
}: PageInput): Metadata {
  const full = `${title} · liveworkspace`;
  const image = { url: cardPath(card), width: 1200, height: 630, alt: title };
  return {
    title: full,
    description,
    alternates: {
      canonical: path,
      types: { 'application/rss+xml': [{ url: BLOG_FEED_PATH, title: BLOG_NAME }] },
    },
    openGraph: {
      title: full,
      description,
      url: path,
      siteName: 'liveworkspace',
      locale: 'en_GB',
      images: [image],
      ...(article
        ? {
            type: 'article',
            publishedTime: `${article.published}T00:00:00Z`,
            modifiedTime: `${article.updated}T00:00:00Z`,
            section: topicById(article.topic)?.name,
          }
        : { type: 'website' }),
    },
    twitter: { card: 'summary_large_image', title: full, description, images: [image.url] },
    ...(noindex ? { robots: { index: false, follow: true } } : {}),
  };
}

const ORGANISATION = {
  '@type': 'Organization',
  name: 'liveworkspace',
  url: `${SITE_ORIGIN}/`,
  logo: {
    '@type': 'ImageObject',
    url: `${SITE_ORIGIN}/liveworkspace-icon-512.png`,
    width: 512,
    height: 512,
  },
};

/** A guide's BlogPosting (schema.org, with Google's article fields: headline, image, dates, author). */
export function blogPostingJsonLd(article: BlogArticle) {
  const url = `${SITE_ORIGIN}${articlePath(article.slug)}`;
  return {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    '@id': `${url}#article`,
    mainEntityOfPage: { '@type': 'WebPage', '@id': url },
    url,
    headline: article.title,
    description: article.description,
    image: [`${SITE_ORIGIN}${cardPath(`guide-${article.slug}`)}`],
    datePublished: article.published,
    dateModified: article.updated,
    inLanguage: 'en-GB',
    timeRequired: `PT${readMinutes(article)}M`,
    articleSection: topicById(article.topic)?.name,
    keywords: [article.searchTerm, ...article.apps].join(', '),
    author: ORGANISATION,
    publisher: ORGANISATION,
    isPartOf: { '@type': 'Blog', '@id': `${SITE_ORIGIN}${BLOG_PATH}#blog`, name: BLOG_NAME },
  };
}

/** A guide's trail: Home, Blog, its topic, the guide. */
export function articleBreadcrumbJsonLd(article: BlogArticle) {
  const topic = topicById(article.topic);
  return breadcrumbJsonLd([
    { name: 'Home', url: `${SITE_ORIGIN}/` },
    { name: 'Blog', url: `${SITE_ORIGIN}${BLOG_PATH}` },
    ...(topic ? [{ name: topic.name, url: `${SITE_ORIGIN}${BLOG_PATH}/topic/${topic.id}` }] : []),
    { name: article.title, url: `${SITE_ORIGIN}${articlePath(article.slug)}` },
  ]);
}

/** A list page's trail: Home, Blog, and the filter when it is one. */
export function listBreadcrumbJsonLd(filter?: { name: string; path: string }) {
  return breadcrumbJsonLd([
    { name: 'Home', url: `${SITE_ORIGIN}/` },
    { name: 'Blog', url: `${SITE_ORIGIN}${BLOG_PATH}` },
    ...(filter ? [{ name: filter.name, url: `${SITE_ORIGIN}${filter.path}` }] : []),
  ]);
}

/** The front page's Blog, naming each guide it lists. */
export function blogJsonLd(articles: readonly BlogArticle[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Blog',
    '@id': `${SITE_ORIGIN}${BLOG_PATH}#blog`,
    name: BLOG_NAME,
    url: `${SITE_ORIGIN}${BLOG_PATH}`,
    inLanguage: 'en-GB',
    publisher: ORGANISATION,
    blogPost: articles.map((a) => ({
      '@type': 'BlogPosting',
      headline: a.title,
      url: `${SITE_ORIGIN}${articlePath(a.slug)}`,
      datePublished: a.published,
      dateModified: a.updated,
    })),
  };
}

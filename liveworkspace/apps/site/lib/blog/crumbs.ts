import type { BreadcrumbItem } from '@liveworkspace/ui';
import { BLOG_PATH, topicById, topicPath, type BlogArticle } from './index';

// Every blog page's breadcrumb trail, after its Home root (liveworkspace/docs/specs/010-site/site.md "The Blog",
// The breadcrumb): each level links to its page and the page open is last, as text. The bar draws it and its
// BreadcrumbList from the same list, so the two never drift.

const BLOG_CRUMB: BreadcrumbItem = { label: 'Blog', href: BLOG_PATH };

/** The front page's trail (`current` left out), or a filter's: Blog, then the filter. */
export function listCrumbs(current?: string): BreadcrumbItem[] {
  return current ? [BLOG_CRUMB, { label: current }] : [{ label: 'Blog' }];
}

/** A guide's trail: Blog, its topic, the guide. */
export function articleCrumbs(article: BlogArticle): BreadcrumbItem[] {
  const topic = topicById(article.topic);
  return [
    BLOG_CRUMB,
    ...(topic ? [{ label: topic.name, href: topicPath(topic.id) }] : []),
    { label: article.title },
  ];
}

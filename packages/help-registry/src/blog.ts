// The liveworkspace Blog as a search reads it (liveworkspace/docs/specs/010-site/site.md "Searching the Blog"): the
// shape of its index, which the site writes, and where it and the articles are. The blog lives on liveworkspace.app, so
// every address takes the origin to read it from: '' on the blog itself.

import type { AppId } from './apps';
import { withQuery } from './hrefs';
import { fetchIndex, loadOnce, type Searchable } from './search';

export const BLOG_INDEX_PATH = '/blog/search-index.json';

export type BlogSearchEntry = Required<Searchable> & {
  slug: string;
  apps: readonly AppId[];
  /** The day its words last changed, `YYYY-MM-DD`. */
  updated: string;
  /** Minutes to read it. */
  minutes: number;
};

export const blogArticleUrl = (origin: string, slug: string): string => `${origin}/blog/${slug}`;

/** The blog's front page on a search. */
export const blogSearchUrl = (origin: string, query: string): string =>
  withQuery(`${origin}/blog`, query);

/** The blog's index, read from `origin` once a page. */
export const loadBlogIndex = loadOnce((origin: string) =>
  fetchIndex<BlogSearchEntry>(`${origin}${BLOG_INDEX_PATH}`),
);

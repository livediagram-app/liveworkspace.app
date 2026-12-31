'use client';

// The liveworkspace Blog in a Search panel (liveworkspace/docs/specs/010-site/site.md "Searching the Blog"): the few
// articles a query finds in the blog's index, ranked as the help centre ranks its own. The index comes from
// liveworkspace.app with the first query long enough to search, never before. Its own entry point
// (`@liveworkspace/explorer/blog-search`), so an editor's lazily loaded panel takes only this.

import { useEffect, useMemo, useState } from 'react';
import {
  blogArticleUrl,
  blogOriginFor,
  blogSearchUrl,
  loadBlogIndex,
  type BlogSearchEntry,
} from '@liveworkspace/help-registry/blog';
import { MIN_QUERY, rankArticles } from '@liveworkspace/help-registry/search';

/** How many articles a Search panel lists before the row for all of them. */
export const BLOG_GROUP_MAX = 3;

/** A blog result in a Search panel; `href` is absolute, on liveworkspace.app. */
export type BlogResult = { id: string; title: string; href: string };

const NONE: readonly BlogResult[] = [];

/** The Blog group for the trimmed query `q`: the best few articles, then the row for all of them, and whether the index
 *  is still on its way (so a panel never says nothing matched too soon). Nothing when `on` is false, on a local page
 *  with no local site to ask (blogOriginFor), or when the index can't be read, which is tried again with the next change to the query. */
export function useBlogSearch(
  on: boolean,
  q: string,
): { results: readonly BlogResult[]; pending: boolean } {
  const origin = typeof window === 'undefined' ? null : blogOriginFor(window.location.host);
  const wanted = on && origin !== null && q.length >= MIN_QUERY;
  const [index, setIndex] = useState<readonly BlogSearchEntry[] | null>(null);
  const [failedFor, setFailedFor] = useState<string | null>(null);
  useEffect(() => {
    if (!wanted || index || origin === null) return;
    let live = true;
    loadBlogIndex(origin).then(
      (loaded) => live && setIndex(loaded),
      () => live && setFailedFor(q),
    );
    return () => {
      live = false;
    };
  }, [wanted, index, origin, q]);
  const results = useMemo(() => {
    if (!wanted || !index || origin === null) return NONE;
    const found = rankArticles(index, q);
    const list: BlogResult[] = found.slice(0, BLOG_GROUP_MAX).map((a) => ({
      id: `blog:${a.slug}`,
      title: a.title,
      href: blogArticleUrl(origin, a.slug),
    }));
    if (found.length > BLOG_GROUP_MAX)
      list.push({
        id: 'blog:all',
        title: `All ${found.length} Blog Articles`,
        href: blogSearchUrl(origin, q),
      });
    return list;
  }, [wanted, index, origin, q]);
  return { results, pending: wanted && !index && failedFor !== q };
}

// What the blog's search needs only once there is a search (liveworkspace/docs/specs/010-site/site.md "Searching the
// Blog"): its index, the ranking and what draws the guides found. Its own chunk, asked for by use-blog-search.ts, so a
// reader who never searches downloads none of it.

import { loadBlogIndex, type BlogSearchEntry } from '@liveworkspace/help-registry/blog';
import { rankArticles } from '@liveworkspace/help-registry/search';

export { GuideDrop } from './GuideDrop';
export { GuideResults } from './GuideResults';

export async function loadFind(): Promise<(query: string) => readonly BlogSearchEntry[]> {
  const index = await loadBlogIndex('');
  return (query) => rankArticles(index, query);
}

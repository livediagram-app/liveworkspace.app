import type { BlogSearchEntry } from '@liveworkspace/help-registry/blog';
import { BLOG_ARTICLES, articleWords, readMinutes, topicById, type BlogArticle } from './index';

// The blog's search index (liveworkspace/docs/specs/010-site/site.md "Searching the Blog"), built from the list every
// blog page is built from, so a guide is found from the deploy that publishes it. Build time only.

/** Every word a reader reads in a guide that its title, summary and keywords don't already hold, once each and sorted,
 *  so the file compresses well. */
function ownWords(article: BlogArticle, known: string): string {
  const words = new Set<string>();
  for (const raw of `${article.description} ${articleWords(article)}`
    .toLowerCase()
    .split(/[^\p{L}\p{N}'’.-]/u)) {
    const word = trimMarks(raw);
    if (word && !known.includes(word)) words.add(word);
  }
  return [...words].sort().join(' ');
}

// A word without the dots, dashes and quotes round it ("3.5" and "stand-up" keep theirs).
function trimMarks(word: string): string {
  let start = 0;
  let end = word.length;
  while (start < end && "'’.-".includes(word[start]!)) start++;
  while (end > start && "'’.-".includes(word[end - 1]!)) end--;
  return word.slice(start, end);
}

function entryOf(article: BlogArticle): BlogSearchEntry {
  const topic = topicById(article.topic)?.name ?? '';
  const keywords = [article.searchTerm, topic, ...article.apps].join(' ').toLowerCase();
  return {
    slug: article.slug,
    title: article.title,
    description: article.summary,
    keywords,
    words: ownWords(article, `${article.title} ${article.summary} ${keywords}`.toLowerCase()),
    apps: article.apps,
    updated: article.updated,
    minutes: readMinutes(article),
  };
}

export const blogSearchIndex = (
  articles: readonly BlogArticle[] = BLOG_ARTICLES,
): BlogSearchEntry[] => articles.map(entryOf);

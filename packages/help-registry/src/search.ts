// The one article search (liveworkspace/docs/specs/017-help/help-centre.md "Search"): what the help centre's search
// box, the blog's (liveworkspace/docs/specs/010-site/site.md "Searching the Blog") and the apps' Search panels rank
// their articles with, how short a query may be, and how an index is loaded once and kept.

import { cutText } from '@liveworkspace/model-core/text-cut';
import { QUERY_MAX } from './query';

export { MIN_QUERY } from './query';

/** What the ranking reads of an article. */
export type Searchable = {
  title: string;
  description: string;
  keywords: string;
  /** Every word of the article, lower case, one space between them (the blog's index; the help centre's has none). They
   *  match from the start of a word, below everything else. */
  words?: string;
};

// The marks round a typed word that are never part of what it looks for.
const MARKS = '?!,.;:"“”()';

/** A query's words, lower case, each without the punctuation round it. Only the first QUERY_MAX characters are read, so
 *  a pasted page costs no more than a long question. */
export function queryWords(query: string): string[] {
  const words: string[] = [];
  for (const raw of cutText(query.trim(), QUERY_MAX).toLowerCase().split(/\s+/)) {
    let start = 0;
    let end = raw.length;
    while (start < end && MARKS.includes(raw[start]!)) start++;
    while (end > start && MARKS.includes(raw[end - 1]!)) end--;
    // Punctuation alone is still what was typed.
    const word = end > start ? raw.slice(start, end) : raw;
    if (word) words.push(word);
  }
  return words;
}

// Every rank a match in the title, description or keywords can have is below this: at most QUERY_MAX words.
const IN_WORDS = 1000;

/**
 * The articles matching `query` (case-insensitive, on title, description and keywords), best first: a title that
 * starts with the query, then a title with a word starting with it, then a title containing it, then a match in
 * the description, then one in the keywords alone, then (for a query of several words) an article holding every
 * word somewhere across the three, those with more of the words in the title first: "export png" finds Exporting
 * Diagrams. Last, where the articles carry their own words, one that needs them, the fewer the better, then those with more
 * of the words in the title. The given order breaks ties.
 */
export function rankArticles<T extends Searchable>(articles: readonly T[], query: string): T[] {
  const words = queryWords(query);
  const phrase = words.join(' ');
  // Ranks 5 and up: every word found across the three fields, fewer of them outside the title ranking higher.
  const rank = (a: T): number => {
    const title = a.title.toLowerCase();
    if (title.startsWith(phrase)) return 0;
    if (title.includes(` ${phrase}`)) return 1;
    if (title.includes(phrase)) return 2;
    if (a.description.toLowerCase().includes(phrase)) return 3;
    if (a.keywords.toLowerCase().includes(phrase)) return 4;
    if (words.length < 2 && !a.words) return -1;
    const hay = `${title} ${a.description} ${a.keywords}`.toLowerCase();
    const outside = words.filter((w) => !hay.includes(w));
    const offTitle = words.filter((w) => !title.includes(w)).length;
    if (outside.length === 0) return 5 + offTitle;
    if (!a.words) return -1;
    const own = ` ${a.words}`;
    return outside.every((w) => own.includes(` ${w}`)) ? IN_WORDS * outside.length + offTitle : -1;
  };
  return articles
    .map((a) => ({ a, r: rank(a) }))
    .filter(({ r }) => r >= 0)
    .sort((x, y) => x.r - y.r)
    .map(({ a }) => a);
}

/** The words of `article` that a query found it by and its title and description don't show ("burndown" for "burn"), each
 *  once: what a result says to explain itself. */
export function wordsFound(article: Searchable, query: string): string[] {
  const shown = `${article.title} ${article.description}`.toLowerCase();
  const own = ` ${article.words ?? ''} `;
  const found = new Set<string>();
  for (const word of queryWords(query)) {
    if (shown.includes(word)) continue;
    const at = own.indexOf(` ${word}`);
    if (at >= 0) found.add(own.slice(at + 1, own.indexOf(' ', at + 1)));
  }
  return [...found];
}

/** A search index, fetched as the JSON a build wrote. */
export async function fetchIndex<T>(url: string): Promise<T[]> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`[article-search] ${url}: ${res.status}`);
  return (await res.json()) as T[];
}

/** `load` run once for each key and its answer kept for the page's life; one that fails is dropped, so the next ask
 *  loads again. */
export function loadOnce<K, T>(load: (key: K) => Promise<T>): (key: K) => Promise<T> {
  const loads = new Map<K, Promise<T>>();
  return (key) => {
    let loading = loads.get(key);
    if (!loading) {
      loading = load(key).catch((err: unknown) => {
        loads.delete(key);
        throw err;
      });
      loads.set(key, loading);
    }
    return loading;
  };
}

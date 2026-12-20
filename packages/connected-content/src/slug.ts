// A post's or docs page's address segment, made from its title (connected-content.md "Articles": `Spring Menu Notes`
// -> `spring-menu-notes`): the platform's one address-from-a-title rule, at most 60 characters, unique among those
// already taken (`-2`, `-3`).
import { addressFrom, uniqueAddress } from '@liveworkspace/article/article-html';

/** Segments a generated page may not take: the site's own files and the docs' search index. */
const RESERVED = new Set(['feed', 'search', 'index', 'api', '404']);

export function slugOf(title: string, taken: ReadonlySet<string>): string {
  const base = addressFrom(title, 60, 'post');
  return uniqueAddress(RESERVED.has(base) ? `${base}-page` : base, taken);
}

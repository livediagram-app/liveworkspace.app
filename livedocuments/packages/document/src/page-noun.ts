// The word every surface calls a page by (docs/specs/007-editor/pages-mode.md "Words for a page"): the tab's kind word,
// so a deck says Slide, a stack Card, and an infographic or an article Page, never a mix (Work Tracker 1654). And a
// slide's remembered layout (pages-mode.md "A new slide's layout", Work Tracker 1653). Pure.
import type { Page } from './page';
import { MAX_PAGES } from './page-sizes';

export type PageNoun = 'Slide' | 'Card' | 'Page';

/** The kind word for a page of `kind`: Slide, Card, else Page (an infographic page, an article's, an unchosen one). */
export function pageNoun(kind: Page['kind']): PageNoun {
  if (kind === 'slide') return 'Slide';
  if (kind === 'flashcard') return 'Card';
  return 'Page';
}

/** The kind word for many pages of `kind`: Slides, Cards, else Pages ("Stack Slides", Work Tracker 1660). */
export function pageNounPlural(kind: Page['kind']): `${PageNoun}s` {
  return `${pageNoun(kind)}s`;
}

/** The page limit in the tab's kind word: "A tab holds up to 100 slides" (Work Tracker 1660). */
export function pageLimitWords(kind: Page['kind']): string {
  return `A tab holds up to ${MAX_PAGES} ${pageNounPlural(kind).toLowerCase()}`;
}

/** A page's place in its kind word: "Slide 2", "Card 2", "Page 2". `index` is 0-based. */
export function pagePlaceName(page: Pick<Page, 'kind'>, index: number): string {
  return `${pageNoun(page.kind)} ${index + 1}`;
}

// A stored layout reference is a PageLayoutId's shape, kept short.
const LAYOUT_REF_MAX = 64;

/** Whether `v` reads as a stored slide layout reference (`Page.layout`): 1 to 64 of `a` to `z`, digits and `-`. */
export function isPageLayoutRef(v: unknown): v is string {
  if (typeof v !== 'string' || v.length === 0 || v.length > LAYOUT_REF_MAX) return false;
  for (let i = 0; i < v.length; i++) {
    const c = v.charCodeAt(i);
    const ok = (c >= 97 && c <= 122) || (c >= 48 && c <= 57) || c === 45;
    if (!ok) return false;
  }
  return true;
}

/** `pages` with slide `pageId` remembering `layout` as the layout last placed on it; the same array when nothing
 *  changes (another kind, an unknown page, the same layout, a malformed reference). */
export function pagesWithLayout(
  pages: readonly Page[],
  pageId: string,
  layout: string,
): readonly Page[] {
  if (!isPageLayoutRef(layout)) return pages;
  let changed = false;
  const next = pages.map((p) => {
    if (p.id !== pageId || p.kind !== 'slide' || p.layout === layout) return p;
    changed = true;
    return { ...p, layout };
  });
  return changed ? next : pages;
}

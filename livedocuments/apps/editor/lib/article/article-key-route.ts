// Which article the keyboard writes in with no caret placed yet (docs/specs/007-editor/article-pages.md "Letters
// always write" and "An empty article opens with the caret in its title", Work Tracker 1651): on an article tab a
// printable key with nothing selected is the writing's, never a canvas shortcut (H switching to the hand tool, S
// opening Search Elements), and an empty article's title takes the caret as the tab opens. No ProseMirror here: the
// editor's keyboard shortcuts load with the page, the writing's code with the first article
// (document-lazy-load.test.ts).
import { pageKindOf, type ArticleBlock, type Page } from '@livedocuments/document';
import { currentPageIdNow } from '@/lib/current-page-kind';
import { articleHandleOf, getActiveArticle } from './article-editor-store';

/**
 * The article a key typed with no caret writes into: on an article tab only, the one being worked on, else the one
 * on the page in view, else the tab's first. Null on any other kind of tab, where the keys stay the canvas's.
 */
export function articleForKeys(
  pages: readonly Pick<Page, 'id' | 'kind' | 'flow'>[],
  currentPageId: string | null,
  workedOn: string | null,
): string | null {
  const first = pages[0];
  if (!first || pageKindOf(first) !== 'article') return null;
  if (workedOn && pages.some((p) => p.flow === workedOn)) return workedOn;
  const current = currentPageId ? pages.find((p) => p.id === currentPageId)?.flow : undefined;
  return current ?? pages.find((p) => p.flow)?.flow ?? null;
}

/** Whether an article's writing holds nothing: only text blocks, none with a character or a footnote in it. */
export function articleBlocksEmpty(blocks: readonly ArticleBlock[]): boolean {
  return blocks.every((b) =>
    b.type === 'code'
      ? b.text === ''
      : (b.type === 'paragraph' || b.type === 'list') &&
        b.runs.every((r) => r.text === '' && !r.fn),
  );
}

/**
 * The article whose title takes the caret as the tab opens (docs/specs/007-editor/article-pages.md "An empty article
 * opens with the caret in its title"): an article tab's first article, when its writing is empty. Null otherwise.
 */
export function emptyArticleToOpen(
  pages: readonly Pick<Page, 'id' | 'kind' | 'flow'>[],
  flows: Readonly<Record<string, { blocks: readonly ArticleBlock[] } | undefined>>,
): string | null {
  const flow = articleForKeys(pages, null, null);
  const doc = flow ? flows[flow] : undefined;
  return flow && doc && articleBlocksEmpty(doc.blocks) ? flow : null;
}

/**
 * A printable key pressed on an article tab with nothing selected and no caret anywhere: typed into the article
 * articleForKeys picks. True when the writing took it, so the canvas's shortcut for the key never runs.
 */
export function typeKeyIntoArticle(
  pages: readonly Pick<Page, 'id' | 'kind' | 'flow'>[],
  char: string,
): boolean {
  const workedOn = getActiveArticle()?.handle.flow ?? null;
  const flow = articleForKeys(pages, currentPageIdNow(), workedOn);
  if (!flow) return false;
  return articleHandleOf(flow)?.typeIn(char, flow === workedOn) ?? false;
}

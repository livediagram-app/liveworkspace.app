// Where a file from the Explorer lands, and how big (liveworkspace/docs/specs/004-index/linked-files.md "The size it lands
// at"): a photo the width of an article's writing, larger on a slide, which is read from further off.
import {
  linkedFileArticleSize,
  linkedFilePageScale,
  linkedFileSize,
  type LinkedFile,
} from '@liveworkspace/element-model/linked-file';
import {
  articlesOf,
  layOutPages,
  pageAt,
  pageContentBox,
  pagesOf,
  type Tab,
} from '@livedocuments/document';
import { articleTextBox } from './article/article-flow-geometry';
import { getActiveArticle } from './article/article-editor-store';

type Point = { x: number; y: number };

export function linkedFileSizeOn(
  tab: Tab,
  file: LinkedFile,
  at: Point,
): { width: number; height: number } {
  if (!tab.pages) return linkedFileSize(file);
  const pages = layOutPages(pagesOf(tab));
  const page = pageAt(pages, at);
  if (!page) return linkedFileSize(file);
  if (page.kind === 'article' && page.flow) {
    const text = articleTextBox(pages, page.flow, articlesOf(tab)[page.flow]?.style);
    return linkedFileArticleSize(file, Math.round(text.width));
  }
  return linkedFileSize(file, linkedFilePageScale(pageContentBox(page).width));
}

/** Just under the caret's line in the article being written, where a file chosen from the palette goes; null with none. */
export function articleCaretSpot(): Point | null {
  const caret = getActiveArticle()?.handle.caretCanvasPoint();
  return caret ? { x: caret.x, y: caret.y + 30 } : null;
}

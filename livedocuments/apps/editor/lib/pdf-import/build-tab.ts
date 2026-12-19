// A PDF's stored page pictures built into a tab (docs/specs/020-import-export/pdf-import.md "Each page becomes a
// picture"; the blueprint's "buildPdfTab"): a slide page or an article page per PDF page, each holding one picture as
// large as fits, centred, full-bleed when the shapes match. Pure.

import {
  layOutPages,
  newSlidePage,
  nextArticleBlockId,
  nextArticleFlowId,
  nextPageId,
  pagesOf,
  withArticleFlow,
  withArticlePageCount,
  withPageKindChosen,
  type Element,
  type ImageElement,
  type Page,
  type Tab,
} from '@livedocuments/document';
import type { ImportImageOutcome } from '../import-images';
import {
  articleSizeForPdf,
  fitInside,
  slideSizeForPdf,
  type PdfPageKind,
  type PdfPageSize,
} from './layout';

/** One PDF page, drawn and handed to the image pipeline. */
export type PdfPagePicture = PdfPageSize & { alt: string; outcome: ImportImageOutcome };

function blankTab(tabName: string, pages: Page[]): Tab {
  return {
    id: crypto.randomUUID(),
    name: tabName.trim() || 'Imported',
    elements: [],
    pages,
    templateChosen: true,
  };
}

function slideTab(first: PdfPageSize, count: number, tabName: string): Tab {
  const size = slideSizeForPdf(first);
  const pages: Page[] = [];
  for (let i = 0; i < count; i++) pages.push(newSlidePage(nextPageId(pages), size));
  // A deck holds no articles: the receiving tab's would otherwise linger (mergeImportedTab keeps what is absent).
  return { ...blankTab(tabName, pages), articles: {} };
}

function articleTab(first: PdfPageSize, count: number, tabName: string): Tab {
  const flow = nextArticleFlowId();
  const orientation = first.widthPt > first.heightPt ? 'landscape' : 'portrait';
  const blank = blankTab(tabName, [
    { id: nextPageId([]), orientation, size: articleSizeForPdf(first) },
  ]);
  const chosen = withPageKindChosen(blank, pagesOf(blank)[0]!.id, 'article', flow)!;
  // The writing is one empty paragraph: the pictures are loose elements in front of it, so every page stays.
  const written = withArticleFlow(chosen, flow, {
    blocks: [{ id: nextArticleBlockId(), type: 'paragraph', runs: [] }],
  });
  return withArticlePageCount(written, flow, count);
}

function pictureElement(
  picture: PdfPagePicture,
  box: { x: number; y: number; width: number; height: number },
): ImageElement {
  const stored = picture.outcome.ok ? picture.outcome : undefined;
  return {
    id: crypto.randomUUID(),
    type: 'image',
    ...box,
    imageId: stored?.imageId ?? null,
    ...(stored ? { naturalWidth: stored.width, naturalHeight: stored.height } : {}),
    ...(picture.alt ? { alt: picture.alt } : {}),
    aspectLocked: true,
  };
}

/** The tab a PDF import makes: `pictures` in page order, at least one. */
export function buildPdfTab(
  pictures: readonly PdfPagePicture[],
  kind: PdfPageKind,
  tabName: string,
): Tab {
  const first = pictures[0]!;
  const tab =
    kind === 'slide'
      ? slideTab(first, pictures.length, tabName)
      : articleTab(first, pictures.length, tabName);
  const laid = layOutPages(pagesOf(tab));
  const elements: Element[] = pictures.map((picture, i) =>
    pictureElement(picture, fitInside(laid[i]!.rect, picture)),
  );
  return { ...tab, elements };
}

// Pages mode's pages (docs/specs/007-editor/pages-mode.md): the shared hook
// (@liveworkspace/workbench/hooks/editor/usePagesMode: the row, framing a page, the rest snap, the page you were last
// on, a page just added coming into view) bound to this editor's pages through its kit, with what is its own added to
// the view: the knowledgebase's accent and the style its writing is drawn with.
import { type RefObject } from 'react';
import {
  articleMarginPx,
  articlesOf,
  knowledgeArticleStyle,
  pageFitBox,
  isContinuousPage,
  pagesOf,
  layOutPages,
  pageKindOf,
  withContentOnAPage,
  type ArticleStyle,
  type LaidOutPage,
  type Page,
  type Tab,
} from '@liveknowledge/document';
import { besideSideInsets, computeFitBelow } from '@liveworkspace/workbench/lib/viewport';
import { computeReadingFrame } from '@/lib/reading-frame';
import { sideChromeInsets } from '@/lib/side-chrome-insets';
import { topStripInset } from '@/lib/top-strip-inset';
import { track } from '@/lib/telemetry';
import { knowledgeThemeAccent } from '@/lib/knowledge-style/knowledge-accent';
import { useKnowledgeStyle } from '@/lib/knowledge-style/knowledge-style-store';
import type { ArticlesView } from './useArticles';
import type { ViewPose } from '@liveworkspace/workbench/lib/viewport-glide';
import type { View } from '@liveworkspace/workbench/lib/viewport-store';
import {
  usePagesMode as useSharedPagesMode,
  type PagesModeKit,
  type PagesModeMeasure,
} from '@liveworkspace/workbench/hooks/editor/usePagesMode';
import { lastPageKey } from '@liveworkspace/workbench/lib/last-page';
import { setCurrentPageKind } from '@/lib/current-page-kind';
import { useLastPage } from '@liveworkspace/workbench/hooks/editor/useLastPage';
import { textHasCaretIn, usePageSnap } from '@liveworkspace/workbench/hooks/editor/usePageSnap';
import { pageViewportOf } from '@/lib/page-surface/page-viewport-store';
import { getActiveArticle } from '@/lib/article/article-editor-store';

// What this editor hands the shared pages (@liveworkspace/workbench/hooks/editor/usePagesMode): its page model, how it
// measures the canvas and frames a page (an article page read for writing on a phone, a continuous page always read),
// and its snap and last-page hooks.
const KIT: PagesModeKit<Tab, Page, LaidOutPage, PagesModeMeasure> = {
  pagesOf,
  layOutPages,
  setCurrentPage: (page) => setCurrentPageKind(pageKindOf(page), page.id),
  // Below the Toolbar strip, beside the Contents panel wherever it sits (docs/specs/007-editor/pages-mode.md
  // "Contents"), so a page centres in what shows beside it. `settling`: the snap's measure as the view rests, which
  // keeps the tray's room a page was framed with (the tray going never moves the page).
  measure: (canvas, settling) => ({
    width: canvas.offsetWidth,
    height: canvas.offsetHeight,
    inset: topStripInset(canvas, settling),
    sides: sideChromeInsets(canvas),
  }),
  // A page (the first by default) below a top strip, seen whole, whatever its kind: the page itself, so turning or
  // resizing one frames it again (page-edits). `read` frames an article page to be written on a phone instead.
  frameFor: (m, page, read, tab) => {
    const { inset, sides } = m;
    const size = { width: m.width - sides.left - sides.right, height: m.height };
    const doc = page?.flow ? articlesOf(tab)[page.flow] : undefined;
    // A continuous page is read, never fitted whole: fitting a page as tall as its writing would zoom it out of
    // sight (docs/specs/030-knowledgebase/knowledgebases-and-pages.md "The continuous page").
    const reads = read || (!!page && isContinuousPage(page));
    return besideSideInsets(
      reads && page && doc
        ? computeReadingFrame(size, page.rect, inset, articleMarginPx(doc.style))
        : computeFitBelow(size, pageFitBox(page), inset),
      sides,
    );
  },
  sideInsets: sideChromeInsets,
  // Not on a page read in its own scrolled column (the page surface, which has no zoom and no panning): its view moves
  // down the page as the column scrolls, so a snap there would frame the page's top and scroll the reader back up at
  // the next click, the moment after On This Page or a found passage scrolled to what they picked (WI-1372).
  snapOn: (viewport) => !pageViewportOf(viewport),
  // The caret is in text on the canvas: an article's writing, or a label, cell or line being written on, which a
  // phone's keyboard pans into sight (useKeyboardAvoidance).
  writing: (canvas) =>
    getActiveArticle()?.focused === true || textHasCaretIn(canvas, document.activeElement),
  usePageSnap,
  useLastPage,
  lastPageKey,
  withContentOnAPage,
  putOnAPageSaid: () => 'Put onto a page that fits it. Undo takes the page away.',
  trackPutOnAPage: () => track('Tab', 'Changed', 'PageFitToContent'),
};

export type PagesModeView = {
  pages: LaidOutPage[];
  // The whole row, when `pages` shows only some of it (a page slide presenting): a document's
  // writing is laid out across all of its pages whichever of them are shown.
  rowPages?: LaidOutPage[];
  // Frames one page in the view (its label's press).
  focusPage: (pageId: string) => void;
  // Fit (the zoom cluster's, Shift+1) in Pages: frames the page nearest the middle of what shows
  // beside the Contents sidebar, not the whole tab (docs/specs/007-editor/pages-mode.md
  // "Contents" "Framing beside it").
  fitPageInView: () => void;
  // An article page framed for writing on a phone: its text column across the screen.
  readPage: (pageId: string) => void;
  // A finger's pan over an article page begun from the view now: moves it by a screen-px drag.
  // Absent where nothing pans the view from a page (presenting).
  panFrom?: () => (dx: number, dy: number) => void;
  // Whether the view is on its way to a page just added, duplicated or gone back to (the go-to waiting for its page, or
  // its glide under way): the caret's reveal holds off then, as the frame brings the page's writing into view and a
  // reveal begun from where the view was would pull it back short (pages-mode.md "A new page comes into view").
  framing?: () => boolean;
  // The tab theme's accent: a document's accent unless it picked one of its own.
  themeAccent: string;
  // The style every page's writing is drawn with (page-surface.md "Knowledgebase Style"): the knowledgebase's own,
  // the same object while it holds, so a flow handed it re-lays out only when the style changes.
  articleStyle: ArticleStyle;
  // The articles' writing on the pages (useArticles), composed in by the editor.
  articles?: ArticlesView | null;
};

export function usePagesMode(deps: {
  activeTab: Tab;
  canEdit: boolean;
  tabLoaded: boolean;
  commitTabs: (map: (ts: Tab[]) => Tab[]) => void;
  canvasMainRef: RefObject<HTMLElement | null>;
  setViewportZoom: (zoom: number) => void;
  setViewportOffset: (offset: { x: number; y: number }) => void;
  // The view now, for a page framed with a glide from wherever the view is.
  getViewport: () => ViewPose;
  clearSelection: () => void;
  toastInfo: (message: string) => void;
  // Given the landing framing, so the fit on landing
  // on a tab (useTabEntryEffects) frames the page you were last on (else the first), not the
  // whole row of pages.
  frameFirstPageRef?: RefObject<(() => void) | null>;
  // The document's id and the view's store, so the page you were last on is remembered per tab
  // in this browser (useLastPage); without either, landing frames the first page.
  documentId?: string;
  viewport?: { get: () => View; subscribe: (listener: () => void) => () => void };
  // A new document by its flow id, so its writing can take the caret.
  onArticleCreated?: (flow: string) => void;
  // The view is not this person's to snap onto a page: following someone, or presenting.
  snapSuspended?: () => boolean;
}): PagesModeView {
  const core = useSharedPagesMode(KIT, { ...deps, itemId: deps.documentId });
  const { pages } = core;
  // The knowledgebase's theme, not a tab's (page-surface.md "Knowledgebase Style").
  const knowledgeStyle = useKnowledgeStyle(deps.documentId);
  const shared = {
    pages,
    focusPage: core.focusPage,
    fitPageInView: core.fitPageInView,
    readPage: core.readPage,
    panFrom: core.panFrom,
    framing: core.framing,
    // The writing's accent: the theme's (lime for the product's own), or the one someone picked.
    themeAccent: knowledgeThemeAccent(knowledgeStyle.theme),
    articleStyle: knowledgeArticleStyle(knowledgeStyle),
  };
  return shared;
}

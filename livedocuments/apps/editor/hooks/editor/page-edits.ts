// The edits to a Pages tab's pages (docs/specs/007-editor/pages-mode.md): the shared ones (lock, turn, resize, rename,
// paint, move and delete a page; @liveworkspace/workbench/hooks/editor/page-edits) bound to this editor's page model,
// with what is its own added: an infographic, article, slide or flashcard page added, chosen, inserted, described or
// duplicated, Tidy Up, the splits and a layout. On an article page (docs/specs/007-editor/article-pages.md) each acts
// on the whole document: its pages share their size, orientation and background, and move, copy and go as one. Each is
// one tab edit (one undo step, synced to everyone) that moves the content of every page it shifts along with it
// (withPages), re-reading the tab at commit time so two quick edits compose.
import {
  elementIdsOnPage,
  layOutPages,
  MAX_PAGES,
  nextArticleFlowId,
  nextPageId,
  pageHasOrientation,
  pageKindOf,
  pageSizesFor,
  pagesOf,
  pageUnits,
  tabPageKind,
  withPageKindChosen,
  withDefaultPageBackgrounds,
  type ThemeDefinition,
  PAGE_NAME_MAX,
  withPageInkFor,
  pageAdded,
  pageAddedLike,
  pageInsertedLike,
  pageBackgroundSet,
  pageDuplicated,
  pageLockRefuses,
  pageLockSet,
  pageMovedTo,
  pageRemoved,
  pageRenamed,
  pageResized,
  pagesSharing,
  pageTurned,
  type InkMemory,
  type LaidOutPage,
  type Page,
  type PageKind,
  type Tab,
} from '@livedocuments/document';
import {
  sharedPageEdits,
  type PageEditsModel,
} from '@liveworkspace/workbench/hooks/editor/page-edits';
import { sameFill, withBackgroundPatch } from '@/lib/page-paint';
import { pageInkMemory, rememberPageInk } from '@/lib/page-ink-memory';
import { debugLog } from '@liveworkspace/workbench/lib/debug-log';
import { clearLocalPreview, localPreview, setLocalPreview } from '@/lib/drag-preview';
import { track } from '@/lib/telemetry';
import { articleHandleOf } from '@/lib/article/article-editor-store';
import { startClosedKey } from '@/components/start/start-closed-key';
import { backgroundCopyEdits } from './pages-background-copy-edits';
import { pageSplitEdits } from './page-split-edits';
import { pageTidyEdits } from './page-tidy-edits';
import { pageLayoutEdits } from './page-layout-place';
import { newSlideLayoutFor, withNewSlideLayout, type NewSlideLayout } from './new-slide-layout';

export type { CardSplitState } from './page-split-edits';
import type { PageEdits } from './page-edits-type';
import { withDraftedPage, type DraftEngine } from './page-draft-edit';
import type { PageDraft } from '@livedocuments/api-schema';
export type { PageEdits } from './page-edits-type';

// This editor's page model, as the shared page edits read it.
const MODEL: PageEditsModel<Tab, Page, LaidOutPage, InkMemory> = {
  pagesOf,
  layOutPages,
  pageUnits,
  // An article's pages change together (a turn, a size, its paint, a delete): any of them locked refuses those for
  // all; its name is the page's own.
  lockRefuses: pageLockRefuses,
  pageLockSet,
  pageTurned,
  pageResized,
  pageRenamed,
  pageBackgroundSet,
  pageMovedTo,
  pageRemoved,
  // No pages, no writing, no elements: Start Making Pages opens again (docs/specs/007-editor/start-diagramming.md).
  emptied: (t) => ({ ...t, elements: [], pages: [], articles: {} }),
  // A page in a slide size (every slide page) has no turn: it is landscape only.
  pageHasOrientation,
  // A slide page takes a slide size, an article a paper or screen size.
  sizeOffered: (page, size) => pageSizesFor(pageKindOf(page)).includes(size),
  kindOf: pageKindOf,
  nameMax: PAGE_NAME_MAX,
  withBackgroundPatch,
  sameFill,
  pagesSharing,
  withPageInkFor,
  inkMemory: pageInkMemory,
  rememberInk: rememberPageInk,
  localPreviewTab: () => localPreview()?.tabId,
  setLocalPreview,
  clearLocalPreview: () => clearLocalPreview(),
  // Each page counted once, on its first ask: the row asks each page several times a render.
  contentCounts: (elements, laidOut) => {
    const counts = new Map<string, number>();
    return (pageId) => {
      let count = counts.get(pageId);
      if (count === undefined) {
        count = elementIdsOnPage(elements, laidOut, pageId).size;
        counts.set(pageId, count);
      }
      return count;
    };
  },
  startClosedKey,
  track,
  // A document's pages re-flowing (a turn, a new size) is this person's layout to settle: its zones' elements. Nothing
  // is fitted, as its writing reflows and its zones follow.
  beforeReshape: (page) => {
    if (page.flow) articleHandleOf(page.flow)?.claimLayout();
  },
};

// Telemetry for a kind chosen on the first page, and for a page of a kind added.
const KIND_CHOSEN_EVENT: Record<PageKind, string> = {
  infographic: 'PageKindInfographic',
  article: 'PageKindArticle',
  slide: 'PageKindSlide',
  flashcard: 'PageKindFlashcard',
};
const KIND_ADDED_EVENT: Record<PageKind, string> = {
  infographic: 'PageAdded',
  article: 'ArticleAdded',
  slide: 'SlidePageAdded',
  flashcard: 'FlashcardAdded',
};

export function pageEdits({
  tabId,
  tab,
  current,
  elements,
  layers,
  commitTabs,
  onGoTo,
  onArticleCreated,
  onLayoutPlaced,
  mayEdit = () => true,
  toastInfo = () => {},
  theme,
  currentPage = () => null,
}: {
  tabId: string;
  // The tab as it is now: what an edit will do (a duplicate's id, how many pages a split makes, whether Tidy Up moves
  // anything) is read from it before committing, never from inside the commit's updater, which React may run later.
  tab: Tab;
  current: readonly Page[];
  // The tab's elements now, to count a page's content.
  elements: Tab['elements'];
  // The tab's layers now, so a Tidy Up preview leaves a locked layer's elements alone as its
  // commit does.
  layers?: Tab['layers'];
  // After a layout lands: the selection is cleared, so none of the replaced elements stays selected.
  onLayoutPlaced: () => void;
  // Whether this person may still edit, asked at commit time: a panel closing because editing went
  // (a view role) must not write its last typed name.
  mayEdit?: () => boolean;
  commitTabs: (map: (ts: Tab[]) => Tab[]) => void;
  // The page the view should glide to: a new page (added or duplicated), or the page before a
  // deleted one.
  onGoTo: (pageId: string) => void;
  // A new document by its flow id, so its writing can take the caret.
  onArticleCreated?: (flow: string) => void;
  // What a page action says it did (Split Into Pages).
  toastInfo?: (message: string) => void;
  // The tab's theme: a new infographic page starts on its Dusk gradient, a new slide document's
  // slide on Steel (defaultPageBackground).
  // Absent, a new page starts on the plain paper.
  theme?: Partial<Pick<ThemeDefinition, 'elementStroke' | 'palette'>>;
  // The page someone is on (the card in front on a stack, else the page in view), read when a page is added: a new
  // page goes right after it (pages-mode.md "Adding a page"). Null: after the last.
  currentPage?: () => string | null;
}): PageEdits {
  const { edits, base } = sharedPageEdits(MODEL, {
    tabId,
    tab,
    current,
    elements,
    layers,
    commitTabs,
    onGoTo,
    mayEdit,
  });
  const { edited, commitTab, takesEdits, page, refusedLocked, laidOut } = base;
  // A new infographic page, or a new slide document's slide (by id), on its default background,
  // unless it carried one over; on a tab with a new-page background of its own, any new page on that.
  const themed = (t: Tab | null, id: string): Tab | null =>
    t && (theme || t.newPageBackground)
      ? withDefaultPageBackgrounds(t, theme ?? {}, new Set([id]))
      : t;
  // A new infographic page takes the last infographic page's size and orientation (else A4
  // portrait); a new document the last page's paper size and orientation when it is a paper size
  // (A4, US Letter, A3), else A4 portrait; a new slide the last slide's size (else 16:9),
  // landscape. An infographic page or a new deck's slide on the theme's default, the rest on the plain paper, unless
  // the tab has a new-page background of its own.
  const choosePageKind = (pageId: string, kind: PageKind) => {
    if (refusedLocked(pageId, 'kind')) return;
    track('Tab', 'Changed', KIND_CHOSEN_EVENT[kind]);
    const flow = nextArticleFlowId(new Set());
    commitTab((t) => {
      const chosen = withPageKindChosen(t, pageId, kind, flow);
      // An article or a card starts on the paper unless the tab has a new-page background (withDefaultPageBackgrounds).
      return themed(chosen, pageId);
    });
    if (kind === 'article' || kind === 'flashcard') onArticleCreated?.(flow);
    debugLog('[page] first page kind chosen', { tabId, pageId, kind });
  };
  const addPage = (kind: PageKind) => {
    if (!takesEdits()) return;
    // One kind a tab (docs/specs/007-editor/pages-mode.md): pageAdded refuses any other kind too.
    if (current.length > 0 && kind !== tabPageKind(current)) {
      debugLog('[page] add refused: another kind', { tabId, kind, tabKind: tabPageKind(current) });
      return;
    }
    track('Tab', 'Changed', KIND_ADDED_EVENT[kind]);
    const id = nextPageId(current);
    const flow = nextArticleFlowId(new Set(current.flatMap((p) => (p.flow ? [p.flow] : []))));
    const after = currentPage() ?? undefined;
    commitTab((t) => {
      const added = edited(t, pageAdded(t, kind, id, flow, after));
      return themed(added, id);
    });
    if (kind === 'article' || kind === 'flashcard') {
      onGoTo(id);
      onArticleCreated?.(flow);
      debugLog('[page] article added', { tabId, flow, count: current.length + 1 });
      return;
    }
    onGoTo(id);
    debugLog('[page] page added', { tabId, count: current.length + 1 });
  };
  // A new slide (pages-mode.md "A new slide's layout"): laid out by the rule from the slide it is made beside, in the
  // one edit that adds it, once the builders are in (at once after the first). Should they fail to load, the slide is
  // still added, empty, so the press is never lost. `blank` (Add Blank Slide) skips the layout. False when the page
  // made is not a laid-out slide, for the caller to add at once.
  const addSlideWithLayout = (
    beside: Page,
    blank: boolean,
    make: (t: Tab, slide: NewSlideLayout | null) => Tab | null,
    then: () => void,
  ): boolean => {
    if (pageKindOf(beside) !== 'slide' || blank) return false;
    const land = (slide: NewSlideLayout | null) => {
      if (!takesEdits()) return;
      commitTab((t) => make(t, slide));
      then();
    };
    void newSlideLayoutFor(beside.layout).then(land, (err: unknown) => {
      debugLog('[page] new slide layout failed to load', { tabId, err: String(err) });
      land(null);
    });
    return true;
  };
  const addPageLike = (pageId: string, after = pageId, opts: { blank?: boolean } = {}) => {
    if (!takesEdits()) return;
    const source = page(pageId);
    if (!source) return;
    const kind = pageKindOf(source);
    track('Tab', 'Changed', 'PageAddedLikeLast');
    const id = nextPageId(current);
    const flow = nextArticleFlowId(new Set(current.flatMap((p) => (p.flow ? [p.flow] : []))));
    // Right after the page whose + was pressed, or Contents' page here.
    const make = (t: Tab, slide: NewSlideLayout | null): Tab | null => {
      const added = themed(edited(t, pageAddedLike(t, pageId, id, flow, after)), id);
      return added && slide ? withNewSlideLayout(added, id, slide) : added;
    };
    const laidOut = addSlideWithLayout(page(after) ?? source, opts.blank === true, make, () => {
      onLayoutPlaced();
      onGoTo(id);
      debugLog('[page] slide added with a layout', { tabId, from: pageId });
    });
    if (laidOut) return;
    commitTab((t) => make(t, null));
    if (kind === 'article' || kind === 'flashcard') {
      onGoTo(id);
      onArticleCreated?.(flow);
      return;
    }
    onGoTo(id);
    debugLog('[page] page added like another', { tabId, from: pageId, kind });
  };
  // A new page like `pageId` straight above or below it (Contents' Insert Page Above and Below).
  const insertPageLike = (pageId: string, where: 'above' | 'below') => {
    if (!takesEdits()) return;
    const source = page(pageId);
    if (!source) return;
    const kind = pageKindOf(source);
    track('Tab', 'Changed', where === 'above' ? 'PageInsertedAbove' : 'PageInsertedBelow');
    const id = nextPageId(current);
    const flow = nextArticleFlowId(new Set(current.flatMap((p) => (p.flow ? [p.flow] : []))));
    const make = (t: Tab, slide: NewSlideLayout | null): Tab | null => {
      const added = themed(edited(t, pageInsertedLike(t, pageId, id, flow, where)), id);
      return added && slide ? withNewSlideLayout(added, id, slide) : added;
    };
    // Insert Slide Above and Below take a layout as Add Slide does, by the row's own slide.
    const goToNew = () => {
      onLayoutPlaced();
      onGoTo(id);
    };
    if (addSlideWithLayout(source, false, make, goToNew)) return;
    commitTab((t) => make(t, null));
    onGoTo(id);
    if (kind === 'article' || kind === 'flashcard') onArticleCreated?.(flow);
    debugLog('[page] page inserted', { tabId, from: pageId, where, kind });
  };
  const duplicatePage = (pageId: string) => {
    if (!takesEdits()) return;
    const target = page(pageId);
    if (!target) return;
    track('Tab', 'Changed', 'PageDuplicated');
    const flow = nextArticleFlowId(new Set(current.flatMap((p) => (p.flow ? [p.flow] : []))));
    const id = nextPageId(current);
    const out = edited(tab, pageDuplicated(tab, pageId, id, flow));
    const created = out
      ? target.flow
        ? out.pages?.find((p) => p.flow === flow)?.id
        : id
      : undefined;
    if (out) commitTab((t) => (t === tab ? out : edited(t, pageDuplicated(t, pageId, id, flow))));
    if (created) onGoTo(created);
    if (target.flow) {
      debugLog('[page] article duplicated', { tabId, flow: target.flow });
      return;
    }
    debugLog('[page] duplicated', { tabId, pageId });
  };
  // Placing a layout and previewing a hovered one (page-layout-place.ts).
  const { applyLayout, previewLayout } = pageLayoutEdits({
    tabId,
    tab,
    elements,
    commitTab,
    isLocked: edits.isLocked,
    refusedLocked,
    onLayoutPlaced,
  });

  // Describe a Page (docs/specs/007-editor/describe-a-page.md "The dialog"): the drafted page made as Add Page makes the
  // next one, laid out and written through the agents' engine, one edit. False when it could not land (a lock, the
  // page limit, the tab's kind changed while it was drafted).
  const addDraftedPage = (draft: PageDraft, engine: DraftEngine, after?: string): boolean => {
    if (!takesEdits()) return false;
    const opts = {
      sourceId: current.at(-1)?.id,
      after: after ?? currentPage() ?? undefined,
      themed: (t: Tab, id: string) => themed(t, id) ?? t,
    };
    const made = withDraftedPage(tab, draft, engine, opts);
    if (!made) {
      debugLog('[page] described page refused', { tabId, kind: draft.kind });
      return false;
    }
    track('Tab', 'Changed', 'PageDescribed');
    commitTab((t) =>
      t === tab ? made.tab : (withDraftedPage(t, draft, engine, opts)?.tab ?? null),
    );
    onLayoutPlaced();
    onGoTo(made.pageId);
    if (made.flow) onArticleCreated?.(made.flow);
    debugLog('[page] described page added', { tabId, kind: draft.kind });
    return true;
  };

  const { tidyPage, canTidy, previewTidy } = pageTidyEdits({
    tabId,
    tab,
    current,
    elements,
    layers,
    laidOut,
    commitTab,
    toastInfo,
    mayEdit,
    refusedLocked,
    isLocked: edits.isLocked,
  });
  const { splitPage, cardSplitState, splitCard } = pageSplitEdits({
    tabId,
    tab,
    current,
    commitTab,
    onGoTo,
    toastInfo,
    takesEdits,
    refusedLocked,
    page,
  });

  const room = current.length < MAX_PAGES;
  return {
    ...edits,
    // Apply to All and the page format painter (docs/specs/007-editor/pages-mode.md
    // "Copying a background").
    ...backgroundCopyEdits({ tabId, current, commitTab, toastInfo, mayEdit }),
    tidyPage,
    canTidy,
    previewTidy,
    addPage: room ? addPage : undefined,
    addPageLike: room ? addPageLike : undefined,
    addDraftedPage: room ? addDraftedPage : undefined,
    insertPageLike: room ? insertPageLike : undefined,
    choosePageKind,
    duplicatePage: room ? duplicatePage : undefined,
    canDuplicate: (pageId: string) => {
      const flow = page(pageId)?.flow;
      const size = flow ? current.filter((p) => p.flow === flow).length : 1;
      return current.length + size <= MAX_PAGES;
    },
    splitPage,
    splitCard,
    cardSplitState,
    applyLayout,
    previewLayout,
  };
}

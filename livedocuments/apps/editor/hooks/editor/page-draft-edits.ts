// The page edits AI's drafts land through (docs/specs/007-editor/describe-a-page.md "The dialog";
// describe-a-document.md "One edit, live, and the AI's"): Describe a Page's one page, and Describe a Document's every
// page, each made by the engine handed in (page-draft-edit.ts) and committed as one tab edit, so one Undo takes it all
// away and it reaches everyone as any edit does. Built on the tab as it is when the edit commits: a peer's edit
// meanwhile is built on, not lost. On a tab wearing a brand kit the hosts hand in the kit (draft-brand.ts), put on the
// draft and on its rebuild alike (docs/specs/011-theme/brand-kit.md "AI page building"). Split out of page-edits.ts.
import type { Page, Tab } from '@livedocuments/document';
import type { PageDraft } from '@livedocuments/api-schema';
import type {
  DocumentBuild,
  DraftedDocument,
  DraftedDocumentOptions,
  DraftedPageOptions,
} from '@livedocuments/edit-operations/pages';
import { debugLog } from '@liveworkspace/workbench/lib/debug-log';
import { markArticleSettle } from '@liveworkspace/workbench/lib/article/article-grow-store';
import { withDraftBranded, type DraftBrand } from '@/lib/brand-kit/draft-brand';
import { track } from '@/lib/telemetry';
import {
  withDraftedDocumentFitted,
  withDraftedPage,
  type DraftEngine,
  type DraftFit,
} from './page-draft-edit';

export function pageDraftEdits({
  tabId,
  tab,
  current,
  commitTab,
  takesEdits,
  currentPage,
  themed,
  onLayoutPlaced,
  onGoTo,
  onArticleCreated,
}: {
  tabId: string;
  tab: Tab;
  current: readonly Page[];
  commitTab: (map: (t: Tab) => Tab | null) => void;
  takesEdits: () => boolean;
  currentPage: () => string | null;
  themed: (t: Tab | null, id: string) => Tab | null;
  onLayoutPlaced: () => void;
  onGoTo: (pageId: string) => void;
  onArticleCreated?: ((flow: string) => void) | undefined;
}) {
  const dressed = (t: Tab, id: string) => themed(t, id) ?? t;
  // An article AI wrote here: this editor is its writer, so its first layouts add the pages the writing needs (as an
  // import's do), else it shows on one page, cut off, until the document is opened again. Then the writing takes focus.
  const settleArticle = (flow: string) => {
    markArticleSettle(tabId, flow);
    onArticleCreated?.(flow);
  };

  // Describe a Page: the drafted page made as Add Page makes the next one, one edit. False when it could not land (a
  // lock, the page limit, the tab's kind changed while it was drafted).
  const addDraftedPage = (
    draft: PageDraft,
    engine: DraftEngine,
    after?: string,
    brand?: DraftBrand | null,
  ): boolean => {
    if (!takesEdits()) return false;
    const opts = {
      sourceId: current.at(-1)?.id,
      after: after ?? currentPage() ?? undefined,
      themed: dressed,
    };
    // The page made on `on`, in the kit when one is handed in.
    const build = (on: Tab, o: DraftedPageOptions) => {
      const page = withDraftedPage(on, draft, engine, o);
      return page && { ...page, tab: withDraftBranded(on, page.tab, brand, { flow: page.flow }) };
    };
    const made = build(tab, opts);
    if (!made) {
      debugLog('[page] described page refused', { tabId, kind: draft.kind });
      return false;
    }
    track('Tab', 'Changed', 'PageDescribed');
    // Made again on a tab a peer changed meanwhile, with this build's ids, so the page gone to is the one that landed.
    const again = { ...opts, pageId: made.pageId, flow: made.flow ?? undefined };
    commitTab((t) => (t === tab ? made.tab : (build(t, again)?.tab ?? null)));
    onLayoutPlaced();
    onGoTo(made.pageId);
    if (made.flow) settleArticle(made.flow);
    debugLog('[page] described page added', { tabId, kind: draft.kind });
    return true;
  };

  // Describe a Document: every page of the build, fitted, one edit; on a blank tab in place of its blank page, else
  // after the page here. What was made (its pages, a slide's notes for the deck), or null when it could not land.
  const addDraftedDocument = (
    build: DocumentBuild,
    engine: DraftEngine & DraftFit,
    after?: string,
    brand?: DraftBrand | null,
  ): DraftedDocument | null => {
    if (!takesEdits()) return null;
    const opts = { after: after ?? currentPage() ?? undefined, themed: dressed };
    // The pages made on `on`, in the kit when one is handed in: over the Look when they took a blank tab's place.
    const make = (on: Tab, o: DraftedDocumentOptions) => {
      const doc = withDraftedDocumentFitted(on, build, engine, o);
      if (!doc) return null;
      const restyled = doc.replaced !== null;
      return { ...doc, tab: withDraftBranded(on, doc.tab, brand, { flow: doc.flow, restyled }) };
    };
    const made = make(tab, opts);
    if (!made) {
      debugLog('[page] described document refused', {
        tabId,
        kind: build.kind,
        pages: build.pages.length,
      });
      return null;
    }
    track('Tab', 'Changed', 'DocumentDescribed');
    // Built on the tab the view rendered; a peer's edit in the moment before the commit is built on again inside it
    // with this build's ids, so the page gone to and the notes' pages are the ones that landed.
    const again = { ...opts, pageIds: made.pageIds, flow: made.flow };
    commitTab((t) => (t === tab ? made.tab : (make(t, again)?.tab ?? null)));
    onLayoutPlaced();
    const first = made.pageIds[0];
    if (first) onGoTo(first);
    if (made.flow) settleArticle(made.flow);
    debugLog('[page] described document added', {
      tabId,
      kind: build.kind,
      pages: made.pageIds.length,
      replaced: made.replaced !== null,
    });
    return made;
  };

  return { addDraftedPage, addDraftedDocument };
}

// The page edits AI's drafts land through (docs/specs/007-editor/describe-a-page.md "The dialog";
// describe-a-document.md "One edit, live, and the AI's"): Describe a Page's one page, and Describe a Document's every
// page, each made by the engine handed in (page-draft-edit.ts) and committed as one tab edit, so one Undo takes it all
// away and it reaches everyone as any edit does. Built on the tab as it is when the edit commits: a peer's edit
// meanwhile is built on, not lost. Split out of page-edits.ts.
import type { Page, Tab } from '@livedocuments/document';
import type { PageDraft } from '@livedocuments/api-schema';
import type { DocumentBuild, DraftedDocument } from '@livedocuments/edit-operations/pages';
import { debugLog } from '@liveworkspace/workbench/lib/debug-log';
import { markArticleSettle } from '@/lib/article/article-grow-store';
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
  const addDraftedPage = (draft: PageDraft, engine: DraftEngine, after?: string): boolean => {
    if (!takesEdits()) return false;
    const opts = {
      sourceId: current.at(-1)?.id,
      after: after ?? currentPage() ?? undefined,
      themed: dressed,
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
  ): DraftedDocument | null => {
    if (!takesEdits()) return null;
    const opts = { after: after ?? currentPage() ?? undefined, themed: dressed };
    const made = withDraftedDocumentFitted(tab, build, engine, opts);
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
    // (the handler decides before it commits, so what it goes to and the notes are this build's).
    commitTab((t) =>
      t === tab ? made.tab : (withDraftedDocumentFitted(t, build, engine, opts)?.tab ?? null),
    );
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

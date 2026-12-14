// Describe a Page's and Describe a Document's edits (docs/specs/007-editor/describe-a-page.md "The dialog";
// describe-a-document.md "The pages"): what the api drafted, made on the tab by the agents' engine
// (@livedocuments/edit-operations/pages: drafted-page.ts, drafted-document.ts), and a whole document's text then fitted
// to its boxes by the lint (@livedocuments/diagram-lint fit-texts.ts). Both are loaded with the dialog, never with the
// editor, and handed in here; pure: the tab in, the tab out, so the editor commits it as one edit (one undo).
import type { Tab } from '@livedocuments/document';
import type { PageDraft } from '@livedocuments/api-schema';
import type {
  DocumentBuild,
  DraftedDocument,
  DraftedDocumentOptions,
  DraftedPage,
  DraftedPageOptions,
  withDraftedDocument,
  withDraftedPage as engineDraftedPage,
} from '@livedocuments/edit-operations/pages';
import type { fitDraftedTexts } from '@livedocuments/diagram-lint';

/** The engine's builders the pages are made through. */
export type DraftEngine = {
  withDraftedPage: typeof engineDraftedPage;
  withDraftedDocument: typeof withDraftedDocument;
};

/** The lint's fit, for a whole document's pages. */
export type DraftFit = { fitDraftedTexts: typeof fitDraftedTexts };

/** The tab with the drafted page added (drafted-page.ts): null when it cannot be. */
export function withDraftedPage(
  tab: Tab,
  draft: PageDraft,
  engine: DraftEngine,
  opts: DraftedPageOptions,
): DraftedPage | null {
  return engine.withDraftedPage(tab, draft, opts);
}

/** The tab with every page of the build made, then every new text fitted to its box: null when it cannot be. */
export function withDraftedDocumentFitted(
  tab: Tab,
  build: DocumentBuild,
  engine: DraftEngine & DraftFit,
  opts: DraftedDocumentOptions,
): DraftedDocument | null {
  const made = engine.withDraftedDocument(tab, build, opts);
  if (!made) return null;
  const before = new Set(tab.elements.map((e) => e.id));
  const added = made.tab.elements.filter((e) => !before.has(e.id)).map((e) => e.id);
  return { ...made, tab: engine.fitDraftedTexts(made.tab, added).tab };
}

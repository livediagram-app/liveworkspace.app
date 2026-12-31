// Describe a Document's wire (docs/specs/007-editor/describe-a-document.md; blueprint "Wire"): the steps the editor
// asks `POST /api/document-drafts` for, one at a time (the outline, a row again, one page), and their answers. Each
// step is one AI operation on Describe a Page's rules and refusals (PAGE_DRAFT_ERRORS), so the editor reads both alike.
import type { PageDraft } from './page-drafts';

/** The api's resource for it, the segment after `/api`. */
export const DOCUMENT_DRAFTS_PATH = 'document-drafts';

/** The kinds a whole document is described for: a flashcard is written one card at a time (Describe a Card). */
export const DOCUMENT_DRAFT_KINDS = ['slide', 'infographic', 'article'] as const;
export type DocumentDraftKind = (typeof DOCUMENT_DRAFT_KINDS)[number];

// The box: a description, or pasted notes, an outline or a document's text.
export const DOCUMENT_DRAFT_SOURCE_MAX = 20_000;
// Length: Auto, or this many pages (slides, sections).
export const DOCUMENT_DRAFT_PAGES_MIN = 2;
export const DOCUMENT_DRAFT_PAGES_MAX = 20;
// The outline: rows, each a title and its key points.
export const DOCUMENT_DRAFT_ROWS_MAX = 20;
export const DOCUMENT_DRAFT_POINTS_MAX = 6;
export const DOCUMENT_DRAFT_POINT_MAX = 200;
export const DOCUMENT_DRAFT_TITLE_MAX = 120;
export const DOCUMENT_DRAFT_SUMMARY_MAX = 200;
export const DOCUMENT_DRAFT_AUDIENCE_MAX = 120;
// A slide's speaker notes: two to four sentences.
export const DOCUMENT_DRAFT_NOTES_MAX = 600;
// The layouts already on the document's pages, as a page step sends them.
export const DOCUMENT_DRAFT_USED_MAX = 40;

export const DOCUMENT_DRAFT_TONES = ['auto', 'formal', 'neutral', 'friendly', 'bold'] as const;
export type DocumentDraftTone = (typeof DOCUMENT_DRAFT_TONES)[number];

export type DraftOutlineRow = { title: string; points: string[] };

export type DraftOutline = {
  // The document's title, and a line under it (a deck's opening, an article's subtitle).
  title: string;
  summary: string;
  // A style recipe's id (the style guide's STYLE_RECIPES): the look a new tab takes.
  style: string;
  rows: DraftOutlineRow[];
};

type DocumentDraftWhere = {
  documentId: string;
  tabId: string;
  kind: DocumentDraftKind;
  // The team the page says it is in. It never picks a key: the api reads the space from the item's own record.
  teamId?: string;
  // Built-in AI chosen though a key applies.
  ai?: 'built-in';
};

export type DocumentDraftInput = {
  // The person's words: a description or pasted text.
  prompt: string;
  // How many pages; null is Auto.
  pages: number | null;
  audience?: string;
  tone?: DocumentDraftTone;
};

export type DocumentDraftRequest = DocumentDraftWhere &
  (
    | ({ step: 'outline' } & DocumentDraftInput)
    | ({ step: 'row'; outline: DraftOutline; index: number } & DocumentDraftInput)
    | ({ step: 'page'; outline: DraftOutline; index: number; used: string[] } & Pick<
        DocumentDraftInput,
        'audience' | 'tone'
      >)
  );

/** One page as made: what Describe a Page answers, and a slide's speaker notes. */
export type DocumentPageDraft = { draft: PageDraft; notes?: string };

export type DocumentDraftResponse =
  | { outline: DraftOutline; provider: string; model: string }
  | { row: DraftOutlineRow; provider: string; model: string }
  | { page: DocumentPageDraft; provider: string; model: string };

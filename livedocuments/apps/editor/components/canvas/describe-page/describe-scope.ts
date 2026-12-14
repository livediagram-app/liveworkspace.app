// Which Describe a tab opens on (docs/specs/007-editor/describe-a-document.md "Where it starts"): the whole document
// when the tab holds only its one blank page, else one page; a flashcard tab only ever one card. Pure, and apart from
// the dialogs, so the button and the request host read it without loading them.
import { blankPageOf, type PageKind } from '@livedocuments/document';
import type { DocumentDraftKind } from '@livedocuments/api-schema';
import type { PagesModeView } from '@/hooks/editor/usePagesMode';
import type { DescribeScope } from './describe-request';

/** Whether the kind has a whole-document side: every kind but a flashcard. */
export const describesWhole = (kind: PageKind): kind is DocumentDraftKind => kind !== 'flashcard';

type ScopeView = Pick<PagesModeView, 'pages' | 'elements' | 'articles'>;

/** The tab holds only its one blank page (of the kind, or not chosen yet). */
export function tabIsBlank(view: ScopeView, kind: PageKind): boolean {
  return (
    blankPageOf(
      { elements: view.elements ?? [], pages: view.pages, articles: view.articles?.flows },
      kind,
    ) !== null
  );
}

/** The scope the dialog opens on, when its opener did not ask for one. */
export const openingScope = (view: ScopeView, kind: PageKind): DescribeScope =>
  describesWhole(kind) && tabIsBlank(view, kind) ? 'document' : 'page';

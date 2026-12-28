// What the page panel can do to a Pages tab's pages (docs/specs/007-editor/pages-mode.md), as pageEdits
// (page-edits.ts) builds it. The edits every paged editor shares (lock, turn, resize, rename, paint, move and delete a
// page) are SharedPageEdits (@liveworkspace/workbench/hooks/editor/page-edits); these are this editor's own. Split out
// of page-edits.ts, which re-exports it.
import type { LayoutPreviewAsk } from '@liveworkspace/workbench/lib/layout-preview-settle';
import type { Page, PageKind } from '@livedocuments/document';
import type { SharedPageEdits } from '@liveworkspace/workbench/hooks/editor/page-edits';
import type { PageDraft } from '@livedocuments/api-schema';
import type { PageLayoutId } from '@livedocuments/templates';
import type { DocumentBuild, DraftedDocument } from '@livedocuments/edit-operations/pages';
import type { DraftBrand } from '@/lib/brand-kit/draft-brand';
import type { DraftEngine, DraftFit } from './page-draft-edit';
import type { BackgroundCopyEdits } from './pages-background-copy-edits';
import type { CardSplitState } from './page-split-edits';

export type PageEdits = SharedPageEdits<Page> &
  BackgroundCopyEdits & {
    // Absent at the page limit. Right after the page someone is on (pages-mode.md "Adding a page"), else last.
    addPage?: (kind: PageKind) => void;
    // Another page like this one, right after it (the + beside a page): its kind and shape.
    // Absent at the page limit.
    // Right after `after` (Contents' page here) when given, else right after `pageId`.
    // `blank` (Add Blank Slide): a slide added empty, with no layout (pages-mode.md "A new slide's layout").
    addPageLike?: (pageId: string, after?: string, opts?: { blank?: boolean }) => void;
    // Describe a Page (docs/specs/007-editor/describe-a-page.md): the page the api drafted, made as Add Page makes the
    // next one (right after `after`, else the page someone is on), laid out and written through the agents' engine, one
    // edit, in `brand`'s kit when the tab wears one (docs/specs/011-theme/brand-kit.md "AI page building"). False when
    // it could not land. Absent at the page limit.
    addDraftedPage?: (
      draft: PageDraft,
      engine: DraftEngine,
      after?: string,
      brand?: DraftBrand | null,
    ) => boolean;
    // Describe a Document (docs/specs/007-editor/describe-a-document.md "The pages"): every page of the build, fitted,
    // one edit: in place of the tab's blank page, else right after `after` (else the page someone is on). What was
    // made, or null when it could not land (a lock, the page limit, a tab of another kind). In `brand`'s kit when the
    // tab wears one.
    addDraftedDocument?: (
      build: DocumentBuild,
      engine: DraftEngine & DraftFit,
      after?: string,
      brand?: DraftBrand | null,
    ) => DraftedDocument | null;
    // A new page like `pageId` straight above or below its unit (Contents' Insert Page Above and Below). Absent at the
    // page limit.
    insertPageLike?: (pageId: string, where: 'above' | 'below') => void;
    // The first page's kind chosen while it is the only page and empty (its own choice cards).
    choosePageKind: (pageId: string, kind: PageKind) => void;
    duplicatePage?: (pageId: string) => void;
    // Whether a page's copy fits under the page limit (an article's copy is all its pages).
    canDuplicate: (pageId: string) => boolean;
    // A Fit to Content page split into one page per cluster of its content, nothing scaled
    // (docs/specs/007-editor/pages-mode.md "Split Into Pages").
    splitPage: (pageId: string) => void;
    // Split Onto a New Card (docs/specs/007-editor/flashcards.md "Never flows"): a too-long card's
    // writing from its first block that does not fit moves onto a new card right after it.
    splitCard: (pageId: string) => void;
    // Whether a card can be split now: it fits ('fits'), it can ('ready'), or why not.
    cardSplitState: (pageId: string) => CardSplitState;
    // Puts a layout onto the page in place of everything on it (the panel asks first when there is
    // anything to replace).
    // Resolves once the layout is placed (its builders load on the first apply).
    applyLayout: (pageId: string, layout: PageLayoutId) => Promise<void>;
    // A layout tile hovered: the page drawn with the layout placed, exactly as applyLayout lands it (the canvas draws
    // it in place of the tab's elements, writing nothing); null puts it back.
    previewLayout: (pageId: string, layout: PageLayoutId | null, how?: LayoutPreviewAsk) => void;
    // An infographic page's Tidy Up (docs/specs/007-editor/pages-mode.md "Tidy"): its
    // elements aligned and spaced, one edit; a page already tidy says so and writes nothing.
    tidyPage?: (pageId: string) => void;
    // Whether a Tidy would change the page: its button shows only then.
    canTidy?: (pageId: string, at?: number) => boolean;
    // The tidied page drawn in place while the button is hovered (a preview, writing nothing); null
    // puts it back.
    previewTidy?: (pageId: string | null) => void;
  };

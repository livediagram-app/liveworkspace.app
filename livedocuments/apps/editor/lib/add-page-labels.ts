// What the + beside the last page adds (docs/specs/007-editor/pages-mode.md "Adding a page", "Words for a page"):
// another page like the last, named in the tab's kind word ("Add Slide", "Add Page", "Add Card"), so the button says
// exactly what a press makes and every surface calls a page the same thing (Work Tracker 1654).
import { pageKindOf, pageNoun, type Page } from '@livedocuments/document';

/** The + button's name: "Add Slide" in a deck, "Add Card" on a stack, "Add Page" on an infographic or an article. */
export function addAnotherLabel(page: Pick<Page, 'kind'>): string {
  return `Add ${pageNoun(pageKindOf(page))}`;
}

/** Contents' footer button: as the +, and "Add Page" on a tab with no page yet. */
export function addPageLabel(page: Pick<Page, 'kind'> | undefined): string {
  return page ? addAnotherLabel(page) : 'Add Page';
}

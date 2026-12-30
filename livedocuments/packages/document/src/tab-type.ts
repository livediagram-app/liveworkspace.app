// The Tab type (docs/specs/006-document/document-structure.md): the one every document product shares
// (@liveworkspace/document-model/tab-type) over this product's elements, with its pages and its own fields. Re-exported
// from the package root (./index).
import type { Tab as DocumentTab } from '@liveworkspace/document-model/tab-type';
import type { Element } from './element-union';
import type { Page, PageArrangement, PageOrientation } from './page';
import type { PageDesign } from '@liveworkspace/page-designs/tuning';

export type Tab = DocumentTab<Element> & {
  // A connected tab an Editor renamed (liveworkspace/docs/specs/004-index/connected-tabs.md "A tab's own name"): the
  // file's own name as last seen, while `name` is this document's label for it. Absent, the name follows the file.
  targetName?: string;
  // Pages mode's pages (docs/specs/007-editor/pages-mode.md "The pages"): the A4 sheets,
  // in row order, each portrait or landscape, that everyone lays the tab out on. Absent = one page
  // (read via `pagesOf`).
  pages?: Page[];
  // Legacy: a single page's orientation, from before multiple pages. Read as one page when `pages`
  // is absent; dropped the first time the pages change (`withPages`).
  pageOrientation?: PageOrientation;
  // How the tab's pages stand (docs/specs/007-editor/pages-mode.md "Stacked or side by side"): `stack`, one page in
  // front and the rest fanned behind it, or `row`, side by side. Absent, its kind's own (flashcards and infographic
  // pages stack, slides and articles stand in a row): read via `tabStacksPages`.
  pageArrangement?: PageArrangement;
  // The tab's page design (docs/specs/011-theme/page-designs.md): procedural decoration every page wears behind its
  // elements, unless a page has its own (`Page.design`). Absent is none. Read via `tabPageDesignOf`.
  pageDesign?: PageDesign;
  // The folder's colour (tab-folders.md "Folder colour"): a hue name, carried on the same link row as `folder`
  // and on every member alike; none is Automatic, the hue its name picks.
  folderColor?: string;
};

// Which layouts a page offers (docs/specs/007-editor/pages-mode.md "Layouts", "Slide
// layouts"): an infographic page the page layouts, a slide page the slide layouts, each filed
// under the same eleven categories (layout-categories.ts) and never sharing a layout (Work Tracker
// 1728); one category's layouts, for an agent that picked the category first (Work Tracker 1767); and any layout by
// its id, for placing it.
import type { Element, PageKind } from '@livedocuments/document';
import { LAYOUT_CATEGORIES, type LayoutCategory, type LayoutCategoryId } from './layout-categories';
import type { LayoutBox } from './page-layout-kit';
import { PAGE_LAYOUT_CATEGORIES, PAGE_LAYOUTS, type PageLayoutId } from './page-layouts';
import { SLIDE_LAYOUT_CATEGORIES, SLIDE_LAYOUTS } from './slide-layouts';

type CatalogueLayout = {
  id: PageLayoutId;
  label: string;
  category: string;
  description: string;
  // When to reach for it, when not to and what to fill in: shown to agents and the AI page draft.
  whenToUse: string;
  build: (box: LayoutBox) => Element[];
};

type LayoutCatalogue = {
  categories: readonly { id: string; label: string }[];
  layouts: readonly CatalogueLayout[];
};

const INFOGRAPHIC: LayoutCatalogue = {
  categories: PAGE_LAYOUT_CATEGORIES,
  layouts: PAGE_LAYOUTS,
};
const SLIDE: LayoutCatalogue = { categories: SLIDE_LAYOUT_CATEGORIES, layouts: SLIDE_LAYOUTS };

/** The layouts a page of this kind starts from (an article page or a flashcard has none, and gets
 *  the infographic ones should it ever ask). */
export function layoutCatalogueFor(kind: PageKind): LayoutCatalogue {
  return kind === 'slide' ? SLIDE : INFOGRAPHIC;
}

/** One category of the kind's catalogue: its name and job, and its layouts in the catalogue's order (none when the
 *  kind files nothing under it). Null for a category id that is not one of the eleven. */
export function layoutsInCategory(
  kind: PageKind,
  category: string,
): { category: LayoutCategory; layouts: readonly CatalogueLayout[] } | null {
  const found = LAYOUT_CATEGORIES.find((c) => c.id === (category as LayoutCategoryId));
  if (!found) return null;
  return {
    category: found,
    layouts: layoutCatalogueFor(kind).layouts.filter((l) => l.category === found.id),
  };
}

/** A layout by its id, from either catalogue (no id is in both). */
export function pageLayoutById(id: PageLayoutId): CatalogueLayout {
  return (PAGE_LAYOUTS.find((l) => l.id === id) ?? SLIDE_LAYOUTS.find((l) => l.id === id))!;
}

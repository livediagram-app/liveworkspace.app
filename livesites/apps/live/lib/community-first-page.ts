import { elementsOnPage, laidOutPagesOf, type Tab } from '@livesites/design';

// Whether the open first tab plainly has nothing to show on its first page (docs/specs/025-community/community.md
// "Something to show": the first page has at least one element, since that page is the post's card picture). The
// Share dialog's Community tab then holds Share to Community and says why.
export function firstPageLooksEmpty(tab: Tab): boolean {
  const pages = laidOutPagesOf(tab);
  const first = pages[0];
  if (!first) return tab.elements.length === 0;
  return elementsOnPage(tab.elements, pages, first.id).length === 0;
}

// The shared screen links, and following one: a link to a deleted page reads as broken everywhere and never throws.
import type { Page } from './page';
import type { PageLinkTransition, ScreenLink } from '@liveworkspace/design-model/page-link';

export * from '@liveworkspace/design-model/page-link';

export const DEFAULT_PAGE_LINK_TRANSITION: PageLinkTransition = 'instant';

// Whether a link is one of the two screen kinds (anything else is an element link of another kind).
export function isScreenLink(link: { kind: string } | null | undefined): link is ScreenLink {
  return link?.kind === 'page' || link?.kind === 'back';
}

export function pageLinkTransitionOf(link: ScreenLink): PageLinkTransition {
  return link.transition ?? DEFAULT_PAGE_LINK_TRANSITION;
}

export type ScreenLinkTarget =
  | { state: 'page'; page: Page; index: number }
  | { state: 'back' }
  // The page is not on the tab (deleted, or never there): the link does nothing.
  | { state: 'broken' };

export function resolveScreenLink(link: ScreenLink, pages: readonly Page[]): ScreenLinkTarget {
  if (link.kind === 'back') return { state: 'back' };
  const index = pages.findIndex((p) => p.id === link.pageId);
  return index < 0 ? { state: 'broken' } : { state: 'page', page: pages[index]!, index };
}

// What a screen is called where a link names it: its name, else its place among the tab's screens.
export function screenName(page: Pick<Page, 'name'>, index: number): string {
  const name = page.name?.trim();
  return name ? name : `Screen ${index + 1}`;
}

// The line a link marker's hover card and the link menu read for a screen link.
export function describeScreenLink(link: ScreenLink, pages: readonly Page[]): string {
  const target = resolveScreenLink(link, pages);
  switch (target.state) {
    case 'back':
      return 'Goes back to the screen before';
    case 'broken':
      return 'Broken link: its screen was deleted';
    case 'page':
      return `Goes to ${screenName(target.page, target.index)}`;
  }
}

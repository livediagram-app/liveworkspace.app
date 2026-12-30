import { describe, expect, it } from 'vitest';
import type { Page } from './index';
import {
  describeScreenLink,
  isPageLinkTransition,
  isScreenLink,
  pageLinkTransitionOf,
  resolveScreenLink,
  screenName,
} from './page-link';

// docs/specs/007-editor/wireframe-pages.md "Clickable prototypes".
const pages: Page[] = [
  { id: 'page-1', orientation: 'portrait', kind: 'wireframe' },
  { id: 'page-2', orientation: 'portrait', kind: 'wireframe', name: '  Checkout  ' },
];

describe('screen links', () => {
  it('tells the screen kinds from the other link kinds', () => {
    expect(isScreenLink({ kind: 'page' })).toBe(true);
    expect(isScreenLink({ kind: 'back' })).toBe(true);
    expect(isScreenLink({ kind: 'tab' })).toBe(false);
    expect(isScreenLink(undefined)).toBe(false);
    expect(isScreenLink(null)).toBe(false);
  });

  it('reads an absent transition as instant', () => {
    expect(pageLinkTransitionOf({ kind: 'back' })).toBe('instant');
    expect(pageLinkTransitionOf({ kind: 'page', pageId: 'p', transition: 'dissolve' })).toBe(
      'dissolve',
    );
    expect(['instant', 'slide', 'dissolve'].every(isPageLinkTransition)).toBe(true);
    expect(isPageLinkTransition('wipe')).toBe(false);
  });

  it('resolves to its page and place, back, or broken when the page is gone', () => {
    expect(resolveScreenLink({ kind: 'page', pageId: 'page-2' }, pages)).toEqual({
      state: 'page',
      page: pages[1],
      index: 1,
    });
    expect(resolveScreenLink({ kind: 'back' }, pages)).toEqual({ state: 'back' });
    expect(resolveScreenLink({ kind: 'page', pageId: 'deleted' }, pages)).toEqual({
      state: 'broken',
    });
    expect(resolveScreenLink({ kind: 'page', pageId: 'page-1' }, [])).toEqual({
      state: 'broken',
    });
  });

  it('names a screen by its name, else its place', () => {
    expect(screenName(pages[1]!, 1)).toBe('Checkout');
    expect(screenName(pages[0]!, 0)).toBe('Screen 1');
    expect(screenName({ name: '   ' }, 4)).toBe('Screen 5');
  });

  it('describes each link, a broken one included', () => {
    expect(describeScreenLink({ kind: 'page', pageId: 'page-2' }, pages)).toBe('Goes to Checkout');
    expect(describeScreenLink({ kind: 'page', pageId: 'x' }, pages)).toBe(
      'Broken link: its screen was deleted',
    );
    expect(describeScreenLink({ kind: 'back' }, pages)).toBe('Goes back to the screen before');
  });
});

import { describe, expect, it } from 'vitest';
import {
  canMoveAmongSiblings,
  movePageAmongSiblings,
  movePageBlock,
  navPlaces,
  planReparent,
  reparentPage,
  siblingAbove,
  siteMap,
} from './site-map';
import type { Site, SitePage } from './types';

// The site map (site-editor.md "Pages sidebar"): Home first, children under their parent route, siblings in order.
const page = (id: string, route: string, extra: Partial<SitePage> = {}): SitePage => ({
  id,
  title: id,
  route,
  ...extra,
});
const site = (pages: SitePage[]) => ({ pages }) as unknown as Site;

describe('siteMap', () => {
  const pages = [
    page('menu', '/menu'),
    page('home', '/'),
    page('breakfast', '/menu/breakfast'),
    page('visit', '/visit', { nav: false }),
    page('post', '/journal/[slug]'),
    page('orphan', '/shop/cart'),
  ];

  it('puts Home first and nests a page under its parent route', () => {
    const rows = siteMap(pages);
    expect(rows.map((r) => [r.page.id, r.depth])).toEqual([
      ['home', 0],
      ['menu', 0],
      ['breakfast', 1],
      ['visit', 0],
      ['post', 0],
      ['orphan', 0],
    ]);
    expect(rows.find((r) => r.page.id === 'menu')!.children).toBe(1);
    expect(rows.find((r) => r.page.id === 'breakfast')!.parentId).toBe('menu');
  });

  it('numbers the navigation in the site order, leaving out hidden and collection pages', () => {
    const nav = navPlaces(pages);
    expect([...nav.entries()]).toEqual([
      ['menu', 1],
      ['home', 2],
      ['breakfast', 3],
      ['orphan', 4],
    ]);
    expect(siteMap(pages).find((r) => r.page.id === 'visit')!.navIndex).toBeNull();
  });
});

describe('reparentPage', () => {
  const s = site([
    page('home', '/'),
    page('services', '/services'),
    page('repairs', '/repairs'),
    page('parts', '/repairs/parts'),
    page('about', '/about'),
  ]);

  it('moves a page inside another with its children, after the new parent', () => {
    const next = reparentPage(s, 'repairs', 'services');
    expect(next.pages.map((p) => [p.id, p.route])).toEqual([
      ['home', '/'],
      ['services', '/services'],
      ['repairs', '/services/repairs'],
      ['parts', '/services/repairs/parts'],
      ['about', '/about'],
    ]);
  });

  it('moves a page out to the top level', () => {
    const next = reparentPage(s, 'parts', null);
    expect(next.pages.find((p) => p.id === 'parts')!.route).toBe('/parts');
  });

  it('refuses the home page, a move into itself and one too deep', () => {
    expect(planReparent(s, 'home', 'services')).toEqual({ refused: 'home' });
    expect(planReparent(s, 'repairs', 'parts')).toEqual({ refused: 'into-itself' });
    const deep = site([page('a', '/a/b/c'), page('x', '/x'), page('y', '/x/y')]);
    expect(planReparent(deep, 'x', 'a')).toEqual({ refused: 'too-deep' });
    expect(reparentPage(deep, 'x', 'a')).toBe(deep);
  });

  it('refuses a move whose address another page has', () => {
    const taken = site([page('a', '/a'), page('b', '/b'), page('ab', '/a/b')]);
    expect(planReparent(taken, 'b', 'a')).toEqual({ refused: 'taken' });
  });

  it('names the sibling above for Move Into Page Above, never Home', () => {
    expect(siblingAbove(s.pages, 'repairs')!.id).toBe('services');
    expect(siblingAbove(s.pages, 'services')).toBeNull();
  });
});

describe('moving a page among its siblings', () => {
  const s = site([
    page('home', '/'),
    page('a', '/a'),
    page('a1', '/a/one'),
    page('b', '/b'),
    page('c', '/c'),
  ]);
  it('moves a page down past its next sibling, its children with it', () => {
    const next = movePageAmongSiblings(s, 'a', 1);
    expect(next.pages.map((p) => p.id)).toEqual(['home', 'b', 'a', 'a1', 'c']);
  });
  it('moves a page up before its previous sibling, never above Home', () => {
    expect(movePageAmongSiblings(s, 'c', -1).pages.map((p) => p.id)).toEqual([
      'home',
      'a',
      'a1',
      'c',
      'b',
    ]);
    expect(canMoveAmongSiblings(s.pages, 'a', -1)).toBe(false);
    expect(movePageBlock(s, 'a', 'a1')).toBe(s);
  });
});

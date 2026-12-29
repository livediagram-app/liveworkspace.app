import { describe, expect, it } from 'vitest';
import type { Site } from '@livesites/design/site';
import { problemTarget } from './problem-target';

const node = (id: string, children: unknown[] = []) => ({ id, type: 'stack', props: {}, children });
const site = {
  v: 1,
  settings: { name: 'Bakery' },
  theme: {},
  pages: [
    { id: 'home', route: '/', title: 'Home' },
    { id: 'menu', route: '/menu', title: 'Menu' },
  ],
  sections: [
    { id: 'hdr', pageId: '@header', kind: 'header', root: node('hdr-root', [node('logo')]) },
    { id: 's1', pageId: 'home', kind: 'hero', root: node('s1-root', [node('hero-link')]) },
    { id: 's2', pageId: 'menu', kind: 'list', root: node('s2-root', [node('menu-link')]) },
  ],
} as unknown as Site;

describe('problemTarget', () => {
  it("finds a node's section on its page", () => {
    expect(problemTarget(site, { route: '/menu', nodeId: 'menu-link' })).toEqual({
      pageId: 'menu',
      sectionId: 's2',
      nodeId: 'menu-link',
    });
  });
  it('selects a section by its root', () => {
    expect(problemTarget(site, { route: '/', nodeId: 's1-root' })).toEqual({
      pageId: 'home',
      sectionId: 's1',
    });
  });
  it('shows a header node on the problem’s page', () => {
    expect(problemTarget(site, { route: '/menu', nodeId: 'logo' })).toEqual({
      pageId: 'menu',
      sectionId: 'hdr',
      nodeId: 'logo',
    });
  });
  it('answers null for what the site no longer has', () => {
    expect(problemTarget(site, { route: '/gone', nodeId: 'logo' })).toBeNull();
    expect(problemTarget(site, { route: '/', nodeId: 'menu-link' })).toBeNull();
    expect(problemTarget(site, { route: '/', nodeId: undefined })).toBeNull();
  });
});

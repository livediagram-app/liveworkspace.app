// A nested page marks its parent's link in the header (docs/specs/030-site/section-library.md "Nested pages are
// dropdowns in the header"): the page read is aria-current="page", the parent whose dropdown holds it "true", in the
// row and in the phone menu, both underlined.
import { describe, expect, it } from 'vitest';
import { baseCss, defaultSiteTheme, renderSectionHtml, type Site } from './index';

const site = (): Site => ({
  v: 1,
  settings: { name: 'Quarry & Lane', language: 'en-GB' },
  theme: defaultSiteTheme(),
  pages: [
    { id: 'home', route: '/', title: 'Home' },
    { id: 'work', route: '/work', title: 'Work' },
    { id: 'case', route: '/work/case-study', title: 'Case Study' },
    { id: 'deep', route: '/work/case-study/notes', title: 'Notes' },
  ],
  sections: [
    {
      id: 'h',
      pageId: 'home',
      kind: 'header',
      root: {
        id: 'r',
        type: 'section',
        props: {},
        children: [{ id: 'nav', type: 'nav', props: {} }],
      },
    },
  ],
});

const nav = (pageId: string) => renderSectionHtml(site(), site().sections[0]!, { pageId });
const row = (html: string) => html.slice(html.indexOf('ls-nav-links'), html.indexOf('ls-menu"'));
const menu = (html: string) => html.slice(html.indexOf('ls-menu-links'));

describe('the current page in the header', () => {
  it('marks the parent of the page read, in the row and in the menu', () => {
    const html = nav('case');
    expect(row(html)).toMatch(/<a href="\/work" aria-current="true" aria-haspopup="true">Work/);
    expect(row(html)).toMatch(/aria-current="page"[^>]*>Case Study</);
    expect(menu(html)).toMatch(/<a href="\/work" aria-current="true">Work</);
  });

  it('marks the top-level parent of a grandchild', () => {
    expect(row(nav('deep'))).toContain(
      '<a href="/work" aria-current="true" aria-haspopup="true">Work',
    );
  });

  it('marks nothing as a parent on the parent itself or on another page', () => {
    expect(nav('work')).not.toContain('aria-current="true"');
    expect(nav('home')).not.toContain('aria-current="true"');
  });

  it('underlines either mark', () => {
    expect(baseCss({ motion: false })).toContain(
      '.ls-nav a[aria-current]{text-decoration:underline',
    );
  });
});

import { describe, expect, it } from 'vitest';
import { defaultSiteTheme, SITE_FOOTER, SITE_HEADER, type Site, type SiteNode } from '../site';
import { namedSitePage, namedSiteSection, prepareSitePicture, type PictureGiven } from './index';
import { inter } from './testing';

// A page of a site from the model to its picture (docs/specs/030-site/site-picture.md). Every layout in the Section
// Library, and whole templates, are drawn in apps/mcp/src/site-picture-sections.test.ts.
const node = (
  id: string,
  type: SiteNode['type'],
  props: SiteNode['props'],
  children?: SiteNode[],
): SiteNode => ({ id, type, props, ...(children ? { children } : {}) });
const section = (
  id: string,
  pageId: string,
  kind: Site['sections'][number]['kind'],
  kids: SiteNode[],
) => ({
  id,
  pageId,
  kind,
  root: node(`${id}-root`, 'section', {}, kids),
});
const words = (id: string, text: string) => node(id, 'text', { text, textStyle: 'h1' });
const PHOTO = '/api/images/photo';
const site: Site = {
  v: 1,
  settings: { name: 'Shop', language: 'en-GB' },
  theme: defaultSiteTheme(),
  pages: [
    { id: 'home', route: '/', title: 'Home' },
    { id: 'menu', route: '/menu', title: 'Our Menu' },
  ],
  sections: [
    section('head', SITE_HEADER, 'header', [words('t0', 'Shop')]),
    section('hero', 'home', 'hero', [
      words('t1', 'Bread'),
      node('pic', 'image', { src: PHOTO, alt: 'A loaf', aspect: '1/1' }),
      node(
        'card',
        'stack',
        { background: { kind: 'pattern', pattern: 'dots' }, radius: 'theme', padding: 'lg' },
        [
          node('fade', 'stack', {
            background: {
              kind: 'gradient',
              from: { token: 'accent' },
              to: { token: 'text' },
              angle: 90,
            },
            padding: 'lg',
          }),
        ],
      ),
      node('field', 'field', { text: 'Email', placeholder: 'you@example.com' }),
    ]),
    section('list', 'menu', 'text', [words('t2', 'Buns')]),
    section('foot', SITE_FOOTER, 'footer', [words('t3', 'Bye')]),
  ],
};
const draw = (asked = {}, picture: PictureGiven = { missing: 'it was not found' }) =>
  prepareSitePicture(site, { pageId: 'home', ...asked })!.draw({
    faces: [inter()],
    pictures: new Map([[PHOTO, picture]]),
  });

describe('a page as a picture', () => {
  it('says what it needs: its pictures and its faces', () => {
    const { pictures, fonts } = prepareSitePicture(site, { pageId: 'home' })!;
    expect(pictures).toEqual([PHOTO]);
    expect(fonts.length).toBeGreaterThan(0);
  });

  it('draws its header, its own sections and the footer, grounds, gradients and patterns included', () => {
    const { shown, below, svg, ownType } = draw({ maxHeight: 9000 });
    expect([shown.map((s) => s.id), below, ownType]).toEqual([['head', 'hero', 'foot'], [], true]);
    expect(svg).toContain('<linearGradient');
    expect(svg).toContain('<pattern');
  });

  it('is as tall as asked: cut at the most, filled to the least', () => {
    const cut = draw({ maxHeight: 200 });
    expect([cut.height, cut.below.at(-1)!.id]).toEqual([200, 'foot']);
    expect(draw({ sectionId: 'foot', minHeight: 900 }).height).toBe(900);
  });

  it('draws a picture where there is one, and a labelled block where there is not', () => {
    expect(draw({}, { href: 'data:image/png;base64,AA', width: 20, height: 10 }).svg).toContain(
      '<image',
    );
    const { svg, notDrawn } = draw();
    expect(svg).not.toContain('<image');
    expect(notDrawn).toEqual(['"A loaf": it was not found']);
  });

  it('names a section that takes room and draws nothing', () => {
    const bare = { ...site, sections: [section('void', 'home', 'text', [])] };
    const { notDrawn, svg } = prepareSitePicture(bare, { pageId: 'home' })!.draw({
      faces: [inter()],
      pictures: new Map(),
    });
    expect(notDrawn).toEqual(['the text section (void) draws nothing']);
    expect(svg).toContain('stroke-dasharray="8 6"');
  });
});

it('finds a page by its id, route, place or title, and a section by its id or slot', () => {
  for (const ref of ['menu', '/menu', 2, '2', ' our menu '])
    expect(namedSitePage(site, ref)?.id).toBe('menu');
  expect(namedSitePage(site, 'Nope')).toBeUndefined();
  expect(['hero', 'header', 'Footer', 'nope'].map((r) => namedSiteSection(site, r)?.id)).toEqual([
    'hero',
    'head',
    'foot',
    undefined,
  ]);
});

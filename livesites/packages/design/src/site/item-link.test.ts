// A Work project's link (docs/specs/030-site/section-library.md "A project's link"): one link for the whole project,
// named by its title, never inside another, never unsafe, and nothing at all on a page with none.
import { describe, expect, it } from 'vitest';
import { defaultSiteTheme, renderSectionHtml, renderSitePage, siteSharedCss } from './index';
import type { NodeProps, SectionKind, Site, SiteLink, SiteNode } from './index';

const url = (u: string): SiteLink => ({ kind: 'url', url: u });

const project = (link: SiteLink | undefined, title: NodeProps = {}, more: SiteNode[] = []) =>
  ({
    id: 'it',
    type: 'stack',
    name: 'Item',
    props: { direction: 'column', ...(link ? { link } : {}) },
    children: [
      { id: 'pic', type: 'image', name: 'Item Image', props: { art: 'sun', alt: 'A low sun' } },
      {
        id: 'ti',
        type: 'text',
        name: 'Item Title',
        props: { text: 'Harbour House', textStyle: 'h3', ...title },
      },
      ...more,
    ],
  }) as SiteNode;

const site = (item: SiteNode, kind: SectionKind = 'work'): Site => ({
  v: 1,
  settings: { name: 'Quarry & Lane' },
  theme: defaultSiteTheme(),
  pages: [
    { id: 'home', route: '/', title: 'Home' },
    { id: 'work', route: '/work', title: 'Work' },
  ],
  sections: [
    {
      id: 's',
      pageId: 'home',
      kind,
      root: { id: 'r', type: 'section', props: {}, children: [item] },
    },
  ],
});
const draw = (item: SiteNode, options = {}, kind?: SectionKind) => {
  const s = site(item, kind);
  return renderSectionHtml(s, s.sections[0]!, options);
};
const anchors = (html: string) => html.match(/<a [^>]*>/g) ?? [];

describe('a project’s link', () => {
  it('is one link in the title, to a page or an address', () => {
    const html = draw(project({ kind: 'page', pageId: 'work' }));
    expect(anchors(html)).toEqual(['<a class="ls-pl" href="/work">']);
    expect(html).toMatch(
      /<h\d [^>]*data-node="ti"[^>]*><a [^>]*>Harbour House<span class="ls-pa" aria-hidden="true"><\/span><\/a><\/h\d>/,
    );
    expect(html).toContain('class="ls-stack ls-pj n-it"');
    expect(anchors(draw(project(url('example.com/x'))))[0]).toContain('https://example.com/x');
  });

  it('is never drawn for an unsafe address or a page that has gone', () => {
    const plain = draw(project(undefined));
    for (const link of [
      url('javascript:alert(1)'),
      url(' JavaScript:alert(1)'),
      url('data:text/html,x'),
      url('//evil.example'),
      url('/\\evil.example'),
      url(''),
      { kind: 'page', pageId: 'gone' } as SiteLink,
    ])
      expect(draw(project(link))).toBe(plain);
  });

  it('sits beside its parts, named by the title, where the title can’t hold it', () => {
    const cover = '<a class="ls-pc" href="/work" aria-label="Harbour House"></a>';
    const page: SiteLink = { kind: 'page', pageId: 'work' };
    expect(draw(project(page, { anim: { effect: 'rise' } }))).toContain(cover);
    const hiddenOnPhone = project(page);
    hiddenOnPhone.children![1]!.overrides = { phone: { hidden: true } };
    const html = draw(hiddenOnPhone);
    expect(html).toContain(cover);
    expect(anchors(html)).toHaveLength(1);
    // With no title: the picture's description, else a plain name.
    const untitled = project(page, { text: '' });
    expect(draw(untitled)).toContain('aria-label="A low sun"');
    delete untitled.children![0]!.props.alt;
    expect(draw(untitled)).toContain('aria-label="View Project"');
  });

  it('is never a link inside a link: a button in the project keeps its own', () => {
    const button: SiteNode = {
      id: 'b',
      type: 'button',
      props: { text: 'Buy', link: url('https://shop.example') },
    };
    const html = draw(project(url('https://a.example'), {}, [button]));
    expect(anchors(html)).toHaveLength(2);
    let open = 0;
    for (const m of html.matchAll(/<(\/?)a[ >]/g)) {
      open += m[1] ? -1 : 1;
      expect(open).toBeLessThanOrEqual(1);
    }
  });

  it('has no address and no cover in the editor, so a press selects', () => {
    const html = draw(project({ kind: 'page', pageId: 'work' }), { editor: true });
    expect(anchors(html)).toEqual([]);
    expect(html).toContain('<span class="ls-pl">Harbour House');
  });

  it('is only a Work section’s', () => {
    expect(draw(project(url('https://a.example')), {}, 'features')).not.toContain('ls-pj');
  });

  it('adds its rules only to a page that draws one', () => {
    const css = (link?: SiteLink) => renderSitePage(site(project(link)), 'home').css;
    expect(css()).not.toContain('.ls-pj');
    expect(css(url('javascript:alert(1)'))).toBe(css());
    const on = css(url('https://a.example'));
    expect(on).toContain('.ls-pj');
    // Touch has no hover: its arrow shows at rest. Keyboard focus rings the project.
    expect(on).toMatch(
      /@media \(hover: ?none\)\{[^@]*\.ls-pa\{display:inline\}[^@]*\.ls-pc\) \.ls-img::after\{opacity:1/,
    );
    expect(on).toContain(':is(.ls-pl,.ls-pc):focus-visible');
    const still = siteSharedCss(site(project(undefined)), { motion: false, itemLinks: true });
    expect(still).not.toMatch(/ls-pj[^}]*scale\(1\.0/);
  });
});

// Editing, merging, reading and rendering a site (docs/specs/030-site/site-model.md).
import { describe, expect, it } from 'vitest';
import {
  addPage,
  deletePage,
  deleteSection,
  duplicateSection,
  insertSection,
  makeHome,
  mergeSite,
  moveSection,
  movePage,
  parseSite,
  renderSitePage,
  saveAsComponent,
  sectionCss,
  sectionsOf,
  setNodeProps,
  setRoute,
  siteStepsOf,
  defaultSiteTheme,
  textStyleUses,
  updateNode,
  effectiveLayout,
  SITE_HEADER,
  type Site,
  type SiteNode,
  type SiteSection,
} from './index';

const text = (id: string, t: string, style: 'h1' | 'body' = 'body'): SiteNode => ({
  id,
  type: 'text',
  props: { text: t, textStyle: style },
});

const section = (id: string, pageId: string, kids: SiteNode[] = []): SiteSection => ({
  id,
  pageId,
  kind: 'text',
  root: {
    id: `${id}r`,
    type: 'section',
    props: {},
    children: [
      { id: `${id}k`, type: 'stack', props: { direction: 'row', columns: 3 }, children: kids },
    ],
  },
});

const site = (): Site => ({
  v: 1,
  settings: { name: 'Harbour & Hearth' },
  theme: defaultSiteTheme(),
  pages: [
    { id: 'home', route: '/', title: 'Home' },
    { id: 'menu', route: '/menu', title: 'Menu' },
  ],
  sections: [
    {
      id: 'hdr',
      pageId: SITE_HEADER,
      kind: 'header',
      root: {
        id: 'hdrr',
        type: 'section',
        props: {},
        children: [{ id: 'nav', type: 'nav', props: {} }],
      },
    },
    section('s1', 'home', [text('t1', 'Slow bread', 'h1')]),
    section('s2', 'home', [text('t2', 'Today')]),
    section('m1', 'menu', [text('t3', 'Loaves')]),
  ],
});

describe('sections', () => {
  it("inserts at a place among the page's sections", () => {
    const s = insertSection(site(), 'home', section('new', 'x'), 1);
    expect(sectionsOf(s, 'home').map((x) => x.id)).toEqual(['s1', 'new', 's2']);
    const end = insertSection(site(), 'menu', section('end', 'x'));
    expect(sectionsOf(end, 'menu').map((x) => x.id)).toEqual(['m1', 'end']);
  });
  it('moves, duplicates and deletes', () => {
    expect(sectionsOf(moveSection(site(), 's2', -1), 'home').map((x) => x.id)).toEqual([
      's2',
      's1',
    ]);
    expect(moveSection(site(), 's1', -1)).toEqual(site());
    const { site: d, id } = duplicateSection(site(), 's1');
    expect(sectionsOf(d, 'home').map((x) => x.id)).toEqual(['s1', id, 's2']);
    const copy = d.sections.find((x) => x.id === id)!;
    expect(copy.root.id).not.toBe('s1r');
    expect(sectionsOf(deleteSection(site(), 's1'), 'home').map((x) => x.id)).toEqual(['s2']);
  });
  it('a site-wide header replaces the old one', () => {
    const s = insertSection(site(), SITE_HEADER, { ...section('h2', 'x'), kind: 'header' });
    expect(s.sections.filter((x) => x.pageId === SITE_HEADER).map((x) => x.id)).toEqual(['h2']);
  });
  it('writes a node at a breakpoint as an override', () => {
    const s = setNodeProps(site(), 's1', 't1', 'phone', { textAlign: 'center' });
    const t1 = s.sections[1]!.root.children![0]!.children![0]!;
    expect(t1.overrides).toEqual({ phone: { textAlign: 'center' } });
    expect(t1.props.textAlign).toBeUndefined();
  });
  it('edits a component once for every page that shows it', () => {
    const saved = saveAsComponent(site(), 's2', 'Today Band');
    expect(saved.componentId).toBeTruthy();
    const edited = updateNode(saved.site, 's2', 't2', (n) => ({
      ...n,
      props: { ...n.props, text: 'Tomorrow' },
    }));
    expect(edited.components![0]!.root.children![0]!.children![0]!.props.text).toBe('Tomorrow');
    expect(renderSitePage(edited, 'home').html).toContain('Tomorrow');
  });
  it("counts a text style's uses", () => {
    expect(textStyleUses(site(), 'body')).toBe(2);
    expect(textStyleUses(site(), 'h1')).toBe(1);
  });
});

describe('pages', () => {
  it('adds a page with a route from its title, renames and reroutes', () => {
    const { site: s, pageId } = addPage(site(), 'Our Story');
    expect(s.pages.find((p) => p.id === pageId)!.route).toBe('/our-story');
    expect(setRoute(s, pageId!, '/about').pages.find((p) => p.id === pageId)!.route).toBe('/about');
    expect(setRoute(s, pageId!, '/menu')).toBe(s);
    expect(setRoute(s, 'home', '/x')).toBe(s);
  });
  it('reorders, moves the home page and keeps one home on delete', () => {
    expect(movePage(site(), 'menu', 0).pages.map((p) => p.id)).toEqual(['menu', 'home']);
    const h = makeHome(site(), 'menu');
    expect(h.pages.map((p) => p.route)).toEqual(['/home', '/']);
    const d = deletePage(site(), 'home');
    expect(d.pages).toEqual([{ id: 'menu', route: '/', title: 'Menu' }]);
    expect(d.sections.some((s) => s.pageId === 'home')).toBe(false);
    expect(deletePage(d, 'menu')).toBe(d);
  });
});

describe("merging two people's edits", () => {
  it('keeps both when two people edit different sections at once', () => {
    const base = site();
    const mine = setNodeProps(base, 's1', 't1', 'desktop', { text: 'Mine' });
    const theirs = setNodeProps(base, 's2', 't2', 'desktop', { text: 'Theirs' });
    const merged = mergeSite(mine, theirs, siteStepsOf(base, theirs));
    const html = renderSitePage(merged!, 'home').html;
    expect(html).toContain('Mine');
    expect(html).toContain('Theirs');
  });
  it('keeps a page a peer added while I added a section', () => {
    const base = site();
    const mine = insertSection(base, 'home', section('n', 'x'));
    const theirs = addPage(base, 'Visit').site;
    const merged = mergeSite(mine, theirs, siteStepsOf(base, theirs))!;
    expect(merged.pages.map((p) => p.title)).toEqual(['Home', 'Menu', 'Visit']);
    expect(sectionsOf(merged, 'home').map((s) => s.id)).toContain('n');
  });
  it('takes the whole site without readable steps', () => {
    const theirs = addPage(site(), 'Visit').site;
    expect(mergeSite(site(), theirs, 'junk')).toBe(theirs);
  });
});

describe('reading a stored site', () => {
  it('reads a good site back as it was', () => {
    expect(parseSite(site(), defaultSiteTheme())).toEqual(site());
  });
  it('drops what is malformed without throwing', () => {
    const raw = {
      ...site(),
      theme: { palette: { accent: 'red' }, shape: 'blob' },
      sections: [
        ...site().sections,
        { id: 'bad id!', pageId: 'home', kind: 'hero', root: { type: 'section' } },
        {
          id: 'orphan',
          pageId: 'gone',
          kind: 'hero',
          root: { id: 'x', type: 'section', props: {} },
        },
        {
          id: 'weird',
          pageId: 'home',
          kind: 'nope',
          root: { id: 'y', type: 'blink', props: { gap: 'huge', columns: 99 } },
        },
      ],
    };
    const s = parseSite(raw, defaultSiteTheme())!;
    expect(s.sections.map((x) => x.id)).toEqual(['hdr', 's1', 's2', 'm1']);
    expect(s.theme.palette.accent).toBe(defaultSiteTheme().palette.accent);
    expect(s.theme.shape).toBe(defaultSiteTheme().shape);
    expect(parseSite({ pages: [] }, defaultSiteTheme())).toBeUndefined();
    expect(parseSite('x', defaultSiteTheme())).toBeUndefined();
  });
  it('gives a repeated node id a fresh one', () => {
    const raw = site();
    raw.sections[1]!.root.children![0]!.children!.push(text('t1', 'Twin'));
    const ids = parseSite(raw, defaultSiteTheme())!.sections[1]!.root.children![0]!.children!.map(
      (n) => n.id,
    );
    expect(new Set(ids).size).toBe(2);
  });
});

describe('rendering', () => {
  it("draws the header, the page's sections and selectable nodes", () => {
    const out = renderSitePage(site(), 'home');
    expect(out.html.indexOf('data-section="hdr"')).toBeLessThan(
      out.html.indexOf('data-section="s1"'),
    );
    expect(out.html).toContain('data-node="t1"');
    expect(out.html).toContain('<h1');
    expect(out.html).not.toContain('data-section="m1"');
    expect(out.html).toContain('href="/menu"');
    expect(out.title).toBe('Home');
    expect(renderSitePage(site(), 'menu').title).toBe('Menu | Harbour & Hearth');
    expect(out.fontsHref).toContain('fonts.googleapis.com');
  });
  it('escapes words and refuses unsafe links and pictures', () => {
    let s = setNodeProps(site(), 's1', 't1', 'desktop', { text: '<script>alert(1)</script>' });
    s = updateNode(s, 's2', 't2', () => ({
      id: 't2',
      type: 'button',
      props: { text: 'Go', link: { kind: 'url', url: 'javascript:alert(1)' } },
    }));
    const html = renderSitePage(s, 'home').html;
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('javascript:');
  });
  it("never links a page by a route without a route's shape, which only a hand-written site has", () => {
    for (const route of ['javascript:alert(1)', '//evil.example', '/\\evil.example', '/../x']) {
      const s = site();
      s.pages[1] = { ...s.pages[1]!, route };
      const html = renderSitePage(s, 'home').html;
      expect(html).not.toContain(route);
      expect(html).toContain('href="#"');
    }
  });
  it('turns a row into a column at Phone unless a Phone direction is set, through a container query', () => {
    const row: SiteNode = { id: 'r', type: 'stack', props: { direction: 'row' } };
    expect(effectiveLayout(row, 'tablet').direction).toBe('row');
    expect(effectiveLayout(row, 'phone').direction).toBe('column');
    expect(
      effectiveLayout({ ...row, overrides: { phone: { direction: 'row' } } }, 'phone').direction,
    ).toBe('row');
    const grid: SiteNode = { id: 'g', type: 'stack', props: { direction: 'grid', columns: 4 } };
    expect(effectiveLayout(grid, 'tablet').columns).toBe(2);
    expect(effectiveLayout(grid, 'phone').columns).toBe(1);
    expect(
      effectiveLayout({ ...grid, props: { ...grid.props, phoneLayout: 'two-up' } }, 'phone')
        .columns,
    ).toBe(2);
    expect(
      effectiveLayout({ ...grid, props: { ...grid.props, phoneLayout: 'swipe' } }, 'phone')
        .direction,
    ).toBe('swipe');
    const css = sectionCss({ id: 's', type: 'section', props: {}, children: [row] });
    expect(css).toMatch(
      /@container ls-page \(max-width: 639px\)\{.*\.n-r\{[^}]*flex-direction:column/,
    );
  });
  it('writes theme colours as variables, so a theme change restyles without new section rules', () => {
    const s = setNodeProps(site(), 's1', 's1k', 'desktop', { background: { token: 'surface' } });
    const css = renderSitePage(s, 'home').css;
    expect(css).toContain('background:var(--ls-surface)');
  });
});

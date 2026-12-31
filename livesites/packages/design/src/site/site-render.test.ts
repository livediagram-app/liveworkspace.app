// The renderer's layout and look controls (docs/specs/030-site/site-model.md "Rendering") and Dark Mode for Visitors
// (docs/specs/030-site/theme-studio.md "Dark Mode for Visitors").
import { describe, expect, it } from 'vitest';
import {
  bandAccent,
  contrastRatio,
  darkModeCss,
  darkPalette,
  defaultSiteTheme,
  deriveDarkPalette,
  nodeDecls,
  palettePasses,
  parseSite,
  renderSectionHtml,
  renderSitePage,
  sectionCss,
  shuffleTheme,
  textStylesCss,
  THEME_PRESETS,
  UPPER_MEASURE,
  type Site,
  type SiteNode,
  type SiteTheme,
} from './index';

const img = (id: string, props: SiteNode['props'] = {}): SiteNode => ({
  id,
  type: 'image',
  props: { art: 'blob', ...props },
});
const text = (id: string, t: string): SiteNode => ({
  id,
  type: 'text',
  props: { text: t, textStyle: 'body' },
});

function siteWith(children: SiteNode[], theme: SiteTheme = defaultSiteTheme()): Site {
  return {
    v: 1,
    settings: { name: 'Quarry & Lane', language: 'en-GB' },
    theme,
    pages: [{ id: 'home', route: '/', title: 'Home' }],
    sections: [
      {
        id: 's1',
        pageId: 'home',
        kind: 'features',
        root: { id: 'r1', type: 'section', props: {}, children },
      },
    ],
  };
}

describe('row reverse', () => {
  const row: SiteNode = {
    id: 'row',
    type: 'stack',
    props: { direction: 'row', reverse: true, justify: 'start' },
    children: [text('t', 'Words'), img('i')],
  };

  it('draws a reversed row right to left, its start and end swapped', () => {
    const d = nodeDecls(row, 'desktop');
    expect(d['flex-direction']).toBe('row-reverse');
    expect(d['justify-content']).toBe('flex-end');
  });

  it('stacks in its own order once it is a column on a phone', () => {
    expect(nodeDecls(row, 'phone')['flex-direction']).toBe('column');
  });

  it('leaves a centred reversed row centred', () => {
    const centred = { ...row, props: { ...row.props, justify: 'center' as const } };
    expect(nodeDecls(centred, 'desktop')['justify-content']).toBe('center');
  });
});

describe('the navigation at Tablet', () => {
  const nav: SiteNode = { id: 'n', type: 'nav', props: {} };

  it('folds into its menu from Tablet when it shares a row', () => {
    expect(nodeDecls(nav, 'desktop', 'row')['--ls-nav-links']).toBeUndefined();
    expect(nodeDecls(nav, 'tablet', 'row')).toMatchObject({
      '--ls-nav-links': 'none',
      '--ls-nav-menu': 'block',
    });
  });

  it('keeps its links at Tablet on a line of its own', () => {
    expect(nodeDecls(nav, 'tablet', 'column')['--ls-nav-links']).toBeUndefined();
  });

  it('shows the menu at Phone everywhere, its open list in the page colours', () => {
    const { css } = renderSitePage(siteWith([nav]), 'home');
    expect(css).toMatch(
      /\(max-width: 639px\)\{\.ls-site \.ls-nav\{--ls-nav-links:none;--ls-nav-menu:block\}/,
    );
    expect(css).toMatch(
      /\.ls-menu-links\{[^}]*background:var\(--ls-background\);color:var\(--ls-text\)/,
    );
  });
});

describe('equal heights', () => {
  const grid: SiteNode = {
    id: 'g',
    type: 'stack',
    props: { direction: 'grid', columns: 3, align: 'start', equalHeight: true },
    children: [{ id: 'c1', type: 'stack', props: {}, children: [text('a', 'One')] }],
  };

  it('stretches every child of a row or grid to the tallest, whatever its alignment', () => {
    expect(nodeDecls(grid, 'desktop')['align-items']).toBe('stretch');
    const off = { ...grid, props: { ...grid.props, equalHeight: undefined } };
    expect(nodeDecls(off, 'desktop')['align-items']).toBe('flex-start');
  });

  it('marks the stack so each card pins its last button or link to its foot', () => {
    const html = renderSectionHtml(siteWith([grid]), siteWith([grid]).sections[0]!);
    expect(html).toContain('ls-stack ls-eq');
    expect(renderSitePage(siteWith([grid]), 'home').css).toContain(
      '.ls-eq>.ls-stack>:last-child:is(.ls-btn,.ls-link,.ls-stack){margin-top:auto}',
    );
  });
});

describe('image size', () => {
  it('fills its width by default and crops to fill its frame', () => {
    const d = nodeDecls(img('i', { aspect: '16/9' }), 'desktop', 'column');
    expect(d['aspect-ratio']).toBe('16 / 9');
    expect(d.width).toBeUndefined();
    expect(d['--ls-fit']).toBeUndefined();
    expect(d['align-self']).toBe('stretch');
  });

  it('fits the whole picture when asked, at any breakpoint', () => {
    const node: SiteNode = { ...img('i'), overrides: { phone: { fit: 'contain' } } };
    expect(nodeDecls(node, 'desktop')['--ls-fit']).toBeUndefined();
    expect(nodeDecls(node, 'phone')['--ls-fit']).toBe('contain');
    expect(sectionCss(node)).toContain('--ls-fit:contain');
  });

  it('keeps a fixed width no wider than its space, placed by its column', () => {
    const d = nodeDecls(img('i', { imageWidth: 240, grow: 2 }), 'desktop', 'row');
    expect(d.width).toBe('min(100%, 240px)');
    expect(d.flex).toBeUndefined();
    expect(d['align-self']).toBe('auto');
  });

  it("keeps the picture's own shape with an aspect of auto", () => {
    expect(nodeDecls(img('i', { aspect: 'auto' }), 'desktop')['aspect-ratio']).toBe('auto');
  });

  it('reads the new settings back from storage, and drops bad ones', () => {
    const raw = siteWith([
      img('i', { aspect: 'auto', imageWidth: 99999, fit: 'contain' }),
      {
        id: 'k',
        type: 'stack',
        props: { direction: 'row', reverse: true, equalHeight: true },
        children: [],
      },
    ]);
    const parsed = parseSite(JSON.parse(JSON.stringify(raw)), defaultSiteTheme())!;
    const [image, stack] = parsed.sections[0]!.root.children!;
    expect(image!.props).toMatchObject({ aspect: 'auto', imageWidth: 1280, fit: 'contain' });
    expect(stack!.props).toMatchObject({ reverse: true, equalHeight: true });
    const bad = parseSite(
      JSON.parse(JSON.stringify(siteWith([img('i', { aspect: 'tall' })]))),
      defaultSiteTheme(),
    )!;
    expect(bad.sections[0]!.root.children![0]!.props.aspect).toBeUndefined();
  });
});

describe('words in narrow columns', () => {
  it('breaks words only at hyphenation points or as a last resort, in the page language', () => {
    const out = renderSitePage(siteWith([text('t', 'Quiet buildings')]), 'home');
    expect(out.css).toContain('.ls-text{white-space:pre-line;overflow-wrap:break-word;');
    expect(out.css).toContain(':is(h1,h2,h3).ls-text{hyphens:auto;hyphenate-limit-chars:10 4 4;');
    expect(out.css).not.toContain('overflow-wrap:anywhere');
    // A name no browser hyphenates still stops at the column's edge.
    expect(out.css).toMatch(/\.ls-text\{[^}]*max-width:100%/);
    expect(out.html).toContain('lang="en-GB"');
  });

  it('caps a text’s measure at its column, so a big heading never runs under the picture beside it', () => {
    const measured: SiteNode = {
      id: 't',
      type: 'text',
      props: { text: 'I design calm software', textStyle: 'display', measure: 14 },
    };
    expect(nodeDecls(measured, 'desktop')['max-width']).toBe('min(14ch*var(--ls-mk,1),100%)');
  });

  it('gives a heading in Capitals a wider measure, as capitals run wider than `ch`', () => {
    const plain = textStylesCss(defaultSiteTheme());
    expect(plain).not.toContain('--ls-t-h1-mk:');
    expect(plain).toContain('.ls-t-h1{');
    expect(plain).toMatch(/\.ls-t-h1\{[^}]*--ls-mk:var\(--ls-t-h1-mk,1\)/);
    const brutal = THEME_PRESETS.find((p) => p.id === 'brutal')!.theme;
    const upper = textStylesCss(brutal);
    expect(upper).toContain(`--ls-t-h1-mk:${UPPER_MEASURE}`);
    expect(upper).toContain(`--ls-t-display-mk:${UPPER_MEASURE}`);
    // Eyebrows and running text keep the plain measure.
    expect(upper).not.toContain('--ls-t-eyebrow-mk:');
    expect(upper).not.toContain('--ls-t-body-mk:');
  });

  it('keeps words in a row whole, so the row squeezes its boxes and pictures instead', () => {
    expect(nodeDecls(text('t', 'Words'), 'desktop', 'row')['min-width']).toBe('auto');
    expect(nodeDecls(text('t', 'Words'), 'desktop', 'grid')['min-width']).toBeUndefined();
    expect(nodeDecls(img('i'), 'desktop', 'row')['min-width']).toBeUndefined();
  });

  it('breaks an email or web address only after its @ or a slash, or before a dot', () => {
    const out = renderSitePage(
      siteWith([text('t', 'Write to hello@fieldwork.studio or see www.fieldwork.studio/journal.')]),
      'home',
    );
    expect(out.html).toContain(
      'Write to <span class="ls-addr">hello@<wbr>fieldwork<wbr>.studio</span> or see ' +
        '<span class="ls-addr">www<wbr>.fieldwork<wbr>.studio/<wbr>journal</span>.',
    );
    expect(out.css).toContain('.ls-addr{overflow-wrap:normal;word-break:normal;hyphens:manual}');
    // Words with no address in them are as they were, escaped.
    expect(renderSitePage(siteWith([text('t', 'Tea & cake')]), 'home').html).toContain(
      '>Tea &amp; cake<',
    );
  });
});

describe('an icon in a row or a grid', () => {
  it('keeps its own size: never stretched to its row’s height nor squeezed narrower', () => {
    const out = renderSitePage(siteWith([text('t', 'Swaps')]), 'home');
    expect(out.css).toMatch(/\.ls-icon\{[^}]*width:fit-content;height:fit-content;flex:none/);
  });
});

describe('a node hidden everywhere', () => {
  const kept: SiteNode = {
    ...text('kept', 'Kept for later'),
    props: { text: 'Kept', hidden: true },
  };

  it('is left out of the page, words and rules', () => {
    const s = siteWith([text('t', 'Shown'), kept]);
    const out = renderSitePage(s, 'home');
    expect(out.html).not.toContain('Kept');
    expect(out.css).not.toContain('n-kept');
  });

  it('is drawn where a smaller breakpoint shows it again', () => {
    const back: SiteNode = { ...kept, overrides: { phone: { hidden: false } } };
    const out = renderSitePage(siteWith([back]), 'home');
    expect(out.html).toContain('Kept');
  });
});

describe('Dark Mode for Visitors', () => {
  const light = THEME_PRESETS.find((p) => p.id === 'brutal')!.theme;

  it('writes nothing while it is off', () => {
    expect(darkModeCss(light)).toBe('');
    expect(renderSitePage(siteWith([]), 'home').css).not.toContain('prefers-color-scheme');
  });

  it('follows the visitor’s system on a published page', () => {
    const css = darkModeCss({ ...light, darkMode: 'system' });
    expect(css).toMatch(
      /^\.ls-site\{color-scheme:light dark\}@media \(prefers-color-scheme: dark\)\{html \.ls-site\{/,
    );
    expect(css).toContain(`--ls-background:${darkPalette(light).background}!important`);
    expect(css).toContain('color-scheme:dark');
  });

  it('is dark for everyone when always', () => {
    const css = darkModeCss({ ...light, darkMode: 'always' });
    expect(css).not.toContain('@media');
    expect(css.startsWith('html .ls-site{--ls-background:')).toBe(true);
  });

  it('is drawn in an editor frame only under the dark class, never by the editor’s own scheme', () => {
    const css = darkModeCss({ ...light, darkMode: 'system' }, { editor: true });
    expect(css.startsWith('.ls-site.ls-dark{')).toBe(true);
    expect(css).not.toContain('@media');
    const page = renderSitePage(siteWith([], { ...light, darkMode: 'always' }), 'home', {
      editor: true,
    });
    expect(page.css).toContain('.ls-site.ls-dark{');
  });

  it('derives a dark palette from every preset that passes the contrast check', () => {
    for (const preset of THEME_PRESETS) {
      const dark = darkPalette(preset.theme);
      expect(palettePasses(dark), preset.id).toBe(true);
      expect(contrastRatio(dark.background, '#000000'), preset.id).toBeLessThan(4);
    }
  });

  it('derives one from a generated light palette too', () => {
    const dark = deriveDarkPalette({
      background: '#fdf6e3',
      surface: '#ffffff',
      text: '#1a1a1a',
      muted: '#555555',
      accent: '#ffd400',
      'accent-ink': '#111111',
    });
    expect(palettePasses(dark)).toBe(true);
  });

  it("uses a preset's own dark pair, each passing", () => {
    const own = THEME_PRESETS.filter((p) => p.theme.dark);
    expect(own.length).toBeGreaterThanOrEqual(3);
    for (const p of own) {
      expect(darkPalette(p.theme)).toBe(p.theme.dark);
      expect(palettePasses(p.theme.dark!), p.id).toBe(true);
    }
  });

  it('is a dark theme’s own palette already', () => {
    const night = THEME_PRESETS.find((p) => p.id === 'night')!.theme;
    expect(deriveDarkPalette(night.palette)).toEqual(night.palette);
  });

  it('is kept by Shuffle, and reads back from storage', () => {
    const t: SiteTheme = { ...light, darkMode: 'system' };
    const next = shuffleTheme(t, { type: false, colours: false, shape: false, layout: true }, 7);
    expect(next.darkMode).toBe('system');
    const s = parseSite(
      JSON.parse(JSON.stringify(siteWith([], { ...t, dark: darkPalette(t) }))),
      defaultSiteTheme(),
    )!;
    expect(s.theme.darkMode).toBe('system');
    expect(s.theme.dark).toEqual(darkPalette(t));
    const off = parseSite(
      JSON.parse(JSON.stringify(siteWith([], { ...light, darkMode: 'off' }))),
      defaultSiteTheme(),
    )!;
    expect(off.theme.darkMode).toBeUndefined();
  });
});

describe('a band in the text colour', () => {
  it("draws its buttons in an accent that shows on it, for every preset's palette", () => {
    for (const preset of THEME_PRESETS) {
      for (const p of [preset.theme.palette, darkPalette(preset.theme)]) {
        const v = bandAccent(p);
        expect(contrastRatio(v['--ls-band-accent']!, p.text)).toBeGreaterThanOrEqual(3);
        expect(
          contrastRatio(v['--ls-band-accent-ink']!, v['--ls-band-accent']!),
        ).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it('keeps a colourful accent, and swaps one that melts into the band', () => {
    const p = defaultSiteTheme().palette;
    expect(
      bandAccent({
        ...p,
        accent: '#111111',
        text: '#141414',
        background: '#ffffff',
        'accent-ink': '#ffffff',
      }),
    ).toEqual({
      '--ls-band-accent': '#ffffff',
      '--ls-band-accent-ink': '#141414',
      '--ls-band-at': '#ffffff',
    });
    const band: SiteNode = { id: 'b', type: 'stack', props: { background: { token: 'text' } } };
    expect(nodeDecls(band, 'desktop')['--ls-accent']).toBe('var(--ls-band-accent)');
  });
});

describe('nested pages in the header', () => {
  const site = (): Site => {
    const s = siteWith([{ id: 'nav', type: 'nav', props: {} }]);
    s.pages = [
      { id: 'home', route: '/', title: 'Home' },
      { id: 'svc', route: '/services', title: 'Services' },
      { id: 'rep', route: '/services/repairs', title: 'Repairs' },
      { id: 'van', route: '/services/repairs/vans', title: 'Vans' },
      { id: 'hid', route: '/services/hidden', title: 'Hidden', nav: false },
      { id: 'cnt', route: '/contact', title: 'Contact' },
    ];
    return s;
  };
  const html = () => renderSectionHtml(site(), site().sections[0]!, { pageId: 'home' });

  it('draws a page with nested pages as a dropdown of them, a grandchild one step in', () => {
    const out = html();
    const links = out.slice(out.indexOf('ls-nav-links'), out.indexOf('ls-menu"'));
    expect(links).toMatch(
      /<div class="ls-nav-drop"><a href="[^"]*services[^"]*" aria-haspopup="true">Services<svg/,
    );
    expect(links).toMatch(
      /<div class="ls-nav-sub"><a[^>]*class="ls-nav-d1">Repairs<\/a><a[^>]*class="ls-nav-d2">Vans<\/a><\/div>/,
    );
    expect(links).not.toContain('Hidden');
    expect(links.match(/>Repairs</g)).toHaveLength(1);
    expect(links).toMatch(/>Contact<\/a>/);
  });

  it('lists nested pages indented under their parent in the phone menu', () => {
    const out = html();
    const menu = out.slice(out.indexOf('ls-menu-links'));
    expect(menu).toMatch(
      />Services<\/a><a[^>]*class="ls-nav-d1">Repairs<\/a><a[^>]*class="ls-nav-d2">Vans<\/a>/,
    );
  });

  it('writes no inline style attribute (the published CSP allows none)', () => {
    expect(html()).not.toMatch(/<a[^>]*style=/);
  });
});

describe("a header's hidden button in its menu", () => {
  const header = (button: SiteNode): Site => {
    const s = siteWith([
      {
        id: 'row',
        type: 'stack',
        props: { direction: 'row' },
        children: [{ id: 'nav', type: 'nav', props: {} }, button],
      },
    ]);
    s.sections[0]!.kind = 'header';
    return s;
  };
  const book = (over: Partial<SiteNode> = {}): SiteNode => ({
    id: 'book',
    type: 'button',
    props: { text: 'Book a Table', link: { kind: 'url', url: 'https://example.com/book' } },
    overrides: { phone: { hidden: true } },
    ...over,
  });
  const menuOf = (s: Site) => {
    const out = renderSectionHtml(s, s.sections[0]!, { pageId: 'home' });
    return out.slice(out.indexOf('ls-menu-links'), out.indexOf('</details>'));
  };

  it('draws a button hidden at Phone at the menu foot, as a button, only at Phone', () => {
    expect(menuOf(header(book()))).toMatch(
      /<div class="ls-menu-acts"><a class="ls-btn ls-btn-primary ls-ma-p" href="https:\/\/example\.com\/book">Book a Table<\/a><\/div>/,
    );
  });

  it('marks one hidden from Tablet for both smaller widths', () => {
    expect(menuOf(header(book({ overrides: { tablet: { hidden: true } } })))).toContain(
      'ls-btn ls-btn-primary ls-ma-t ls-ma-p',
    );
  });

  it('leaves out a button shown everywhere, hidden everywhere or with no link', () => {
    expect(menuOf(header(book({ overrides: undefined })))).not.toContain('ls-menu-acts');
    expect(menuOf(header(book({ props: { text: 'Book', hidden: true } })))).not.toContain(
      'ls-menu-acts',
    );
    expect(menuOf(header(book({ props: { text: 'Book' } })))).not.toContain('ls-menu-acts');
  });

  it('draws no menu buttons outside a header', () => {
    const s = header(book());
    s.sections[0]!.kind = 'features';
    expect(menuOf(s)).not.toContain('ls-menu-acts');
  });
});
